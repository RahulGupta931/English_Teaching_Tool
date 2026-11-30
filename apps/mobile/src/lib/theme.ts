import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

// Rakkoon design system (DESIGN.md): ink #2B2A33, cream #FFF8EC, Spark yellow #FDB913, Blush pink #F26B7A.
// Legacy names: mint = Spark yellow, purple/peach = Fur lavender (the mascot), green/green2 = ink. Night mirrors apps/web/src/styles/theme.css.
const DAY = {
  bg: "#FFF8EC",
  surface: "#FFFFFF", // cards, lists, inputs
  ink: "#2B2A33", // headings, body text and dark buttons
  muted: "#5E5866",
  line: "#E9E1D3",
  green: "#2B2A33", // gradient start (ink hero cards)
  green2: "#3A3844", // gradient end
  mint: "#FDB913", // Spark: the one main action per screen
  mintSoft: "#FFF0C2",
  mintTile: "#FFE08A", // Spark used as a card/tile background
  halo: "#FFE08A",
  peach: "#8E7CC3", // Fur lavender accent: passes 3:1 as large text on cream and on ink cards
  peachSoft: "#ECE7F5",
  grey: "#E9E1D3",
  absent: "#D9D1C3",
  progress: "#8A5E00", // readable amber for text and icons on light surfaces (Spark fails as text)
  red: "#D92D20",
  redText: "#D92D20",
  redSoft: "#FDE4E1",
  onMint: "#2B2A33", // text on Spark or lavender: stays ink in both themes, never white
  purple: "#6B5B95", // Games group and highlights, the mascot's lavender (web: --coral)
  blue: "#5E5866", // Tests group (Fur); links are ink
  blueSoft: "#EEEAF0",
  chatSent: "#FDB913", // learner's own messages
  chatReceived: "#F4EEE3", // coach messages
  onInk: "#FFFFFF", // text on an ink-coloured (dark button) background
  inkIcon: "#FDB913", // icon on an ink-coloured button
  night: "#1A1920", // JAM screens
  nightCard: "#24232C",
  onDark: "#FFF8EC",
  onDarkMuted: "#D9D1DC",
  sticker: "#2B2A33", // solid offset shadow under filled buttons
};

const NIGHT: typeof DAY = {
  ...DAY,
  bg: "#1A1920",
  surface: "#24232C",
  ink: "#F4EEE3",
  muted: "#B4AAB8",
  line: "#3A3844",
  mintSoft: "#3A2E10",
  mintTile: "#5C4510",
  halo: "#5C4510",
  peachSoft: "#2E2A3D",
  grey: "#3A3844",
  absent: "#5E5866",
  progress: "#FDB913",
  red: "#F87171",
  redText: "#F87171",
  redSoft: "#450A0A",
  chatReceived: "#2F2D38",
  onInk: "#1A1920",
  purple: "#B9A8E0",
  blue: "#B4AAB8",
  blueSoft: "#2F2D38",
  inkIcon: "#2B2A33",
  sticker: "#000000",
};

/** The live palette. Its values change in place when the theme switches; the root layout then re-renders every screen. */
export const C = { ...DAY };

export const F = {
  regular: "Nunito_400Regular",
  medium: "Nunito_600SemiBold",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extrabold: "Nunito_800ExtraBold",
  display: "Fredoka_700Bold", // h1, big numbers
  serif: "Fredoka_600SemiBold", // h2 and the <Em> accent (name kept from the old serif face)
};

export type ThemeName = "day" | "night";
const KEY = "theme";
let current: ThemeName = "day";
let version = 0;
const listeners = new Set<() => void>();

function apply(t: ThemeName) {
  if (t === current) return;
  current = t;
  Object.assign(C, t === "night" ? NIGHT : DAY);
  version++;
  listeners.forEach((l) => l());
}

export function setTheme(t: ThemeName) {
  apply(t);
  AsyncStorage.setItem(KEY, t).catch(() => {});
}

/** Restore the saved theme before the first screen draws. */
export async function loadTheme() {
  try {
    const t = await AsyncStorage.getItem(KEY);
    if (t === "day" || t === "night") apply(t);
  } catch {}
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useTheme = () => useSyncExternalStore(subscribe, () => current, () => current);

/**
 * Wraps a module-level style or colour table so it is rebuilt from the current palette after a theme switch.
 * Use like StyleSheet.create: `const s = themed(() => StyleSheet.create({ ... }))`; `s.card` stays the same.
 */
export function themed<T extends object>(make: () => T): T {
  let cache = make();
  let at = version;
  return new Proxy({} as T, {
    get(_, key) {
      if (at !== version) {
        cache = make();
        at = version;
      }
      return cache[key as keyof T];
    },
  });
}
