"use client";

import { useEffect, useState } from "react";
import { Ban, Check, LoaderCircle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorText } from "@/lib/api";

export type Call = <T>(path: string, init?: RequestInit) => Promise<T>;
type Detail = {
  user: {
    id: number; name: string; email: string | null; phone: string | null; birth_year: number; level: string | null; xp: number;
    streak: number; last_active: string | null; created_at: string; explain_lang: string; plan_name: string; plan_expires: string | null;
    interviews_used: number; interviews_left: number | null; daily_minutes: number; blocked: number;
  };
  speaking_seconds_today: number;
  activities: { kind: string; score: number | null; xp: number; created_at: string }[];
  mistakes: { type: string; original: string; correction: string; source: string; created_at: string }[];
  payments: { created_at: string; paid_at: string | null; status: string; amount_paise: number; plan_name: string }[];
};

/** One learner: details, adjust XP/streak/level/interviews, block, delete. `onChanged` refreshes the list behind it. */
export function UserPanel({ userId, call, onClose, onChanged }: { userId: number; call: Call; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [form, setForm] = useState({ xp: "", streak: "", level: "", interviews_left: "" });
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    call<Detail>(`/v1/admin/users/${userId}`).then((x) => {
      setD(x);
      setForm({ xp: String(x.user.xp), streak: String(x.user.streak), level: x.user.level ?? "", interviews_left: x.user.interviews_left === null ? "" : String(x.user.interviews_left) });
    }).catch((e) => setMessage(errorText(e)));
  }, [call, userId, version]);

  async function act(run: () => Promise<unknown>, done: string, close = false) {
    setBusy(true);
    setMessage("");
    try {
      await run();
      onChanged();
      if (close) onClose();
      else { setMessage(done); setVersion((v) => v + 1); }
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const u = d?.user;
  const changes = u ? Object.fromEntries(Object.entries({
    xp: form.xp !== String(u.xp) ? Number(form.xp) : undefined,
    streak: form.streak !== String(u.streak) ? Number(form.streak) : undefined,
    level: form.level && form.level !== (u.level ?? "") ? form.level : undefined,
    interviews_left: u.interviews_left !== null && form.interviews_left !== String(u.interviews_left) ? Number(form.interviews_left) : undefined,
  }).filter(([, v]) => v !== undefined)) : {};
  const confirmWord = u?.email ?? u?.name ?? "";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {!u ? (
          <p role="status" className="py-8 text-center text-sm text-fg-2">{message || "Loading…"}</p>
        ) : (
          <div className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {u.name}
                {!!u.blocked && <Badge variant="destructive">Blocked</Badge>}
              </DialogTitle>
              <DialogDescription>
                {[u.email, u.phone].filter(Boolean).join(" · ")} · Joined {u.created_at.slice(0, 10)} · Last active {u.last_active ?? "never"}
              </DialogDescription>
            </DialogHeader>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Plan", u.plan_name + (u.plan_expires ? ` (to ${u.plan_expires})` : "")], ["Speaking today", `${Math.round(d.speaking_seconds_today / 60)} of ${u.daily_minutes} min`],
                ["Activities", String(d.activities.length)], ["Mistakes", String(d.mistakes.length)]].map(([k, v]) => (
                <div key={k} className="rounded-tile bg-raised p-3">
                  <dt className="text-xs text-fg-2">{k}</dt><dd className="text-sm font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            <section aria-labelledby="adjust" className="flex flex-col gap-3">
              <h3 id="adjust" className="text-sm font-semibold">Adjust</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field id="u-xp" label="XP"><Input id="u-xp" type="number" min={0} value={form.xp} onChange={(e) => setForm({ ...form, xp: e.target.value })} /></Field>
                <Field id="u-streak" label="Streak (days)"><Input id="u-streak" type="number" min={0} value={form.streak} onChange={(e) => setForm({ ...form, streak: e.target.value })} /></Field>
                <Field id="u-level" label="Level">
                  <select id="u-level" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="h-9 rounded-input border border-input bg-surface px-2.5 text-sm">
                    {!u.level && <option value="">Not set</option>}
                    {["beginner", "intermediate", "advanced"].map((l) => <option key={l} value={l} className="capitalize">{l}</option>)}
                  </select>
                </Field>
                <Field id="u-int" label="Interviews left">
                  <Input id="u-int" type="number" min={0} value={form.interviews_left} disabled={u.interviews_left === null}
                    placeholder={u.interviews_left === null ? "Unlimited" : undefined} onChange={(e) => setForm({ ...form, interviews_left: e.target.value })} />
                </Field>
              </div>
              <Button className="self-start" disabled={busy || Object.keys(changes).length === 0}
                onClick={() => act(() => call(`/v1/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify(changes) }), "Saved.")}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Check />}Save changes
              </Button>
            </section>

            <History title="Recent activity" empty="No activity yet." rows={d.activities.slice(0, 10).map((a) => ({
              when: a.created_at.slice(0, 16), what: a.kind.replace(/_/g, " "), right: `${a.score ?? "–"} · +${a.xp} XP` }))} />
            <History title="Recent mistakes" empty="No mistakes saved." rows={d.mistakes.slice(0, 8).map((m) => ({
              when: m.created_at.slice(0, 10), what: m.type, detail: `${m.original} → ${m.correction}` }))} />
            <History title="Payments" empty="No payments." rows={d.payments.map((p) => ({
              when: (p.paid_at ?? p.created_at).slice(0, 16), what: p.plan_name, right: `₹${p.amount_paise / 100} · ${p.status === "paid" ? "Paid" : "Not paid"}` }))} />

            <section aria-labelledby="danger" className="flex flex-col gap-3 rounded-tile border border-danger/30 p-4">
              <h3 id="danger" className="text-sm font-semibold">Account</h3>
              <Button variant="secondary" className="self-start" disabled={busy}
                onClick={() => act(() => call(`/v1/admin/users/${u.id}/blocked`, { method: "POST", body: JSON.stringify({ blocked: !u.blocked }) }),
                  u.blocked ? "Unblocked: they can practise again." : "Blocked: they can't use the app until unblocked.")}>
                <Ban />{u.blocked ? "Unblock" : "Block"}
              </Button>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="u-confirm">Delete permanently: type <code>{confirmWord}</code> to confirm</Label>
                <div className="flex flex-wrap gap-2">
                  <Input id="u-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="max-w-xs" autoComplete="off" />
                  <Button variant="destructive" disabled={busy || confirm.trim().toLowerCase() !== confirmWord.toLowerCase()}
                    onClick={() => act(() => call(`/v1/admin/users/${u.id}/delete`, { method: "POST", body: JSON.stringify({ confirm }) }), "", true)}>
                    <Trash2 />Delete account
                  </Button>
                </div>
                <span className="text-xs text-fg-2">Removes their progress, mistakes and sign-in. Payment records stay, without their name. This can&apos;t be undone.</span>
              </div>
            </section>

            <p role="status" aria-live="polite" className="text-sm font-medium text-fg-2 empty:hidden">{message}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

type Row = { when: string; what: string; detail?: string; right?: string };

function History({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-fg-2">{empty}</p> : (
        <ul className="flex flex-col divide-y divide-line rounded-tile border border-line text-sm">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[auto_1fr_auto] gap-3 px-3 py-2">
              <span className="whitespace-nowrap text-fg-3 tabular-nums">{r.when}</span>
              <span className="min-w-0 truncate"><span className="capitalize">{r.what}</span>{r.detail && <span className="text-fg-2"> · {r.detail}</span>}</span>
              <span className="text-fg-2 tabular-nums">{r.right}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
