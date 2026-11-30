import { cacheLife } from "next/cache";
import Link from "next/link";
import { Mascot } from "@/components/Brand";

type Legal = { title: string; updated: string; intro: string; sections: { heading: string; paragraphs: string[] }[] };

// Not lib/api's API_URL: that module is client-only, and this renders on the server.
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

const LEGAL_LINKS = [
  { href: "/about", label: "About us" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refunds", label: "Refund Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

/** Cached for an hour, so a policy edit in the API shows up here within the hour. Throws on failure, so errors aren't cached. */
async function getLegal(slug: string): Promise<Legal> {
  "use cache";
  cacheLife("hours");
  const r = await fetch(`${API_URL}/v1/legal/${slug}`);
  if (!r.ok) throw new Error(`Legal page ${slug}: HTTP ${r.status}`);
  return r.json();
}

/** About, Privacy, Refund or Terms. The text lives in the API (app/legal.py), shared with the mobile app. */
export async function LegalPage({ slug }: { slug: string }) {
  const page = await getLegal(slug).catch(() => null);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      {!page ? (
        <p role="alert" className="text-fg-2">This page couldn&apos;t load right now. Please try again in a minute.</p>
      ) : (
        <article className="flex flex-col gap-8">
          <header className="flex items-end justify-between gap-6 border-b border-line pb-6">
            <div className="flex flex-col gap-3">
              <h1 className="text-[2rem] leading-tight font-bold tracking-[-0.03em] sm:text-[2.5rem]">{page.title}</h1>
              <p className="text-sm text-fg-3">Last updated {page.updated}</p>
              <p className="max-w-2xl text-base leading-relaxed text-fg-2">{page.intro}</p>
            </div>
            {slug === "about" && <Mascot pose="wave" className="hidden w-32 shrink-0 sm:block" />}
          </header>
          {page.sections.map((s) => (
            <section key={s.heading} className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold tracking-[-0.01em]">{s.heading}</h2>
              {s.paragraphs.map((p, i) => <p key={i} className="leading-relaxed text-fg-2">{p}</p>)}
            </section>
          ))}
        </article>
      )}
      <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-6 text-sm">
        {LEGAL_LINKS.filter((l) => l.href !== `/${slug}`).map((l) => <Link key={l.href} href={l.href} className="text-link hover:underline">{l.label}</Link>)}
        <Link href="/support" className="text-link hover:underline">Help & support</Link>
      </nav>
    </main>
  );
}
