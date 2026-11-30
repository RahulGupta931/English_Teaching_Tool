import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

/**
 * Run `fn` every `ms` while this screen is focused and the app is in the foreground,
 * and once right away when the app comes back to the foreground.
 * shortcut: polling, not push (the API runs on serverless, which can't hold sockets); move to Supabase Realtime if load grows.
 */
export function usePoll(fn: () => unknown, ms: number) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useFocusEffect(useCallback(() => {
    const id = setInterval(() => { if (AppState.currentState === "active") latest.current(); }, ms);
    // Only on a real return to the foreground: react-native-web reports "change" to "active" while already active.
    let prev = AppState.currentState;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && prev !== "active") latest.current();
      prev = s;
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ms]));
}
