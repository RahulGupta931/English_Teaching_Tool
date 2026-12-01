"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BriefcaseBusiness, CalendarDays, Check, Clock, LoaderCircle, Mic, ReceiptText, RefreshCcw, ShieldCheck, Sparkles, TicketPercent, Volume2, X, Zap,
  type LucideIcon,
} from "lucide-react";
import { IconTile, Page, PageHeader, Pill, cn } from "@/components/ui";
import { Mascot } from "@/components/Brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorText, postJson, useRequireLogin } from "@/lib/api";

type Plan = {
  id: number;
  name: string;
  price_inr: number;
  mrp_inr: number | null;
  sale_ends: string | null;
  days: number;
  interviews: number | null;
  daily_minutes: number;
  azure_voice: number;
  on_purchase: "activates_now" | "starts_later" | "blocked";
  starts?: string;
};
type Summary = {
  current: { id: number; name: string; expires: string | null; interviews_left: number | null };
  upcoming: { id: number; name: string; starts: string } | null;
};
type Order = {
  order_id: string;
  key_id: string;
  amount: number;
  currency: string;
  plan_name: string;
  prefill: { name: string; email: string; contact: string };
};
type CheckoutResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayCheckout = {
  open: () => void;
  on: (event: "payment.failed", cb: (r: { error: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: object) => RazorpayCheckout;
  }
}

const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

/** Razorpay's official checkout script, loaded only when someone buys. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(script);
  });
}

function Trust({ icon, title, text }: { icon: LucideIcon; title: string; text: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 rounded-tile border border-line bg-surface p-4">
      <IconTile icon={icon} size={36} />
      <span className="flex flex-col gap-0.5 text-sm">
        <strong className="font-semibold">{title}</strong>
        <span className="text-fg-2">{text}</span>
      </span>
    </li>
  );
}

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
const off = (p: Plan) => Math.round((1 - p.price_inr / p.mrp_inr!) * 100);
const length = (days: number) => (days % 30 === 0 ? `${days / 30} ${days === 30 ? "month" : "months"}` : `${days} days`);

export default function Plans() {
  useRequireLogin();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState<number | "activate" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // bump to reload after a purchase
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(""); // the applied code; prices below already include it
  const [selected, setSelected] = useState<number | null>(null); // chosen plan id

  useEffect(() => {
    api<{ plans: Plan[] } & Summary>(`/v1/plans?coupon=${encodeURIComponent(coupon)}`)
      .then((r) => {
        setPlans(r.plans);
        setSummary({ current: r.current, upcoming: r.upcoming });
      })
      .catch((e) => {
        setError(errorText(e));
        setCoupon("");
      });
  }, [version, coupon]);

  async function buy(plan: Plan) {
    setBusy(plan.id);
    setMessage("");
    setError("");
    try {
      const order = await postJson<Order>("/v1/payments/order", { plan_id: plan.id, coupon });
      await loadCheckout();
      const checkout = new window.Razorpay!({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        order_id: order.order_id,
        name: "Rakkoon",
        description: order.plan_name,
        prefill: order.prefill,
        theme: { color: "#2b2a33" }, // brand ink
        handler: async (result: CheckoutResult) => {
          try {
            const r = await postJson<{ outcome: string } & Summary>("/v1/payments/verify", result);
            setMessage(
              r.outcome === "queued" && r.upcoming
                ? `Payment received. ${r.upcoming.name} starts on ${day(r.upcoming.starts)}, after your current plan.`
                : `Payment received. You're on ${r.current.name}${r.current.expires ? ` until ${day(r.current.expires)}` : ""}.`,
            );
            setCoupon(""); // the coupon is spent; show normal prices
            setVersion((v) => v + 1);
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(null);
          }
        },
        modal: { ondismiss: () => setBusy(null) },
      });
      checkout.on("payment.failed", (r) => setError(r.error.description || "The payment didn't go through. You haven't been charged."));
      checkout.open();
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  }

  async function activateUpcoming() {
    setBusy("activate");
    setMessage("");
    setError("");
    try {
      const r = await postJson<Summary>("/v1/plans/activate-upcoming", {});
      setMessage(`${r.current.name} has started.`);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  if (!plans || !summary) {
    return (
      <Page>
        {error ? <p role="alert" className="text-sm text-danger-fg">{error}</p> : <p role="status" className="sr-only">Loading…</p>}
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-5 md:grid-cols-3"><Skeleton className="h-80 rounded-card" /><Skeleton className="h-80 rounded-card" /><Skeleton className="h-80 rounded-card" /></div>
      </Page>
    );
  }
  const { current, upcoming } = summary;
  const chosen = plans.find((p) => p.id === selected) ?? plans[0]; // the first ("Most popular") plan until one is picked

  return (
    <Page>
      <PageHeader title="Choose your plan" subtitle="One-time payment. No auto-renewal."
        actions={<Mascot pose="point" priority className="-mb-12 hidden w-28 sm:block" />} />

      {/* Where you are now */}
      <section aria-labelledby="current-heading" className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
        <IconTile icon={Sparkles} tone="mint" size={48} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-xs font-semibold text-fg-3">Your plan</span>
          <h2 id="current-heading" className="text-xl font-semibold tracking-[-0.01em]">{current.name}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pill icon={BriefcaseBusiness}>
            {current.interviews_left === null ? "Unlimited interviews" : `${current.interviews_left} ${current.interviews_left === 1 ? "interview" : "interviews"} left`}
          </Pill>
          {current.expires && <Pill icon={CalendarDays}>Until {day(current.expires)}</Pill>}
        </div>
        {upcoming && (
          <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm"><strong>Next: {upcoming.name}</strong>, starts {day(upcoming.starts)}.</p>
            {current.interviews_left === 0 ? (
              <Button onClick={activateUpcoming} disabled={busy !== null}><Zap />Start {upcoming.name} now</Button>
            ) : (
              <p className="text-xs text-fg-2">You can start it early once this plan&apos;s interviews are used up.</p>
            )}
          </div>
        )}
      </section>

      {message && <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-tile bg-[var(--good-soft)] px-4 py-3 text-sm font-medium text-[var(--good)]"><Check size={18} aria-hidden />{message}</p>}
      <p role="alert" className="text-sm text-danger-fg empty:hidden">{error}</p>

      {/* Plans, with the coupon box on the same row as the heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Pick a plan</h2>
          <p className="text-sm text-fg-2">Pay once by UPI or card.</p>
        </div>
        {coupon ? (
          <p className="flex items-center gap-2 rounded-full bg-[var(--good-soft)] py-1 pr-1 pl-3 text-sm font-medium">
            <TicketPercent size={16} aria-hidden />{coupon.toUpperCase()} applied
            <Button variant="ghost" size="sm" onClick={() => { setCoupon(""); setCode(""); setMessage(""); }} disabled={busy !== null}><X />Remove</Button>
          </p>
        ) : (
          <form className="flex w-full gap-2 sm:w-auto" onSubmit={(e) => { e.preventDefault(); setMessage(""); setError(""); setCoupon(code.trim()); }}>
            <div className="relative flex-1 sm:w-56">
              <TicketPercent size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} className="pl-9" />
            </div>
            <Button type="submit" variant="secondary" disabled={!code.trim() || busy !== null}>Apply</Button>
          </form>
        )}
      </div>

      {/* Plans are a radio group: click (or arrow keys) to choose, then one checkout bar below buys the chosen plan.
          Three columns only when the plans fill whole rows; otherwise two, so 4 plans make a 2×2 grid. */}
      <div role="radiogroup" aria-label="Plans" className={cn("stagger grid gap-5 md:grid-cols-2", plans.length % 3 === 0 && "lg:grid-cols-3")}>
        {plans.map((p, i) => {
          const featured = p.id === chosen?.id; // the selected card gets the dark style
          // A last plan left alone in the two-column layout (or a single plan) takes the full row instead of leaving a gap.
          const solo = plans.length % 3 !== 0 && plans.length % 2 === 1 && i === plans.length - 1;
          return (
            <label key={p.id}
              className={cn("relative flex cursor-pointer flex-col gap-5 overflow-hidden rounded-card p-6 shadow-card transition duration-200",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                featured ? "bg-linear-to-br from-hero to-hero-2 text-on-dark ring-2 ring-mint" : "border border-line bg-surface hover:-translate-y-0.5 hover:border-fg/20",
                solo && "md:col-span-full md:grid md:grid-cols-2 md:gap-10 md:p-8")}>
              <input type="radio" name="plan" value={p.id} checked={featured} onChange={() => setSelected(p.id)} className="sr-only"
                aria-label={`${p.name}, ₹${p.price_inr} for ${length(p.days)}`} />
              {featured && <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-mint/15 blur-3xl" />}
              {/* Tick when chosen, empty circle otherwise */}
              <span aria-hidden className={cn("absolute top-5 right-5 grid size-7 place-items-center rounded-full border-2 transition",
                featured ? "border-mint bg-mint text-on-mint" : "border-line bg-surface")}>
                {featured && <Check size={16} strokeWidth={3} />}
              </span>
              <div className="relative flex flex-col gap-3 pr-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold">{p.name}</span>
                  {i === 0 && <Badge>Most popular</Badge>}
                  {p.mrp_inr && <Badge variant="secondary">{off(p)}% off</Badge>}
                </div>
                <p className="flex items-baseline gap-2">
                  <span className="text-5xl font-bold tracking-[-0.04em]">₹{p.price_inr}</span>
                  {p.mrp_inr && <s className={cn("text-lg", featured ? "text-on-dark-2" : "text-fg-2")}><span className="sr-only">was </span>₹{p.mrp_inr}</s>}
                </p>
                <p className={cn("text-sm", featured ? "text-on-dark-2" : "text-fg-2")}>
                  for {length(p.days)} · about ₹{Math.max(1, Math.round(p.price_inr / p.days))} a day
                  {/* Yellow reads on the dark card only; on white it's too faint, so green there. */}
                  {p.mrp_inr && <span className={cn("font-semibold", featured ? "text-mint" : "text-[var(--good)]")}> · you save ₹{p.mrp_inr - p.price_inr}</span>}
                </p>
                {p.sale_ends && <p className={cn("flex items-center gap-1.5 text-xs font-semibold", featured ? "text-mint" : "text-accent-fg")}><Clock size={14} aria-hidden />Offer ends {day(p.sale_ends)}</p>}
              </div>
              <div className="relative flex flex-1 flex-col gap-5">
                <ul className="flex flex-col gap-3 text-sm">
                  {[
                    { icon: BriefcaseBusiness, text: `${p.interviews === null ? "Unlimited" : p.interviews} resume interviews` },
                    { icon: Mic, text: `${p.daily_minutes} minutes of speaking a day` },
                    { icon: Volume2, text: p.azure_voice ? "Natural AI voice" : "Device voice" },
                  ].map((f) => (
                    <li key={f.text} className="flex items-center gap-3">
                      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", featured ? "bg-white/10 text-mint" : "bg-raised text-accent-fg")}>
                        <f.icon size={15} aria-hidden />
                      </span>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            </label>
          );
        })}
        {plans.length === 0 && <p className="text-sm text-fg-2">No plans are available right now.</p>}
      </div>

      {/* One checkout for the chosen plan; sticks to the bottom of the screen while you compare plans */}
      {chosen && (
        <div className="sticky bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+12px)] z-20 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card border border-line bg-surface/95 p-4 shadow-pop backdrop-blur-xl sm:p-5 lg:bottom-6">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs font-semibold text-fg-3">Selected plan</span>
            <span className="truncate text-base font-semibold">
              {chosen.name} · ₹{chosen.price_inr} <span className="font-normal text-fg-2">for {length(chosen.days)}</span>
            </span>
            <span className="text-xs text-fg-2" aria-live="polite">
              {chosen.on_purchase === "blocked" ? `Available once ${upcoming?.name} has started.`
                : chosen.on_purchase === "activates_now" ? "Starts today." : `Starts ${day(chosen.starts!)}, when your current plan ends.`}
            </span>
          </div>
          <Button size="lg" onClick={() => buy(chosen)} disabled={busy !== null || chosen.on_purchase === "blocked"} className="max-sm:w-full">
            {busy === chosen.id ? <><LoaderCircle className="animate-spin" />Opening payment…</> : <>Buy for ₹{chosen.price_inr}{chosen.mrp_inr && <s className="font-normal opacity-60">₹{chosen.mrp_inr}</s>}</>}
          </Button>
        </div>
      )}

      {/* Why it's safe to pay */}
      <ul className="grid gap-3 sm:grid-cols-3">
        <Trust icon={ShieldCheck} title="Secure payment" text="Handled by Razorpay. We never see your card or UPI details." />
        <Trust icon={RefreshCcw} title="No auto-renewal" text="One-time payment. You're never charged again without choosing to buy." />
        <Trust icon={ReceiptText} title="7-day refunds" text={<>If it isn&apos;t for you. <Link href="/refunds" className="font-semibold text-link hover:underline">Refund Policy</Link></>} />
      </ul>
    </Page>
  );
}
