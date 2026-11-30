"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, LifeBuoy, RotateCcw, Search, Send, UserRound } from "lucide-react";
import { Avatar, EmptyState, IconTile, Pill, Segmented, Skeleton, cn } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorText } from "@/lib/api";
import { STATUS, categoryIcon, categoryLabel, when, type Ticket, type TicketStatus, type TicketSummary } from "@/lib/support";
import { usePoll } from "@/lib/usePoll";
import type { Call } from "./UserPanel";

type Filter = TicketStatus | "all";
type Row = TicketSummary & { user_name: string; email: string | null; messages: number };
type Detail = Ticket & { user_id: number; user_name: string; email: string | null; phone: string | null; avatar_url: string | null; plan_name: string };

/** Support queue: requests needing a reply come first, oldest waiting at the top. */
export function SupportDesk({ call, onOpenUser }: { call: Call; onOpenUser: (id: number) => void }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<{ tickets: Row[]; counts: Record<TicketStatus, number> } | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    call<{ tickets: Row[]; counts: Record<TicketStatus, number> }>(`/v1/admin/support?status=${filter}&q=${encodeURIComponent(query)}`)
      .then(setData).catch((e) => setMessage(errorText(e)));
  }, [call, filter, query]);
  useEffect(load, [load]);
  usePoll(load, 10_000); // new requests and replies join the queue without a reload

  const counts = data?.counts;
  const label = (s: TicketStatus, text: string) => (counts ? `${text} (${counts[s]})` : text);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader className="gap-3">
          <CardDescription>Learners raise requests from Help & support on web and mobile. Your reply shows in their app.</CardDescription>
          <div className="overflow-x-auto">
            <Segmented label="Filter requests" value={filter} onChange={(v) => { setFilter(v); setOpenId(null); }}
              options={[{ value: "open", label: label("open", "Needs reply") }, { value: "answered", label: label("answered", "Waiting") },
                { value: "closed", label: label("closed", "Closed") }, { value: "all", label: "All" }]} />
          </div>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-3" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search subject, name, email or #id"
              aria-label="Search requests" className="pl-10" />
          </div>
        </CardHeader>
        <CardContent>
          {!data ? (message ? <p role="alert" className="text-sm text-danger-fg">{message}</p> : <Skeleton className="h-48" />) : data.tickets.length === 0 ? (
            <EmptyState icon={LifeBuoy} title={filter === "open" ? "All caught up" : "Nothing here"} text={filter === "open" ? "No request is waiting for a reply." : undefined} />
          ) : (
            <ul className="flex flex-col gap-1">
              {data.tickets.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpenId(t.id)} aria-current={openId === t.id ? "true" : undefined}
                    className={cn("flex w-full items-start gap-3 rounded-tile px-2 py-2.5 text-left transition-colors hover:bg-hover", openId === t.id && "bg-raised")}>
                    <IconTile icon={categoryIcon(t.category)} tone={t.status === "open" ? "coral" : "raised"} size={36} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-semibold">{t.subject}</span>
                        <Pill tone={STATUS[t.status].tone} dot>{STATUS[t.status].admin}</Pill>
                      </span>
                      <span className="truncate text-xs text-fg-2">{t.user_name} · {categoryLabel(t.category)}</span>
                      <span className="truncate text-xs text-fg-3">#{t.id} · {t.messages} message{t.messages === 1 ? "" : "s"} · updated {when(t.updated_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-7">
        {openId === null ? (
          <EmptyState icon={LifeBuoy} title="Pick a request" text="Choose a request to read it and reply." />
        ) : (
          <TicketPanel key={openId} id={openId} call={call} onChanged={load} onOpenUser={onOpenUser} />
        )}
      </div>
    </div>
  );
}

function TicketPanel({ id, call, onChanged, onOpenUser }: { id: number; call: Call; onChanged: () => void; onOpenUser: (id: number) => void }) {
  const [t, setT] = useState<Detail | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    call<Detail>(`/v1/admin/support/${id}`).then(setT).catch((e) => setError(errorText(e)));
  }, [call, id]);
  useEffect(load, [load]);
  usePoll(load, 4_000); // live chat: the learner's replies appear within a few seconds

  // When a new message arrives (not on first load), bring it into view.
  const end = useRef<HTMLLIElement>(null);
  const count = useRef(0);
  useEffect(() => {
    const n = t?.messages.length ?? 0;
    if (count.current && n > count.current) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    count.current = n;
  }, [t?.messages.length]);

  async function send(path: string, body: unknown, clearReply: boolean) {
    setBusy(true);
    setError("");
    try {
      setT(await call<Detail>(path, { method: "POST", body: JSON.stringify(body) }));
      if (clearReply) setReply("");
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!t) return error ? <p role="alert" className="text-sm text-danger-fg">{error}</p> : <Skeleton className="h-96 rounded-card" />;
  const closed = t.status === "closed";

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={STATUS[t.status].tone} dot>{STATUS[t.status].admin}</Pill>
          <span className="text-xs text-fg-3">#{t.id} · {categoryLabel(t.category)} · opened {when(t.created_at)}</span>
        </div>
        <CardTitle className="text-xl">{t.subject}</CardTitle>
        <div className="flex flex-wrap items-center gap-3 rounded-tile bg-raised p-3">
          <Avatar name={t.user_name} src={t.avatar_url ?? undefined} size={40} />
          <div className="flex min-w-0 flex-1 flex-col text-sm">
            <span className="font-semibold">{t.user_name} <span className="font-normal text-fg-3">· {t.plan_name} plan</span></span>
            <span className="truncate text-fg-2">{[t.email, t.phone].filter(Boolean).join(" · ")}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onOpenUser(t.user_id)}><UserRound />View learner</Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col gap-3" aria-label="Conversation">
          {t.messages.map((m) => (
            <li key={m.id} className={cn("flex max-w-[85%] flex-col gap-1", m.author === "admin" ? "self-end items-end" : "self-start")}>
              <span className="text-xs font-semibold text-fg-3">{m.author === "admin" ? "Support" : t.user_name} · {when(m.created_at)}</span>
              <p className={cn("rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap", m.author === "admin" ? "bg-mint text-on-mint" : "bg-raised text-fg")}>{m.body}</p>
            </li>
          ))}
          <li ref={end} aria-hidden />
        </ol>

        <form onSubmit={(e) => { e.preventDefault(); send(`/v1/admin/support/${id}/messages`, { message: reply }, true); }}
          className="flex flex-col gap-2 border-t border-line pt-4">
          <Label htmlFor="admin-reply">Reply to {t.user_name}</Label>
          <Textarea id="admin-reply" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} rows={4} />
          <p role="alert" className="text-sm text-danger-fg empty:hidden">{error}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !reply.trim()}><Send />Send reply</Button>
            <Button type="button" variant="secondary" disabled={busy || !reply.trim()}
              onClick={() => send(`/v1/admin/support/${id}/messages`, { message: reply, close: true }, true)}>
              <CheckCircle2 />Send and close
            </Button>
            {closed ? (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => send(`/v1/admin/support/${id}/status`, { status: "open" }, false)}>
                <RotateCcw />Reopen
              </Button>
            ) : (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => send(`/v1/admin/support/${id}/status`, { status: "closed" }, false)}>
                <CheckCircle2 />Close without reply
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
