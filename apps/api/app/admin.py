"""Admin: users (view, adjust, block, delete, export), plans, payments, app settings and the audit log.

Separate from learner login (which is name-only): admins sign in with ADMIN_PASSWORD.
"""

import csv
import hashlib
import io
import hmac
import os
import secrets
import time
from collections import deque
from datetime import date

import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field

from app import azure_speech, db, settings, users as learners

router = APIRouter(prefix="/v1/admin")

SESSION_SECONDS = 12 * 3600
LOGIN_ATTEMPTS_PER_MINUTE = 5
# shortcut: in-memory, so on serverless each instance counts its own attempts; move to the DB if brute force matters.
_attempts: deque = deque()


def _sign(expires: str) -> str:
    # Signed, not stored: serverless instances share no memory. Changing ADMIN_PASSWORD signs every admin out.
    return hmac.new(os.environ.get("ADMIN_PASSWORD", "").encode(), expires.encode(), hashlib.sha256).hexdigest()


def require_admin(x_admin_token: str = Header("")) -> None:
    # 403, not 401: the web app treats 401 as "learner logged out".
    expires, _, sig = x_admin_token.partition(".")
    if not (os.environ.get("ADMIN_PASSWORD") and expires.isdigit() and int(expires) > time.time()
            and hmac.compare_digest(sig, _sign(expires))):
        raise HTTPException(403, "Admin sign-in required.")


def audit(con, action: str, detail: str) -> None:
    """Record an admin change. shortcut: one shared admin login, so entries can't name a person; add admin accounts for that."""
    con.execute("insert into admin_audit (action, detail) values (?, ?)", (action, detail[:500]))


class AdminLogin(BaseModel):
    password: str


