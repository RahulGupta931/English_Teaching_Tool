"""Support: learners raise a request and chat with the team; admins see every request, reply and close it.

Status: open (waiting for support) -> answered (support replied, waiting for the learner) -> closed.
A learner's reply reopens a request; an admin can also set the status directly.
"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import db
from app.admin import audit, require_admin
from app.auth import current_user

router = APIRouter(prefix="/v1/support")
admin_router = APIRouter(prefix="/v1/admin/support", dependencies=[Depends(require_admin)])

NOW = "to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')"
MAX_OPEN = 5  # unanswered requests per learner, so one person can't flood the queue

Category = Literal["account", "payment", "bug", "feedback", "other"]
Status = Literal["open", "answered", "closed"]


class NewTicket(BaseModel):
    category: Category
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=5, max_length=4000)


class Reply(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class AdminReply(Reply):
    close: bool = False  # reply and close in one step


class SetStatus(BaseModel):
    status: Status


def _clean(text: str) -> str:
    text = text.strip()
    if not text:
        raise HTTPException(422, "Please write a message.")
    return text


def _thread(con, ticket: dict) -> dict:
    messages = [dict(r) for r in con.execute(
        "select id, author, body, created_at from support_messages where ticket_id = ? order by id", (ticket["id"],))]
    return {**ticket, "messages": messages}


def _own(con, user: dict, ticket_id: int) -> dict:
    row = con.execute("select id, category, subject, status, created_at, updated_at from support_tickets "
                      "where id = ? and user_id = ?", (ticket_id, user["id"])).fetchone()
    if not row:  # someone else's request looks the same as a missing one
        raise HTTPException(404, "Request not found.")
    return dict(row)


def _post(con, ticket_id: int, author: str, body: str, status: str) -> None:
    con.execute("insert into support_messages (ticket_id, author, body) values (?, ?, ?)", (ticket_id, author, body))
    con.execute(f"update support_tickets set status = ?, updated_at = {NOW} where id = ?", (status, ticket_id))


# ---------- Learners ----------

@router.get("/tickets")
def my_tickets(user: dict = Depends(current_user)):
    with db.connect() as con:
        return [dict(r) for r in con.execute(
            "select t.id, t.category, t.subject, t.status, t.created_at, t.updated_at, "
            "(select body from support_messages m where m.ticket_id = t.id order by m.id desc limit 1) as last_message "
            "from support_tickets t where t.user_id = ? order by t.updated_at desc, t.id desc", (user["id"],))]


@router.post("/tickets")
def create_ticket(body: NewTicket, user: dict = Depends(current_user)):
    subject, message = _clean(body.subject), _clean(body.message)
    with db.connect() as con:
        waiting = con.execute("select count(*) as n from support_tickets where user_id = ? and status = 'open'",
                              (user["id"],)).fetchone()["n"]
        if waiting >= MAX_OPEN:
            raise HTTPException(429, "You already have several requests waiting. We'll reply to those first.")
        ticket_id = con.execute("insert into support_tickets (user_id, category, subject) values (?, ?, ?) returning id",
                                (user["id"], body.category, subject)).fetchone()["id"]
        _post(con, ticket_id, "user", message, "open")
        return _thread(con, _own(con, user, ticket_id))


@router.get("/tickets/{ticket_id}")
def get_ticket(ticket_id: int, user: dict = Depends(current_user)):
    with db.connect() as con:
        return _thread(con, _own(con, user, ticket_id))


@router.post("/tickets/{ticket_id}/messages")
def reply(ticket_id: int, body: Reply, user: dict = Depends(current_user)):
    message = _clean(body.message)
    with db.connect() as con:
        _own(con, user, ticket_id)
        _post(con, ticket_id, "user", message, "open")  # a reply reopens a closed request
        return _thread(con, _own(con, user, ticket_id))


@router.post("/tickets/{ticket_id}/close")
def close(ticket_id: int, user: dict = Depends(current_user)):
    with db.connect() as con:
        _own(con, user, ticket_id)
        con.execute(f"update support_tickets set status = 'closed', updated_at = {NOW} where id = ?", (ticket_id,))
        return _thread(con, _own(con, user, ticket_id))


# ---------- Admin ----------

def _admin_ticket(con, ticket_id: int) -> dict:
    row = con.execute(
        "select t.id, t.category, t.subject, t.status, t.created_at, t.updated_at, t.user_id, "
        "u.name as user_name, u.email, u.phone, u.avatar_url, u.plan_id, p.name as plan_name "
        "from support_tickets t join users u on u.id = t.user_id join plans p on p.id = u.plan_id where t.id = ?",
        (ticket_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Request not found.")
    return _thread(con, dict(row))


@admin_router.get("")
def all_tickets(status: Status | Literal["all"] = "open", q: str = ""):
    """Oldest waiting first for open requests (a queue), newest activity first otherwise."""
    order = "t.updated_at asc" if status == "open" else "t.updated_at desc"
    with db.connect() as con:
        counts = {r["status"]: r["n"] for r in con.execute("select status, count(*) as n from support_tickets group by status")}
        rows = [dict(r) for r in con.execute(
            "select t.id, t.category, t.subject, t.status, t.created_at, t.updated_at, u.name as user_name, u.email, "
            "(select count(*) from support_messages m where m.ticket_id = t.id) as messages, "
            "(select body from support_messages m where m.ticket_id = t.id order by m.id desc limit 1) as last_message "
            "from support_tickets t join users u on u.id = t.user_id "
            "where (? = 'all' or t.status = ?) and (t.subject ilike ? or u.name ilike ? or coalesce(u.email, '') ilike ? "
            "or cast(t.id as text) = ?) "
            f"order by {order}, t.id limit 300",
            (status, status, *(f"%{q.strip()}%",) * 3, q.strip().lstrip("#")))]
    return {"tickets": rows, "counts": {s: counts.get(s, 0) for s in ("open", "answered", "closed")}}


@admin_router.get("/{ticket_id}")
def admin_get(ticket_id: int):
    with db.connect() as con:
        return _admin_ticket(con, ticket_id)


@admin_router.post("/{ticket_id}/messages")
def admin_reply(ticket_id: int, body: AdminReply):
    message = _clean(body.message)
    with db.connect() as con:
        _admin_ticket(con, ticket_id)
        _post(con, ticket_id, "admin", message, "closed" if body.close else "answered")
        audit(con, "support.reply", f"Replied to request #{ticket_id}{' and closed it' if body.close else ''}")
        return _admin_ticket(con, ticket_id)


@admin_router.post("/{ticket_id}/status")
def admin_status(ticket_id: int, body: SetStatus):
    with db.connect() as con:
        _admin_ticket(con, ticket_id)
        con.execute(f"update support_tickets set status = ?, updated_at = {NOW} where id = ?", (body.status, ticket_id))
        audit(con, "support.status", f"Request #{ticket_id} marked {body.status}")
        return _admin_ticket(con, ticket_id)
