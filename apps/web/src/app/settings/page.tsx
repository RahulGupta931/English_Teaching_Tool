"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight, CreditCard, FileText, Globe, Info, LifeBuoy, LogOut, Palette, ReceiptText, ShieldCheck, Sparkles, UserRound, type LucideIcon,
} from "lucide-react";
import { Avatar, ButtonLink, IconTile, Page, PageHeader, Pill, Segmented, Skeleton, cn } from "@/components/ui";
import { api, ApiError, errorText, getMe, signOut, useRequireLogin, type User } from "@/lib/api";
import { setTheme, useTheme } from "@/lib/theme";

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Settings: who you are and your plan at the top, then grouped rows for preferences, billing, help and sign out. */
export default function SettingsPage() {
  useRequireLogin();
  const router = useRouter();
  const theme = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    getMe<{ user: User }>()
      .then((r) => setUser(r.user))
      // 428: profile not filled in yet; Home shows the profile form.
      .catch((e) => (e instanceof ApiError && e.status === 428 ? router.replace("/") : setMessage(errorText(e))));
  }, [router]);

  async function changeLanguage(explain_lang: string) {
    try {
      setUser(await api<User>("/v1/me", { method: "PATCH", body: JSON.stringify({ explain_lang }) }));
    } catch (e) {
      setMessage(errorText(e));
    }
  }

  if (!user) {
    return (
      <Page className="max-w-3xl" aria-busy={!message}>
        {message ? <p role="alert" className="text-sm text-danger-fg">{message}</p> : <p role="status" className="sr-only">Loading…</p>}
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </Page>
    );
  }

  const paid = !!user.plan.expires;

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Your preferences, plan and help, all in one place." />

      {/* Who you are and what you're on */}
      <section aria-label="Your account" className="flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
        <Avatar name={user.name} src={user.avatar_url ?? undefined} size={56} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-lg font-semibold">{user.name}</span>
          <span className="truncate text-sm text-fg-2">{user.email ?? user.phone}</span>
          <span className="flex flex-wrap items-center gap-2 pt-1">
            <Pill tone={paid ? "coral" : "neutral"} icon={Sparkles}>{user.plan.name} plan</Pill>
            {paid && <span className="text-xs text-fg-3">Ends {day(user.plan.expires!)}</span>}
          </span>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/me" variant="ghost" icon={UserRound}>Profile</ButtonLink>
          {!paid && <ButtonLink href="/plans" variant="coral" icon={Sparkles}>Upgrade</ButtonLink>}
        </div>
      </section>

      <Group title="Preferences">
        <Row icon={Globe} title="Explanations in" text="Language for tips and corrections"
          control={<Segmented label="Explanations in" value={user.explain_lang} onChange={changeLanguage}
            options={[{ value: "english", label: "English" }, { value: "hinglish", label: "Hinglish" }]} />} />
        <Row icon={Palette} title="Appearance" text="Day or night colours"
          control={<Segmented label="Appearance" value={theme} onChange={setTheme}
            options={[{ value: "day", label: "Day" }, { value: "night", label: "Night" }]} />} />
      </Group>

      <Group title="Plan & billing">
        <Row icon={CreditCard} title={paid ? `${user.plan.name} plan` : "Free plan"} href="/plans"
          text={paid ? `Active until ${day(user.plan.expires!)}${user.plan.upcoming ? `, then ${user.plan.upcoming}` : ""}` : "Upgrade for more interviews and speaking time"} />
        <Row icon={ReceiptText} title="Refund Policy" text="7-day refunds on paid plans" href="/refunds" />
      </Group>

      <Group title="Help & legal">
        <Row icon={LifeBuoy} title="Help & support" text="Report a problem or ask our team" href="/support" />
        <Row icon={Info} title="About us" href="/about" />
        <Row icon={ShieldCheck} title="Privacy Policy" href="/privacy" />
        <Row icon={FileText} title="Terms & Conditions" href="/terms" />
      </Group>

      <Group title="Account">
        <li>
          <button type="button" onClick={() => signOut()}
            className="flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-fg/40 focus-visible:outline-none">
            <IconTile icon={LogOut} size={40} />
            <span className="flex-1 font-medium">Sign out</span>
          </button>
        </li>
      </Group>

      <p role="alert" className="text-sm text-danger-fg empty:hidden">{message}</p>
    </Page>
  );
}

/** A titled card of rows separated by thin lines. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-fg-2">{title}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">{children}</ul>
    </section>
  );
}

/** One settings row: icon, title and short text, then either a control (switches) or a link arrow. */
function Row({ icon, title, text, href, control }: { icon: LucideIcon; title: string; text?: string; href?: string; control?: React.ReactNode }) {
  const body = (
    <>
      <IconTile icon={icon} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{title}</span>
        {text && <span className="text-sm text-fg-2">{text}</span>}
      </span>
      {href && <ChevronRight size={18} className="shrink-0 text-fg-3" aria-hidden />}
    </>
  );
  const cls = "flex items-center gap-4 px-5 py-4";
  return (
    <li>
      {href ? (
        <Link href={href} className={cn(cls, "transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-fg/40 focus-visible:outline-none")}>{body}</Link>
      ) : (
        <div className={cn(cls, "flex-wrap")}>{body}{/* On phones the switch drops under the title, lined up with the text. */}<div className="max-sm:w-full max-sm:pl-14">{control}</div></div>
      )}
    </li>
  );
}
