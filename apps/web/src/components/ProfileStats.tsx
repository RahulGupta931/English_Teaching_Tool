"use client";

import Link from "next/link";
import { useState } from "react";
import { BookX, CalendarCheck, Compass, Heart, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { KINDS, kind } from "@/components/Activities";
import { IconTile, cn } from "@/components/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type Stats = {
  by_kind: { kind: string; sessions: number; xp: number; avg_score: number | null; best: number | null }[];
  mistakes_by_type: { type: string; count: number }[];
  active_days_30: number;
  sessions: number;
};

type Slice = { label: string; value: number };
const SLOT = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)", "var(--viz-4)"];
const MAX_SLICES = 4; // more than this folds into "Other", so slices stay easy to tell apart

/** Largest first; anything past the 4th becomes one grey "Other" slice. */
function slices(rows: Slice[]): (Slice & { color: string })[] {
  const top = rows.slice(0, MAX_SLICES).map((r, i) => ({ ...r, color: SLOT[i] }));
  const rest = rows.slice(MAX_SLICES).reduce((n, r) => n + r.value, 0);
  return rest ? [...top, { label: "Other", value: rest, color: "var(--viz-other)" }] : top;
}

const pct = (v: number, total: number) => Math.round((v / total) * 100);

/** Donut with a legend that doubles as the data table. Hovering a slice or a legend row shows it in the middle. */
function Donut({ title, unit, rows }: { title: string; unit: string; rows: Slice[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = slices(rows);
  const total = data.reduce((n, d) => n + d.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  const GAP = data.length > 1 ? 2.5 : 0; // a sliver of card colour between slices
  // Each slice's length and where it starts around the ring.
  const arcs = data.map((d, i) => ({ len: (d.value / total) * C, start: data.slice(0, i).reduce((n, p) => n + (p.value / total) * C, 0) }));
  const shown = hover === null ? null : data[hover];

  return (
    <figure className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img"
          aria-label={`${title}: ${data.map((d) => `${d.label} ${pct(d.value, total)}%`).join(", ")}`}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--track)" strokeWidth="12" />
          {data.map((d, i) => (
            <circle key={d.label} cx="50" cy="50" r={R} fill="none" stroke={d.color} strokeWidth={hover === i ? 15 : 12}
              strokeDasharray={`${Math.max(arcs[i].len - GAP, 0.5)} ${C}`} strokeDashoffset={-arcs[i].start}
              className="cursor-pointer transition-[stroke-width] duration-150"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <title>{`${d.label}: ${d.value} ${unit} (${pct(d.value, total)}%)`}</title>
            </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums">{shown ? `${pct(shown.value, total)}%` : total}</span>
          <span className="max-w-24 truncate text-xs text-fg-2">{shown ? shown.label : unit}</span>
        </div>
      </div>
      <figcaption className="flex w-full min-w-0 flex-col gap-1">
        <span className="mb-1 text-sm font-semibold">{title}</span>
        <ul className="flex flex-col">
          {data.map((d, i) => (
            <li key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors", hover === i && "bg-raised")}>
              <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: d.color }} />
              <span className="min-w-0 flex-1 truncate">{d.label}</span>
              <span className="tabular-nums text-fg-2">{d.value}</span>
              <span className="w-10 text-right font-semibold tabular-nums">{pct(d.value, total)}%</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

type Insight = { icon: LucideIcon; tone: "mint" | "coral" | "link" | "raised"; text: React.ReactNode; href?: string; cta?: string };

/** Plain-language findings from the numbers: consistency, favourite, strongest, weakest, mistakes, untried. */
function insights(s: Stats): Insight[] {
  const out: Insight[] = [];
  const d = s.active_days_30;
  out.push({
    icon: CalendarCheck, tone: d >= 15 ? "mint" : "raised",
    text: d >= 20 ? <>You practised on <b>{d} of the last 30 days</b>. That consistency is what builds fluency.</>
      : d >= 8 ? <>You practised on <b>{d} of the last 30 days</b>. A few minutes on most days will speed things up.</>
        : <>You practised on <b>{d} of the last 30 days</b>. Try a short daily habit: even one JAM a day helps.</>,
  });
  const top = s.by_kind[0];
  if (top && s.sessions >= 3) {
    out.push({ icon: Heart, tone: "coral", text: <><b>{kind(top.kind).label}</b> is your favourite: {pct(top.sessions, s.sessions)}% of your sessions.</> });
  }
  // The placement test is a one-off level check, not something to practise, so it's left out of strongest/weakest.
  const scored = s.by_kind.filter((k) => k.avg_score !== null && k.kind !== "placement");
  if (scored.length) {
    const best = scored.reduce((a, b) => (b.avg_score! > a.avg_score! ? b : a));
    out.push({ icon: TrendingUp, tone: "mint", text: <>Your strongest is <b>{kind(best.kind).label}</b>, averaging <b>{best.avg_score}/100</b>.</> });
    const worst = scored.reduce((a, b) => (b.avg_score! < a.avg_score! ? b : a));
    if (worst.kind !== best.kind) {
      out.push({ icon: TrendingDown, tone: "raised", href: kind(worst.kind).href, cta: "Practise",
        text: <>Most room to grow: <b>{kind(worst.kind).label}</b>, averaging <b>{worst.avg_score}/100</b> (best {worst.best}).</> });
    }
  }
  const mistakes = s.mistakes_by_type.reduce((n, m) => n + m.count, 0);
  const common = s.mistakes_by_type[0];
  if (common) {
    out.push({ icon: BookX, tone: "coral", href: "/coach", cta: "Fix them",
      text: <>{pct(common.count, mistakes)}% of your mistakes are <b>{common.type}</b>. Mistake Coach can drill these with you.</> });
  }
  const untried = Object.entries(KINDS).find(([k, v]) => v.href && !s.by_kind.some((b) => b.kind === k));
  if (untried) {
    out.push({ icon: Compass, tone: "link", href: untried[1].href, cta: "Try it",
      text: <>You haven&apos;t tried <b>{untried[1].label}</b> yet.</> });
  }
  return out;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Profile analysis: where practice goes, what kind of mistakes, and what that means. */
export function ProfileStats({ stats }: { stats: Stats }) {
  return (
    <Card aria-labelledby="stats-heading">
      <CardHeader>
        <CardTitle id="stats-heading">Your stats</CardTitle>
        <CardDescription>All-time practice, and what it says about your English.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {stats.sessions === 0 ? (
          <p className="text-sm text-fg-2">Finish a few activities and your breakdown and analysis will appear here.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Donut title="Where your practice goes" unit="sessions"
              rows={stats.by_kind.map((k) => ({ label: kind(k.kind).label, value: k.sessions }))} />
            {stats.mistakes_by_type.length > 0 && (
              <Donut title="Mistakes by type" unit="mistakes"
                rows={stats.mistakes_by_type.map((m) => ({ label: cap(m.type), value: m.count }))} />
            )}
          </div>
        )}
        <section aria-labelledby="analysis-heading" className="flex flex-col gap-2 border-t border-line pt-5">
          <h3 id="analysis-heading" className="text-sm font-semibold">Analysis</h3>
          <ul className="flex flex-col gap-2">
            {insights(stats).map((t, i) => (
              <li key={i} className="flex items-center gap-3 rounded-tile bg-raised/60 p-3 text-sm">
                <IconTile icon={t.icon} tone={t.tone} size={34} />
                <span className="min-w-0 flex-1 leading-relaxed">{t.text}</span>
                {t.href && <Link href={t.href} className="shrink-0 rounded-full px-3 py-1 text-sm font-semibold text-link transition-colors hover:bg-hover">{t.cta}</Link>}
              </li>
            ))}
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}
