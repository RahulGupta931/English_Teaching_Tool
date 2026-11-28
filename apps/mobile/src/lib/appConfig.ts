import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import { API_URL } from "./api";

export type AppConfig = {
  maintenance: boolean;
  maintenance_message: string;
  announcement: string;
  min_version: string;
  latest_version: string;
  update_url: string;
};

/** This build's version ("version" in app.json). */
export const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

/** True when `version` is below `target` ("1.2" < "1.10.0"); an empty target never asks for an update. */
export function isOlder(version: string, target: string) {
  if (!target) return false;
  const a = version.split(".").map(Number);
  const b = target.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  }
  return false;
}

/** Admin-controlled maintenance switch and announcement (public, no sign-in). Null until loaded or if unreachable. */
export function useAppConfig(): [AppConfig | null, () => void] {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const load = useCallback(() => {
    fetch(`${API_URL}/v1/app-config`).then((r) => (r.ok ? r.json() : null)).then(setConfig, () => {});
  }, []);
  useEffect(load, [load]);
  return [config, load];
}
