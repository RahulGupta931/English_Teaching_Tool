"use client";

import { useEffect, useState } from "react";
import { Megaphone, Wrench, X } from "lucide-react";
import { API_URL } from "@/lib/api";

type Config = { maintenance: boolean; maintenance_message: string; announcement: string };
const DISMISSED = "dismissedAnnouncement";

/** Admin-controlled messages: a maintenance screen instead of the page, or an announcement bar above it. */
export function AppNotice({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<Config | null>(null);
  // Read once in the browser; the banner only appears after the config loads, so the server render never differs.
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try {
      return typeof window === "undefined" ? null : sessionStorage.getItem(DISMISSED);
    } catch {
      return null; // storage blocked: the banner just shows again
    }
  });

  useEffect(() => {
    // Not via api(): this is public and must not sign anyone out or throw on failure.
    fetch(`${API_URL}/v1/app-config`).then((r) => (r.ok ? r.json() : null)).then(setConfig, () => {});
  }, []);

  if (config?.maintenance) {
    return (
      <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-raised text-accent-fg"><Wrench aria-hidden /></span>
        <h1 className="text-2xl font-bold tracking-tight">Back soon</h1>
        <p className="text-fg-2">{config.maintenance_message}</p>
      </main>
    );
  }

  const text = config?.announcement;
  return (
    <>
      {text && text !== dismissed && (
        <div role="status" className="mx-4 mt-4 flex items-start gap-3 rounded-tile border border-line bg-surface px-4 py-3 text-sm shadow-card lg:mx-0 lg:mt-0 lg:mb-4">
          <Megaphone size={18} className="mt-0.5 shrink-0 text-accent-fg" aria-hidden />
          <p className="flex-1">{text}</p>
          <button type="button" aria-label="Dismiss announcement" className="rounded-full p-1 text-fg-3 hover:bg-raised"
            onClick={() => {
              setDismissed(text);
              try { sessionStorage.setItem(DISMISSED, text); } catch { /* storage blocked */ }
            }}>
            <X size={16} />
          </button>
        </div>
      )}
      {children}
    </>
  );
}
