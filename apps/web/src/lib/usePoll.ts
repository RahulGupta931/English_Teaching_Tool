import { useEffect, useRef } from "react";

/**
 * Run `fn` every `ms` while the tab is visible, and once right away when it becomes visible again.
 * shortcut: polling, not push (the API runs on serverless, which can't hold sockets); move to Supabase Realtime if load grows.
 */
export function usePoll(fn: () => unknown, ms: number) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") latest.current(); };
    const id = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ms]);
}
