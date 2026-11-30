"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, LifeBuoy, LoaderCircle, MessageSquarePlus, Send } from "lucide-react";
import { BrandMark, Mascot } from "@/components/Brand";
import { Avatar, EmptyState, IconTile, Page, PageHeader, Pill, Skeleton, cn } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, getMe, postJson, useRequireLogin, type User } from "@/lib/api";
import { CATEGORIES, STATUS, categoryIcon, categoryLabel, when, type Ticket, type TicketSummary } from "@/lib/support";
import { usePoll } from "@/lib/usePoll";

type View = number | { topic: string } | null; // an open request, the form (with its topic), or nothing

/** Raise a request with the support team and follow the conversation. */
export default function Support() {
  useRequireLogin();
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [view, setView] = useState<View>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    api<TicketSummary[]>("/v1/support/tickets").then(setTickets).catch((e) => setMessage(errorText(e)));
  }, []);
  useEffect(load, [load]);
  usePoll(load, 15_000); // statuses and "new reply" dots update without a reload
  useEffect(() => void getMe<{ user: User }>().then((r) => setMe(r.user)).catch(() => {}), []);

  if (!tickets) {
    return (
      <Page className="max-w-5xl">
        {message ? <p role="alert" className="text-sm text-danger-fg">{message}</p> : <p role="status" className="sr-only">Loading…</p>}
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 rounded-card" />
      </Page>
    );
  }

  const waiting = tickets.filter((t) => t.status === "answered").length;
  const newRequest = (topic = "bug") => setView({ topic });

  return (
    <Page className="max-w-5xl">
      <PageHeader
        title="Help & support"
        subtitle="Tell us what's wrong or what you'd like. Our team usually replies within a day, and you'll see it here and in the app."
        actions={tickets.length > 0 && <Button onClick={() => newRequest()}><MessageSquarePlus />New request</Button>}
      />

      {tickets.length === 0 && view === null ? (
        <Topics onPick={newRequest} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* On phones the list hides while a request or the form is open. */}
          <Card className={cn("lg:col-span-5", view !== null && "max-lg:hidden")}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                Your requests
                {waiting > 0 && <Pill tone="mint" dot>{waiting} new {waiting === 1 ? "reply" : "replies"}</Pill>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tickets.length === 0 ? (
                <p className="text-sm text-fg-2">Your conversations with support show up here.</p>
              ) : (
                <ul className="-mx-2 flex flex-col gap-1">
                  {tickets.map((t) => (
                    <li key={t.id}>
                      <TicketRow t={t} selected={view === t.id} onClick={() => setView(t.id)} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className={cn("lg:col-span-7", view === null && "max-lg:hidden")}>
            {view === null ? (
              <EmptyState mascot icon={LifeBuoy} title="Pick a request" text="Choose a request to read the replies, or start a new one." />
            ) : typeof view === "object" ? (
              <NewRequest key={view.topic} topic={view.topic} onBack={() => setView(null)} onCreated={(t) => { load(); setView(t.id); }} />
            ) : (
              <Thread key={view} id={view} me={me} onBack={() => setView(null)} onChanged={load} />
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

/** First visit: pick what the problem is about. */
function Topics({ onPick }: { onPick: (topic: string) => void }) {
  return (
    <section aria-labelledby="topics-heading" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <h2 id="topics-heading" className="text-lg font-semibold">How can we help?</h2>
        <Mascot className="-mb-4 w-24 sm:w-28" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => (
          <button key={c.value} type="button" onClick={() => onPick(c.value)}
            className="group flex items-start gap-3 rounded-card border border-line bg-surface p-4 text-left shadow-card transition hover:-translate-y-px hover:border-mint">
            <IconTile icon={c.icon} tone="mint" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold text-fg">{c.label}</span>
              <span className="text-sm text-fg-2">{c.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function TicketRow({ t, selected, onClick }: { t: TicketSummary; selected: boolean; onClick: () => void }) {
  const fresh = t.status === "answered";
  return (
    <button type="button" onClick={onClick} aria-current={selected ? "true" : undefined}
      className={cn("flex w-full items-start gap-3 rounded-tile px-2 py-2.5 text-left transition-colors hover:bg-hover", selected && "bg-raised")}>
      <IconTile icon={categoryIcon(t.category)} tone={fresh ? "mint" : "raised"} size={36} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className={cn("truncate text-sm", fresh ? "font-bold" : "font-semibold")}>{t.subject}</span>
          {fresh && <span className="size-2 shrink-0 rounded-full bg-mint-hover" aria-label="New reply" />}
        </span>
        {t.last_message && <span className="truncate text-xs text-fg-2">{t.last_message}</span>}
        <span className="flex items-center gap-2 text-xs text-fg-3">
          <span className={cn(fresh ? "font-semibold text-accent-fg" : t.status === "open" && "text-coral")}>{STATUS[t.status].learner}</span>
          · {when(t.updated_at)}
        </span>
      </span>
    </button>
  );
}

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" onClick={onBack} className="flex w-fit items-center gap-1.5 text-sm font-semibold text-fg-2 hover:text-fg lg:hidden">
      <ArrowLeft size={16} aria-hidden />All requests
    </button>
  );
}

function NewRequest({ topic, onBack, onCreated }: { topic: string; onBack: () => void; onCreated: (t: Ticket) => void }) {
  const [category, setCategory] = useState(topic);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onCreated(await postJson<Ticket>("/v1/support/tickets", { category, subject, message: body }));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-(--card-spacing)">
        <CardHeader>
          <button type="button" onClick={onBack} className="flex w-fit items-center gap-1.5 text-sm font-semibold text-fg-2 hover:text-fg">
            <ArrowLeft size={16} aria-hidden />Back
          </button>
          <CardTitle className="text-xl">New request</CardTitle>
          <CardDescription>Include what you did, what you expected and what happened. Screen or plan names help us fix it faster.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Topic</legend>
            <div role="radiogroup" className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const on = category === c.value;
                return (
                  <button key={c.value} type="button" role="radio" aria-checked={on} onClick={() => setCategory(c.value)}
                    className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                      on ? "border-mint bg-mint text-on-mint" : "border-line bg-surface text-fg-2 hover:text-fg")}>
                    <c.icon size={15} aria-hidden />{c.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="support-subject">Subject</Label>
            <Input id="support-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required minLength={3} maxLength={120}
              placeholder="e.g. I paid but my plan didn't change" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="support-message">Message</Label>
            <Textarea id="support-message" value={body} onChange={(e) => setBody(e.target.value)} required minLength={5} maxLength={4000} rows={6}
              placeholder="What happened? When did it start?" />
            <span className="self-end text-xs text-fg-3 tabular-nums">{body.length} / 4000</span>
          </div>
          <p role="alert" className="text-sm text-danger-fg empty:hidden">{error}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? <><LoaderCircle className="animate-spin" />Sending…</> : <><Send />Send to support</>}
            </Button>
            <span className="flex items-center gap-1.5 text-xs text-fg-3"><Clock size={14} aria-hidden />Usually answered within a day</span>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}

const SupportMark = () => <BrandMark size={32} className="rounded-full" />;

function Thread({ id, me, onBack, onChanged }: { id: number; me: User | null; onBack: () => void; onChanged: () => void }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<Ticket>(`/v1/support/tickets/${id}`).then(setTicket).catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(load, [load]);
  usePoll(load, 4_000); // live chat: support's replies appear within a few seconds

  // When a new message arrives (not on first load), bring it into view.
  const end = useRef<HTMLLIElement>(null);
  const count = useRef(0);
  useEffect(() => {
    const n = ticket?.messages.length ?? 0;
    if (count.current && n > count.current) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    count.current = n;
  }, [ticket?.messages.length]);

  async function act(path: string, data: unknown) {
    setBusy(true);
    setError("");
    try {
      setTicket(await postJson<Ticket>(path, data));
      setReply("");
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ticket) return error ? <p role="alert" className="text-sm text-danger-fg">{error}</p> : <Skeleton className="h-80 rounded-card" />;
  const closed = ticket.status === "closed";
  const Icon = categoryIcon(ticket.category);

  return (
    <Card>
      <CardHeader className="gap-3 border-b border-line pb-5">
        <BackLink onBack={onBack} />
        <div className="flex items-start gap-3">
          <IconTile icon={Icon} tone="mint" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <CardTitle className="text-xl leading-tight">{ticket.subject}</CardTitle>
            <span className="text-xs text-fg-3">#{ticket.id} · {categoryLabel(ticket.category)} · opened {when(ticket.created_at)}</span>
          </div>
          <Pill tone={STATUS[ticket.status].tone} dot className="max-sm:hidden">{STATUS[ticket.status].learner}</Pill>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 pt-5">
        <ol className="flex flex-col gap-4" aria-label="Conversation">
          {ticket.messages.map((m) => {
            const mine = m.author === "user";
            return (
              <li key={m.id} className={cn("flex items-end gap-2.5", mine && "flex-row-reverse")}>
                {mine ? <Avatar name={me?.name ?? "You"} src={me?.avatar_url ?? undefined} size={32} /> : <SupportMark />}
                <div className={cn("flex max-w-[80%] flex-col gap-1", mine && "items-end")}>
                  <span className="text-xs text-fg-3"><span className="font-semibold text-fg-2">{mine ? "You" : "Rakkoon support"}</span> · {when(m.created_at)}</span>
                  <p className={cn("px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                    mine ? "rounded-2xl rounded-br-md bg-mint text-on-mint" : "rounded-2xl rounded-bl-md bg-raised text-fg")}>{m.body}</p>
                </div>
              </li>
            );
          })}
          {ticket.status === "open" && (
            <li className="flex items-center gap-2 self-center rounded-full bg-raised px-3 py-1.5 text-xs text-fg-2">
              <Clock size={13} aria-hidden />Waiting for our team. We usually reply within a day.
            </li>
          )}
          {closed && (
            <li className="flex items-center gap-2 self-center rounded-full bg-raised px-3 py-1.5 text-xs text-fg-2">
              <CheckCircle2 size={13} aria-hidden />This request is closed.
            </li>
          )}
          <li ref={end} aria-hidden />
        </ol>
        {/* Screen readers hear new replies as they arrive. */}
        <p className="sr-only" aria-live="polite">{ticket.messages.at(-1)?.author === "admin" ? `Support replied: ${ticket.messages.at(-1)?.body}` : ""}</p>

        <form onSubmit={(e) => { e.preventDefault(); act(`/v1/support/tickets/${id}/messages`, { message: reply }); }}
          className="flex flex-col gap-3 rounded-tile border border-line bg-raised/40 p-3">
          <Label htmlFor="support-reply" className="sr-only">Reply</Label>
          <Textarea id="support-reply" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} rows={3}
            placeholder={closed ? "Still need help? Writing here reopens this request." : "Write a reply…"} className="border-0 bg-surface" />
          <p role="alert" className="text-sm text-danger-fg empty:hidden">{error}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!closed ? (
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => act(`/v1/support/tickets/${id}/close`, {})}>
                <CheckCircle2 />My problem is solved
              </Button>
            ) : <span />}
            <Button type="submit" disabled={busy || !reply.trim()}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Send />}{closed ? "Reopen and send" : "Send"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
