import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Check, ChevronLeft, ChevronRight, Lightbulb, Volume2, X, Zap, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import type { Mistake } from "@/lib/api";
import { playAudio } from "@/lib/audio";
import { C, F, themed } from "@/lib/theme";

type Kids = { children?: ReactNode };

/** Page background + safe area. `scroll` for long pages; `footer` stays pinned at the bottom; `onRefresh` adds pull-to-refresh. */
export function Screen({ children, scroll, footer, dark, style, onRefresh }: Kids & {
  scroll?: boolean; footer?: ReactNode; dark?: boolean; style?: StyleProp<ViewStyle>; onRefresh?: () => Promise<unknown>;
}) {
  const bg = dark ? C.night : C.bg;
  const [refreshing, setRefreshing] = useState(false);
  const pull = onRefresh && (
    <RefreshControl refreshing={refreshing} tintColor={C.progress} colors={[C.progress]}
      onRefresh={() => { setRefreshing(true); onRefresh().finally(() => setRefreshing(false)); }} />
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={["top", "bottom"]}>
      {scroll ? (
        <ScrollView contentContainerStyle={[s.page, style]} keyboardShouldPersistTaps="handled" refreshControl={pull || undefined}>{children}</ScrollView>
      ) : (
        <View style={[s.page, { flex: 1 }, style]}>{children}</View>
      )}
      {footer && <View style={s.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

type TxtProps = Kids & { style?: StyleProp<TextStyle>; numberOfLines?: number };
export const H1 = ({ children, style }: TxtProps) => <Text style={[s.h1, style]}>{children}</Text>;
export const H2 = ({ children, style }: TxtProps) => <Text style={[s.h2, style]}>{children}</Text>;
export const Title = ({ children, style, numberOfLines }: TxtProps) => <Text numberOfLines={numberOfLines} style={[s.title, style]}>{children}</Text>;
export const Body = ({ children, style }: TxtProps) => <Text style={[s.body, style]}>{children}</Text>;
export const Muted = ({ children, style, numberOfLines }: TxtProps) => <Text numberOfLines={numberOfLines} style={[s.muted, style]}>{children}</Text>;
export const Label = ({ children, style }: TxtProps) => <Text style={[s.label, style]}>{children}</Text>;
/** The italic serif accent word in headlines ("with *confidence*"). */
export const Em = ({ children, style }: TxtProps) => <Text style={[s.em, style]}>{children}</Text>;
export const ErrorText = ({ children }: Kids) => (children ? <Text style={s.error}>{children}</Text> : null);

type ButtonTone = "mint" | "dark" | "outline" | "peach" | "white" | "grey";
const BTN: Record<ButtonTone, { bg: string; fg: string; border?: string }> = themed(() => ({
  mint: { bg: C.mint, fg: C.onMint },
  dark: { bg: C.ink, fg: C.onInk },
  outline: { bg: C.surface, fg: C.ink, border: C.ink },
  peach: { bg: C.peach, fg: C.onMint },
  white: { bg: C.surface, fg: C.ink },
  grey: { bg: C.grey, fg: C.ink },
}));

const STICKER = new Set<ButtonTone>(["mint", "dark", "peach"]);

export function Button({ title, onPress, tone = "mint", icon: I, busy, disabled, style, small }: {
  title: string; onPress?: () => void; tone?: ButtonTone; icon?: LucideIcon; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const t = BTN[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title} // react-native-web doesn't name the button from its text
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        small && { minHeight: 40, paddingHorizontal: 18 },
        { backgroundColor: t.bg, borderColor: t.border ?? t.bg, opacity: disabled ? 0.45 : 1 },
        // Sticker press (DESIGN.md §4): filled buttons sit on a solid 4px shadow and sink into it when pressed.
        STICKER.has(tone) && !disabled ? (pressed ? { transform: [{ translateY: 4 }] } : { boxShadow: `0 4px 0 0 ${C.sticker}` })
          : pressed && { opacity: 0.85 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={t.fg} /> : (
        <>
          {I && <I size={18} color={tone === "dark" ? C.inkIcon : t.fg} strokeWidth={2.2} />}
          <Text style={[s.btnText, { color: t.fg }, small && { fontSize: 14 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** White circle with an icon: close, back, settings. */
export function RoundButton({ icon: I, onPress, label, dark }: { icon: LucideIcon; onPress: () => void; label: string; dark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={[s.round, dark && { backgroundColor: "rgba(255,255,255,0.1)" }]}>
      <I size={20} color={dark ? C.onDark : C.ink} strokeWidth={2.2} />
    </Pressable>
  );
}

const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
export const BackButton = () => <RoundButton icon={ChevronLeft} onPress={back} label="Back" />;
export const CloseButton = ({ dark, onPress }: { dark?: boolean; onPress?: () => void }) =>
  <RoundButton icon={X} onPress={onPress ?? back} label="Close" dark={dark} />;

/** Back button, title + subtitle, optional pill on the right (page 9, 14, 16 headers). */
export function Header({ title, subtitle, right, close }: { title?: string; subtitle?: string; right?: ReactNode; close?: boolean }) {
  return (
    <View style={s.header}>
      {close ? <CloseButton /> : <BackButton />}
      <View style={{ flex: 1 }}>
        {!!title && <Title numberOfLines={1}>{title}</Title>}
        {!!subtitle && <Muted numberOfLines={1} style={{ fontSize: 14 }}>{subtitle}</Muted>}
      </View>
      {right}
    </View>
  );
}

/** Tab page title in a card (matches the web PageHeader): yellow icon tile or a custom `leading` (e.g. a photo),
 * a small pill, the title and subtitle, a button on the right, and optional `art` (a mascot) peeking from the bottom edge. */
export function PageTitle({ icon: I, leading, eyebrow, title, subtitle, right, art }: {
  icon?: LucideIcon; leading?: ReactNode; eyebrow?: string; title: string; subtitle?: string; right?: ReactNode; art?: ReactNode;
}) {
  return (
    <View style={s.pageTitle}>
      <View pointerEvents="none" style={s.pageBlob2} />
      {art}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {leading ?? (I && <View style={s.pageIcon}><I size={24} color={C.onMint} strokeWidth={2.2} /></View>)}
        <View style={{ flex: 1, gap: 3, paddingRight: art ? 70 : 0 }}>
          {!!eyebrow && <View style={s.pagePill}><View style={s.pageDot} /><Text style={s.pagePillText}>{eyebrow}</Text></View>}
          <Text style={s.pageH1} numberOfLines={1}>{title}</Text>
          {!!subtitle && <Muted numberOfLines={2} style={{ fontSize: 13 }}>{subtitle}</Muted>}
        </View>
        {right}
      </View>
    </View>
  );
}

type ChipTone = "mint" | "peach" | "grey" | "white" | "dark" | "mintSoft" | "glass";
const CHIP: Record<ChipTone, { bg: string; fg: string }> = themed(() => ({
  mint: { bg: C.mint, fg: C.onMint },
  peach: { bg: C.peachSoft, fg: C.ink },
  grey: { bg: C.grey, fg: C.ink },
  white: { bg: C.surface, fg: C.ink },
  dark: { bg: C.ink, fg: C.onInk },
  mintSoft: { bg: C.mintSoft, fg: C.ink },
  glass: { bg: "rgba(255,255,255,0.12)", fg: C.onDark }, // on the green cards
}));
export function Chip({ text, tone = "white", icon: I, onPress, style }: { text: string; tone?: ChipTone; icon?: LucideIcon; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const t = CHIP[tone];
  const body = (
    <View style={[s.chip, { backgroundColor: t.bg }, style]}>
      {I && <I size={14} color={t.fg} strokeWidth={2.2} />}
      <Text selectable={false} style={[s.chipText, { color: t.fg }]}>{text}</Text>
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={onPress}>{body}</Pressable> : body;
}

export const Card = ({ children, style }: Kids & { style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;

/** The dark green gradient card. */
export const GreenCard = ({ children, style }: Kids & { style?: StyleProp<ViewStyle> }) => (
  <LinearGradient colors={[C.green, C.green2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.card, style]}>{children}</LinearGradient>
);

/** Rounded square holding an icon (list rows, feature cards). */
export function IconTile({ icon: I, bg = C.peachSoft, color = C.ink, size = 40 }: { icon: LucideIcon; bg?: string; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <I size={size * 0.48} color={color} strokeWidth={2} />
    </View>
  );
}

/** Start screen for a game or test: green card (icon, title, best score) and numbered "How it works" steps. */
export function IntroCard({ icon, title, text, steps, best }: { icon: LucideIcon; title: string; text: string; steps: string[]; best?: number }) {
  return (
    <>
      <GreenCard style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <IconTile icon={icon} bg={C.mint} color={C.onMint} size={44} />
          {best !== undefined && <Chip text={`Your best: ${best}`} tone="glass" />}
        </View>
        <Text style={s.introTitle}>{title}</Text>
        <Muted style={{ color: C.onDarkMuted }}>{text}</Muted>
      </GreenCard>
      <Card style={{ gap: 14 }}>
        <Title>How it works</Title>
        {steps.map((t, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View style={s.stepNum}><Text style={s.stepNumText}>{i + 1}</Text></View>
            <Body style={{ flex: 1 }}>{t}</Body>
          </View>
        ))}
      </Card>
    </>
  );
}

/** White grouped list with dividers (Keep practising, MCQ/Placement rows, settings). */
export const List = ({ children }: Kids) => <View style={s.list}>{children}</View>;
export function Row({ icon, iconBg, title, subtitle, onPress, right, first }: {
  icon?: LucideIcon; iconBg?: string; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; first?: boolean;
}) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => [s.row, !first && s.rowLine, pressed && { opacity: 0.7 }]}>
      {icon && <IconTile icon={icon} bg={iconBg} />}
      <View style={{ flex: 1 }}>
        <Title style={{ fontSize: 16 }}>{title}</Title>
        {!!subtitle && <Muted numberOfLines={2}>{subtitle}</Muted>}
      </View>
      {right ?? (onPress && <ChevronRight size={20} color={C.muted} />)}
    </Pressable>
  );
}

/** Circular progress ring with content in the middle (scores, timers). */
export function Ring({ value, size = 180, stroke = 16, color = C.mint, track = "rgba(255,255,255,0.15)", children }: Kids & {
  value: number; size?: number; stroke?: number; color?: string; track?: string;
}) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - v)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

/** Number + caption tile (Total XP, Words per minute...). */
export function Stat({ value, label, bg = C.surface, align = "center", style, valueStyle }: { value: string | number; label: string; bg?: string; align?: "center" | "left"; style?: StyleProp<ViewStyle>; valueStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={[s.stat, { backgroundColor: bg, alignItems: align === "center" ? "center" : "flex-start" }, style]}>
      <Text style={[s.statValue, valueStyle]} numberOfLines={1}>{value}</Text>
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
    </View>
  );
}

export const XpChip = ({ xp, tone = "peach" }: { xp: number; tone?: "peach" | "mint" }) => (
  <View style={[s.chip, { backgroundColor: tone === "peach" ? C.peach : C.mint, alignSelf: "flex-start" }]}>
    <Zap size={16} color={C.onMint} strokeWidth={2.4} />
    <Text style={[s.chipText, { color: C.onMint, fontSize: 14 }]}>+{xp} XP</Text>
  </View>
);

const TYPE_LABEL: Record<string, string> = { grammar: "Grammar", vocabulary: "Vocabulary", phrasing: "Phrasing" };
const SOURCE_LABEL: Record<string, string> = { roleplay: "Role-play", coach: "Coach", jam: "JAM", quiz: "Quiz", placement: "Placement" };
/** One type colour, read at render time (the palette changes with the theme). */
const typeTone = (t: string) => (t === "grammar" ? { bg: C.blueSoft, fg: C.blue } : t === "vocabulary" ? { bg: C.peachSoft, fg: C.purple } : { bg: C.mintTile, fg: C.onMint });

/** A saved mistake: what you said, the better version (tap to hear it), and why. */
export function MistakeCard({ m, hideType }: { m: Pick<Mistake, "type" | "original" | "correction"> & { explanation?: string; source?: string }; hideType?: boolean }) {
  // Quiz mistakes are saved as "question → your answer": show the question on its own line.
  const [question, said] = m.original.includes(" → ") ? m.original.split(" → ", 2) : [null, m.original];
  const tone = typeTone(m.type);
  return (
    <Card style={{ gap: 12, padding: 16, borderWidth: 1, borderColor: C.line }}>
      {(!hideType || m.source) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {!hideType && <Text style={[s.tag, { backgroundColor: tone.bg, color: tone.fg }]}>{TYPE_LABEL[m.type] ?? m.type}</Text>}
          {!!m.source && <Text style={s.from}>From {SOURCE_LABEL[m.source] ?? m.source}</Text>}
        </View>
      )}
      {!!question && <Text style={s.question}>{question}</Text>}
      <View style={s.lines}>
        <View style={s.line}>
          <View style={[s.mark, { backgroundColor: C.redSoft }]}><X size={12} color={C.redText} strokeWidth={3} /></View>
          <Text style={s.strike}>{said}</Text>
        </View>
        <View style={s.line}>
          <View style={[s.mark, { backgroundColor: C.mintTile }]}><Check size={12} color={C.onMint} strokeWidth={3} /></View>
          <Text style={[s.fixed, { flex: 1 }]}>{m.correction}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Hear "${m.correction}"`} hitSlop={10} onPress={() => playAudio(null, m.correction)} style={s.hear}>
            <Volume2 size={16} color={C.progress} />
          </Pressable>
        </View>
      </View>
      {!!m.explanation && (
        <View style={s.why}>
          <Lightbulb size={15} color={C.purple} style={{ marginTop: 2 }} />
          <Text style={s.whyText}>{m.explanation}</Text>
        </View>
      )}
    </Card>
  );
}

/** Full-screen spinner or error with retry. */
export function Loading({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <Screen style={{ alignItems: "center", justifyContent: "center", gap: 16 }}>
      {error ? (
        <>
          <Body style={{ textAlign: "center" }}>{error}</Body>
          {onRetry && <Button title="Try again" onPress={onRetry} tone="dark" small />}
          <Button title="Go back" onPress={back} tone="white" small />
        </>
      ) : <ActivityIndicator size="large" color={C.green} />}
    </Screen>
  );
}

export const s = themed(() => StyleSheet.create({
  page: { padding: 16, gap: 14 },
  footer: { paddingHorizontal: 16, paddingBottom: 10, paddingTop: 8, flexDirection: "row", gap: 12 },
  h1: { fontFamily: F.display, fontSize: 28, lineHeight: 34, color: C.ink },
  h2: { fontFamily: F.serif, fontSize: 22, lineHeight: 28, color: C.ink },
  title: { fontFamily: F.bold, fontSize: 17, color: C.ink },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 21, color: C.ink },
  muted: { fontFamily: F.regular, fontSize: 14, lineHeight: 19, color: C.muted },
  label: { fontFamily: F.bold, fontSize: 13, color: C.muted },
  em: { fontFamily: F.serif, fontWeight: "normal", letterSpacing: 0 },
  error: { fontFamily: F.medium, fontSize: 14, color: C.redText, textAlign: "center" },
  btn: { minHeight: 50, borderRadius: 999, paddingHorizontal: 22, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  btnText: { fontFamily: F.bold, fontSize: 16 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  chip: { flexDirection: "row", gap: 5, alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  chipText: { fontFamily: F.bold, fontSize: 13 },
  introTitle: { fontFamily: F.display, fontSize: 24, color: C.onDark },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontFamily: F.bold, color: C.onInk, fontSize: 13 },
  card: { backgroundColor: C.surface, borderRadius: 20, padding: 18 },
  pageTitle: { backgroundColor: C.surface, borderRadius: 24, padding: 16, marginTop: 8, overflow: "hidden", borderWidth: 1, borderColor: C.line },
  pageBlob2: { position: "absolute", bottom: -70, right: 90, width: 110, height: 110, borderRadius: 55, backgroundColor: C.peachSoft, opacity: 0.7 },
  pageIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" },
  pagePill: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: C.mintSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  pageDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.mint },
  pagePillText: { fontFamily: F.bold, fontSize: 11, color: C.ink },
  pageH1: { fontFamily: F.display, fontSize: 26, lineHeight: 31, color: C.ink },
  list: { backgroundColor: C.surface, borderRadius: 20, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  stat: { flex: 1, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  statValue: { fontFamily: F.display, fontSize: 24, color: C.ink },
  strike: { flex: 1, fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: C.muted, textDecorationLine: "line-through" },
  tag: { fontFamily: F.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  from: { fontFamily: F.medium, fontSize: 12, color: C.muted },
  question: { fontFamily: F.medium, fontSize: 14, lineHeight: 20, color: C.ink },
  lines: { gap: 10 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  mark: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 1 },
  hear: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", marginTop: -6 },
  why: { flexDirection: "row", gap: 8, backgroundColor: C.bg, borderRadius: 12, padding: 12 },
  whyText: { flex: 1, fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: C.muted },
  fixed: { fontFamily: F.bold, fontSize: 16, lineHeight: 22, color: C.green2 },
  input: { backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.regular, fontSize: 16, color: C.ink },
}));