class NewPlan(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    price_inr: int = Field(ge=0, le=100_000)
    days: int = Field(ge=1, le=3650)
    interviews: int | None = Field(default=None, ge=0, le=1000)  # None = unlimited
    daily_minutes: int = Field(ge=1, le=240)
    azure_voice: bool = True
    mrp_inr: int | None = Field(default=None, ge=1, le=100_000)  # real price before discount; None = no discount
    sale_ends: date | None = None  # last day of the discount price; None = no end


class Listed(BaseModel):
    listed: bool


class AssignPlan(BaseModel):
    plan_id: int


@router.post("/login")
def login(body: AdminLogin):
    password = os.environ.get("ADMIN_PASSWORD")
    if not password:
        raise HTTPException(503, "Admin is not set up (set ADMIN_PASSWORD in the API's .env).")
    now = time.monotonic()
    while _attempts and now - _attempts[0] > 60:
        _attempts.popleft()
    if len(_attempts) >= LOGIN_ATTEMPTS_PER_MINUTE:
        raise HTTPException(429, "Too many attempts. Wait a minute and try again.")
    _attempts.append(now)
    if not secrets.compare_digest(body.password.encode(), password.encode()):
        raise HTTPException(403, "Wrong password.")
    expires = str(int(time.time()) + SESSION_SECONDS)
    return {"token": f"{expires}.{_sign(expires)}"}


@router.get("/users", dependencies=[Depends(require_admin)])
def users(q: str = ""):
    with db.connect() as con:
        rows = [dict(r) for r in con.execute(
            "select id, name, email, phone, birth_year, level, xp, last_active, created_at, plan_id, plan_started, "
            "plan_expires, interviews_used, blocked from users where name ilike ? or email ilike ? or phone ilike ? "
            "order by id desc limit 200", (f"%{q.strip()}%",) * 3)]
        out = []
        for row in rows:
            user = db.load_plan(con, row)  # also moves expired plans back to Free
            out.append({
                **{k: user[k] for k in ("id", "name", "email", "phone", "level", "xp", "last_active", "created_at",
                                        "plan_id", "plan_started", "plan_expires", "interviews_used", "blocked")},
                "is_minor": db.today().year - user["birth_year"] < 18,
                "plan_name": user["plan"]["name"],
                "interviews_left": db.interviews_left(user),
            })
    return out


@router.post("/users/{user_id}/plan", dependencies=[Depends(require_admin)])
def assign(user_id: int, body: AssignPlan):
    with db.connect() as con:
        if not con.execute("select 1 from users where id = ?", (user_id,)).fetchone():
            raise HTTPException(404, "User not found.")
        plan = con.execute("select * from plans where id = ?", (body.plan_id,)).fetchone()
        if not plan:
            raise HTTPException(404, "Plan not found.")
        if not plan["listed"]:
            raise HTTPException(409, "That plan is unlisted. Relist it first.")
        db.assign_plan(con, user_id, dict(plan))
        audit(con, "user.plan", f"User #{user_id} moved to {plan['name']}")
    return {"ok": True}


@router.get("/plans", dependencies=[Depends(require_admin)])
def plans():
    with db.connect() as con:
        return [dict(r) for r in con.execute(
            "select p.*, (select count(*) from users u where u.plan_id = p.id) as users "
            "from plans p order by p.listed desc, p.id")]


def _check_mrp(body) -> None:
    if body.mrp_inr is not None and body.mrp_inr <= body.price_inr:
        raise HTTPException(422, "The real price must be higher than the selling price (leave it empty for no discount).")
    if body.sale_ends and not body.mrp_inr:
        raise HTTPException(422, "A sale end date needs a real price to go back to.")


@router.post("/plans", dependencies=[Depends(require_admin)])
def create_plan(body: NewPlan):
    _check_mrp(body)
    try:
        with db.connect() as con:
            plan_id = con.execute(
                "insert into plans (name, price_inr, mrp_inr, sale_ends, days, interviews, daily_minutes, azure_voice) "
                "values (?, ?, ?, ?, ?, ?, ?, ?) returning id",
                (" ".join(body.name.split()), body.price_inr, body.mrp_inr, body.sale_ends and body.sale_ends.isoformat(), body.days, body.interviews, body.daily_minutes,
                 int(body.azure_voice))).fetchone()["id"]
            audit(con, "plan.create", f"Created plan {body.name} (₹{body.price_inr}, {body.days} days)")
    except psycopg.IntegrityError:
        raise HTTPException(409, "A plan with that name already exists.")
    return {"id": plan_id}


@router.post("/plans/{plan_id}/listed", dependencies=[Depends(require_admin)])
def set_listed(plan_id: int, body: Listed):
    if plan_id == db.FREE_PLAN_ID and not body.listed:
        raise HTTPException(409, "The Free plan can't be unlisted.")
    with db.connect() as con:
        if not con.execute("update plans set listed = ? where id = ?", (int(body.listed), plan_id)).rowcount:
            raise HTTPException(404, "Plan not found.")
        audit(con, "plan.listed", f"Plan #{plan_id} {'relisted' if body.listed else 'unlisted'}")
    return {"ok": True}


@router.get("/payments", dependencies=[Depends(require_admin)])
def payments():
    with db.connect() as con:
        return [dict(r) for r in con.execute(
            "select p.id, p.created_at, p.paid_at, p.status, p.outcome, p.amount_paise, p.razorpay_order_id, "
            "p.razorpay_payment_id, p.coupon, pl.name as plan_name, u.name as user_name, u.email, u.phone "
            "from payments p join plans pl on pl.id = p.plan_id left join users u on u.id = p.user_id "
            "order by p.id desc limit 500")]


@router.get("/settings", dependencies=[Depends(require_admin)])
def get_settings():
    return settings.all_settings()


@router.put("/settings", dependencies=[Depends(require_admin)])
def put_settings(body: dict[str, str]):
    """Save the given settings; an empty value goes back to the default."""
    changes = {k: v.strip() for k, v in body.items()}
    unknown = [k for k in changes if k not in settings.SPEC]
    if unknown:
        raise HTTPException(422, f"Unknown setting: {', '.join(unknown)}.")
    bad = [k for k, v in changes.items() if v and not settings.valid(k, v)]
    if bad:
        raise HTTPException(422, f"Check the value for: {', '.join(bad)}.")
    settings.save(changes)
    with db.connect() as con:
        audit(con, "settings.save", ", ".join(f"{k} = {v or '(default)'}" for k, v in changes.items()))
    return settings.all_settings()


class VoiceTest(BaseModel):
    text: str = Field(min_length=1, max_length=200)


@router.post("/voice-test", dependencies=[Depends(require_admin)])
async def voice_test(body: VoiceTest):
    """Speak a sample with the saved voice settings, so a wrong voice name shows up here rather than for learners."""
    if settings.get("tts_provider") == "browser":
        return {"audio": None, "note": "Voice is set to browser: learners hear their device's own voice."}
    audio = await azure_speech.speak(body.text)
    if audio is None:
        raise HTTPException(502, "No audio came back. Check the voice names and the Plivo/Azure keys in Vercel.")
    return {"audio": audio, "note": None}


# ---------- User management ----------

class UserEdit(BaseModel):
    xp: int | None = Field(default=None, ge=0, le=10_000_000)
    streak: int | None = Field(default=None, ge=0, le=10_000)
    level: str | None = Field(default=None, pattern="^(beginner|intermediate|advanced)$")
    interviews_left: int | None = Field(default=None, ge=0, le=1000)


class Blocked(BaseModel):
    blocked: bool


class ConfirmDelete(BaseModel):
    confirm: str  # the user's email (or name if they have none), typed by the admin


def _user(con, user_id: int) -> dict:
    row = con.execute("select * from users where id = ?", (user_id,)).fetchone()
    if not row:
        raise HTTPException(404, "User not found.")
    return db.load_plan(con, dict(row))


@router.get("/users/{user_id}", dependencies=[Depends(require_admin)])
def user_detail(user_id: int):
    with db.connect() as con:
        user = _user(con, user_id)
        today = con.execute("select seconds from usage where user_id = ? and day = ?", (user_id, db.today().isoformat())).fetchone()
        return {
            "user": {k: user[k] for k in ("id", "name", "email", "phone", "birth_year", "level", "xp", "streak", "last_active",
                                          "created_at", "explain_lang", "plan_expires", "interviews_used", "blocked")}
                    | {"plan_name": user["plan"]["name"], "interviews_left": db.interviews_left(user),
                       "daily_minutes": user["plan"]["daily_minutes"]},
            "speaking_seconds_today": today["seconds"] if today else 0,
            "activities": [dict(r) for r in con.execute(
                "select kind, score, xp, created_at from activities where user_id = ? order by id desc limit 50", (user_id,))],
            "mistakes": [dict(r) for r in con.execute(
                "select type, original, correction, source, created_at from mistakes where user_id = ? order by id desc limit 50",
                (user_id,))],
            "payments": [dict(r) for r in con.execute(
                "select p.created_at, p.paid_at, p.status, p.amount_paise, pl.name as plan_name from payments p "
                "join plans pl on pl.id = p.plan_id where p.user_id = ? order by p.id desc", (user_id,))],
        }


@router.patch("/users/{user_id}", dependencies=[Depends(require_admin)])
def edit_user(user_id: int, body: UserEdit):
    with db.connect() as con:
        user = _user(con, user_id)
        changes: dict[str, object] = {k: v for k, v in (("xp", body.xp), ("streak", body.streak), ("level", body.level)) if v is not None}
        if body.streak is not None:
            changes["last_active"] = db.today().isoformat()  # a restored streak counts from today, or it shows as broken
        if body.interviews_left is not None:
            allowance = user["plan"]["interviews"]
            if allowance is None:
                raise HTTPException(409, "This plan has unlimited interviews.")
            changes["interviews_used"] = max(0, allowance - body.interviews_left)
        if not changes:
            raise HTTPException(422, "Nothing to change.")
        con.execute(f"update users set {', '.join(f'{k} = ?' for k in changes)} where id = ?", (*changes.values(), user_id))
        audit(con, "user.edit", f"{user['name']} (#{user_id}): " + ", ".join(f"{k} {user.get(k)} → {v}" for k, v in changes.items()))
    return {"ok": True}


@router.post("/users/{user_id}/blocked", dependencies=[Depends(require_admin)])
def block_user(user_id: int, body: Blocked):
    with db.connect() as con:
        user = _user(con, user_id)
        con.execute("update users set blocked = ? where id = ?", (int(body.blocked), user_id))
        audit(con, "user.block" if body.blocked else "user.unblock", f"{user['name']} (#{user_id})")
    return {"ok": True}


@router.post("/users/{user_id}/delete", dependencies=[Depends(require_admin)])
def delete_user(user_id: int, body: ConfirmDelete):
    """Permanent: the learner's data and sign-in. Payments stay (tax records) without the name."""
    with db.connect() as con:
        user = _user(con, user_id)
    expected = user["email"] or user["name"]
    if body.confirm.strip().lower() != expected.lower():
        raise HTTPException(422, f"Type {'the email' if user['email'] else 'the name'} exactly to confirm.")
    learners.remove_account(user)
    with db.connect() as con:
        audit(con, "user.delete", f"Deleted {user['name']} ({expected}, #{user_id})")
    return {"ok": True}


# ---------- Plans: edit in place ----------

class PlanEdit(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    price_inr: int = Field(ge=0, le=100_000)
    days: int | None = Field(default=None, ge=1, le=3650)  # None only for Free (never expires)
    interviews: int | None = Field(default=None, ge=0, le=1000)
    daily_minutes: int = Field(ge=1, le=240)
    azure_voice: bool = True
    mrp_inr: int | None = Field(default=None, ge=1, le=100_000)  # real price before discount; None = no discount
    sale_ends: date | None = None  # last day of the discount price; None = no end


@router.put("/plans/{plan_id}", dependencies=[Depends(require_admin)])
def edit_plan(plan_id: int, body: PlanEdit):
    """Changes apply to future purchases and plan switches; people already on the plan keep their end date."""
    free = plan_id == db.FREE_PLAN_ID
    if free and (body.price_inr or body.days is not None):
        raise HTTPException(422, "Free must cost ₹0 and never expire.")
    if not free and body.days is None:
        raise HTTPException(422, "Paid plans need a length in days.")
    _check_mrp(body)
    try:
        with db.connect() as con:
            old = con.execute("select * from plans where id = ?", (plan_id,)).fetchone()
            if not old:
                raise HTTPException(404, "Plan not found.")
            new = {"name": " ".join(body.name.split()), "price_inr": body.price_inr, "mrp_inr": body.mrp_inr,
                   "sale_ends": body.sale_ends and body.sale_ends.isoformat(), "days": body.days, "interviews": body.interviews,
                   "daily_minutes": body.daily_minutes, "azure_voice": int(body.azure_voice)}
            con.execute(f"update plans set {', '.join(f'{k} = ?' for k in new)} where id = ?", (*new.values(), plan_id))
            diff = [f"{k} {old[k]} → {v}" for k, v in new.items() if old[k] != v]
            audit(con, "plan.edit", f"{old['name']}: " + (", ".join(diff) or "no change"))
    except psycopg.IntegrityError:
        raise HTTPException(409, "A plan with that name already exists.")
    return {"ok": True}


# ---------- Coupons ----------

class NewCoupon(BaseModel):
    code: str = Field(pattern="^[A-Za-z0-9_-]{3,20}$")
    percent_off: int = Field(ge=1, le=90)  # Razorpay can't take a free order; give free plans from the user panel
    plan_id: int | None = None  # None = any plan
    max_uses: int | None = Field(default=None, ge=1, le=1_000_000)
    expires: date | None = None


class Active(BaseModel):
    active: bool


@router.get("/coupons", dependencies=[Depends(require_admin)])
def coupons():
    with db.connect() as con:
        return [dict(r) for r in con.execute(
            "select c.*, p.name as plan_name from coupons c left join plans p on p.id = c.plan_id order by c.active desc, c.id desc")]


@router.post("/coupons", dependencies=[Depends(require_admin)])
def create_coupon(body: NewCoupon):
    code = body.code.upper()
    try:
        with db.connect() as con:
            if body.plan_id and not con.execute("select 1 from plans where id = ?", (body.plan_id,)).fetchone():
                raise HTTPException(404, "Plan not found.")
            coupon_id = con.execute(
                "insert into coupons (code, percent_off, plan_id, max_uses, expires) values (?, ?, ?, ?, ?) returning id",
                (code, body.percent_off, body.plan_id, body.max_uses, body.expires and body.expires.isoformat())).fetchone()["id"]
            audit(con, "coupon.create", f"{code}: {body.percent_off}% off")
    except psycopg.IntegrityError:
        raise HTTPException(409, "A coupon with that code already exists.")
    return {"id": coupon_id}


@router.post("/coupons/{coupon_id}/active", dependencies=[Depends(require_admin)])
def set_coupon_active(coupon_id: int, body: Active):
    with db.connect() as con:
        row = con.execute("update coupons set active = ? where id = ? returning code", (int(body.active), coupon_id)).fetchone()
        if not row:
            raise HTTPException(404, "Coupon not found.")
        audit(con, "coupon.active", f"{row['code']} {'turned on' if body.active else 'turned off'}")
    return {"ok": True}


# ---------- Export and audit ----------

def _csv(rows: list[dict], filename: str) -> Response:
    out = io.StringIO()
    if rows:
        w = csv.DictWriter(out, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    return Response(out.getvalue(), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.get("/export/users.csv", dependencies=[Depends(require_admin)])
def export_users():
    with db.connect() as con:
        rows = [dict(r) for r in con.execute(
            "select u.id, u.name, u.email, u.phone, u.birth_year, u.level, u.xp, u.streak, u.last_active, u.created_at, "
            "p.name as plan, u.plan_expires, u.interviews_used, u.blocked from users u join plans p on p.id = u.plan_id order by u.id")]
    return _csv(rows, "users.csv")


@router.get("/export/payments.csv", dependencies=[Depends(require_admin)])
def export_payments():
    return _csv(payments(), "payments.csv")


@router.get("/audit", dependencies=[Depends(require_admin)])
def audit_log():
    with db.connect() as con:
        return [dict(r) for r in con.execute("select at, action, detail from admin_audit order by id desc limit 300")]
