import { router, useFocusEffect } from "expo-router";
import { BookX, Briefcase, Calendar, FileText, Flame, History, Info, LifeBuoy, Mic, ReceiptText, Settings, ShieldCheck, Sparkles, Trash2, Zap, type LucideIcon } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Image, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { kindIcon } from "@/components/Activities";
import { Body, Button, Card, Chip, ErrorText, GreenCard, IconTile, List, Muted, Row, Screen, Title } from "@/components/ui";
import { ago, KINDS } from "@/lib/activity";
import { api, errorText, postJson } from "@/lib/api";
import type { Prefs } from "@/lib/notifyPlan";
import { getPrefs, REMINDERS_SUPPORTED, setAlert, setReminder, type ReminderTime } from "@/lib/reminders";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { C, F, themed } from "@/lib/theme";

type Plan = {
  id: number; name: string; price_inr: number; days: number; interviews: number | null; daily_minutes: number; azure_voice: number;
  on_purchase: "activates_now" | "starts_later" | "blocked"; starts?: string;
};
type Summary = {
  current: { id: number; name: string; expires: string | null; interviews_left: number | null };
  upcoming: { id: number; name: string; starts: string } | null;
};

const day = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const REMINDER_TIMES: ReminderTime[] = [{ hour: 8, minute: 0 }, { hour: 13, minute: 0 }, { hour: 19, minute: 0 }, { hour: 21, minute: 0 }];
const timeLabel = ({ hour, minute }: ReminderTime) =>
  `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "AM" : "PM"}`;
const LEVEL: Record<string, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export default function MeScreen() {
  const { me, refresh } = useSession();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [plans, setPlans] = useState<({ plans: Plan[] } & Summary) | null>(null);
  const [busy, setBusy] = useState<"activate" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadPlans = useCallback(() => {
    api<{ plans: Plan[] } & Summary>("/v1/plans").then(setPlans).catch((e) => setError(errorText(e)));
  }, []);
  useFocusEffect(useCallback(() => {
    refresh();
    loadPlans();
    getPrefs().then(setPrefs);
  }, [refresh, loadPlans]));
  if (!me) return null;
  const { user } = me;
  const learner = me;
  const reminder = prefs?.reminder ?? null;

  // Change a notification setting; the notifications are re-planned right away.
  async function changeNotifications(change: () => Promise<boolean>) {
    setError("");
    try {
      if (await change()) setPrefs(await getPrefs());
      else setError("Notifications are off for Rakkoon. Turn them on in your phone's Settings, then try again.");
    } catch (e) {
      setError(errorText(e));
    }
  }
  const chooseReminder = (time: ReminderTime | null) => changeNotifications(() => setReminder(time, learner));
  const toggleAlert = (kind: "streak" | "plan", on: boolean) => changeNotifications(() => setAlert(kind, on, learner));

  async function activateUpcoming() {
    setBusy("activate");
    setError("");
    try {
      const r = await postJson<Summary>("/v1/plans/activate-upcoming", {});
      setMessage(`${r.current.name} has started.`);
      refresh();
      loadPlans();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount() {
    try {
      await api("/v1/me", { method: "DELETE" });
      await supabase?.auth.signOut();
    } catch (e) {
      setError(errorText(e));
    }
  }
  function confirmDelete() {
    const text = "Your progress, XP and mistakes are deleted for good. This can't be undone.";
    // Alert buttons do nothing on react-native-web, so the web build asks with the browser's confirm.
    if (Platform.OS === "web") {
      if (window.confirm(`Delete your account? ${text}`)) void deleteAccount();
      return;
    }
    Alert.alert("Delete your account?", text, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void deleteAccount() },
    ]);
  }

  const mistakeCount = new Set(me.mistakes.map((m) => m.original.toLowerCase())).size;
  const best = Object.entries(me.best).sort((a, b) => b[1] - a[1]);

  return (
    <Screen scroll style={{ paddingBottom: 120, gap: 18 }} onRefresh={async () => { loadPlans(); await refresh(); }}>
      {/* Profile header, as on web */}
      <Card style={{ gap: 14, marginTop: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {user.avatar_url
            ? <Image source={{ uri: user.avatar_url }} style={s.avatar} accessibilityLabel={user.name} />
            : <View style={s.avatar}><Text style={s.avatarText}>{user.name[0]?.toUpperCase()}</Text></View>}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.name} numberOfLines={1}>{user.name}</Text>
            {!!(user.email || user.phone) && <Muted style={{ fontSize: 13 }} numberOfLines={1}>{user.email || user.phone}</Muted>}
          </View>
        </View>
        {/* Tags get their own full-width row, so they sit side by side instead of squeezing under the name. */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {user.level && <Chip icon={Zap} text={LEVEL[user.level] ?? user.level} tone="mint" />}
          <Chip icon={Briefcase} text={`${user.plan.name} plan`} tone="grey" />
        </View>
      </Card>

      <View style={s.statGrid}>
        <StatTile icon={Zap} bg={C.mint} fg={C.onMint} label="Total XP" value={user.xp.toLocaleString("en-IN")} />
        <StatTile icon={Flame} bg={C.peachSoft} fg={C.purple} label="Day streak" value={`${user.streak} ${user.streak === 1 ? "day" : "days"}`} />
        <StatTile icon={History} bg={C.blueSoft} fg={C.blue} label="Sessions" value={me.activities.length} />
        <StatTile icon={BookX} bg={C.redSoft} fg={C.redText} label="Mistakes to review" value={mistakeCount}
          onPress={mistakeCount ? () => router.push("/mistakes") : undefined} />
      </View>

      {message ? <Body style={{ color: C.progress }}>{message}</Body> : null}
      <ErrorText>{error}</ErrorText>

      <Card style={{ gap: 12 }}>
        <Text style={s.cardTitle}>Your best scores</Text>
        {best.length === 0 ? <Muted>Complete an activity to see your best scores here.</Muted> : best.map(([k, v]) => (
          <View key={k} style={s.rowItem}>
            <IconTile icon={kindIcon(k)} bg={C.bg} color={C.ink} size={34} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={s.between}>
                <Text style={s.rowLabel}>{KINDS[k] ?? k}</Text>
                <Text style={s.rowLabel}>{Math.round(v)}<Text style={{ fontFamily: F.regular, color: C.muted }}> / 100</Text></Text>
              </View>
              <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, v)}%` }]} /></View>
            </View>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={s.cardTitle}>Recent activity</Text>
        {me.activities.length === 0 ? <Muted>Your practice history will appear here.</Muted> : me.activities.slice(0, 6).map((a, i) => (
          <View key={i} style={s.rowItem}>
            <IconTile icon={kindIcon(a.kind)} bg={C.bg} color={C.ink} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={s.rowLabel}>{KINDS[a.kind] ?? a.kind}{a.score !== null ? <Text style={{ color: C.muted }}> · {Math.round(a.score)}</Text> : null}</Text>
              <Muted style={{ fontSize: 12 }}>{ago(a.created_at)}</Muted>
            </View>
            <Chip text={`+${a.xp} XP`} tone="peach" />
          </View>
        ))}
      </Card>

      {/* Your plan: three facts, like the web plan card */}
      <GreenCard style={{ gap: 14 }}>
        <View style={s.between}>
          <Text style={[s.cardTitle, { color: C.onDark }]}>Your plan</Text>
          <Chip text={user.plan.name} tone="glass" />
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <PlanFact icon={Briefcase} label="Interviews left" value={user.plan.interviews_left === null ? "∞" : user.plan.interviews_left} />
          <PlanFact icon={Mic} label="Min / day" value={Math.round(me.speaking_limit_seconds / 60)} />
          <PlanFact icon={Calendar} label="Ends" value={user.plan.expires ? new Date(user.plan.expires + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Never"} />
        </View>
        {plans?.upcoming && (
          <View style={{ gap: 8 }}>
            <Text style={s.onDarkSmall}>{plans.upcoming.name} is lined up next, from {day(plans.upcoming.starts)}.</Text>
            {plans.current.interviews_left === 0 && <Button title="Start it now" small tone="mint" busy={busy === "activate"} onPress={activateUpcoming} style={{ alignSelf: "flex-start" }} />}
          </View>
        )}
        <Button title="See plans" icon={Sparkles} small tone="mint" onPress={() => router.push("/plans")} style={{ alignSelf: "flex-start" }} />
      </GreenCard>

      {REMINDERS_SUPPORTED && (
        <Card style={{ gap: 10 }}>
          <View style={{ gap: 10 }}>
            <View>
              <Title style={{ fontSize: 15 }}>Daily reminder</Title>
              <Muted style={{ fontSize: 12 }}>{reminder ? `Every day at ${timeLabel(reminder)}` : "A nudge to keep your streak going"}</Muted>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[null, ...REMINDER_TIMES].map((t) => {
                const on = t === null ? !reminder : reminder?.hour === t.hour && reminder.minute === t.minute;
                return <Chip key={t ? timeLabel(t) : "off"} text={t ? timeLabel(t) : "Off"} tone={on ? "mint" : "grey"} onPress={() => chooseReminder(t)} />;
              })}
            </View>
          </View>
          {prefs && (
            <>
              <AlertSwitch title="Streak alerts" on={prefs.streak} onChange={(v) => toggleAlert("streak", v)}
                text={reminder ? "Your daily reminder already warns you when your streak is at risk." : "An 8 pm nudge when your streak is about to end."} />
              <AlertSwitch title="Plan alerts" on={prefs.plan} onChange={(v) => toggleAlert("plan", v)}
                text="3 days before your plan ends, and when it ends." />
            </>
          )}
        </Card>
      )}

      <List>
        <Row first icon={LifeBuoy} iconBg={C.mintSoft} title="Help & support" subtitle="Report a problem or ask our team" onPress={() => router.push("/support")} />
        <Row icon={Info} iconBg={C.mintSoft} title="About us" onPress={() => router.push({ pathname: "/legal", params: { page: "about" } })} />
        <Row icon={ShieldCheck} iconBg={C.mintSoft} title="Privacy Policy" onPress={() => router.push({ pathname: "/legal", params: { page: "privacy" } })} />
        <Row icon={ReceiptText} iconBg={C.mintSoft} title="Refund Policy" onPress={() => router.push({ pathname: "/legal", params: { page: "refunds" } })} />
        <Row icon={FileText} iconBg={C.mintSoft} title="Terms & Conditions" onPress={() => router.push({ pathname: "/legal", params: { page: "terms" } })} />
        <Row icon={Settings} iconBg={C.mintSoft} title="Settings" subtitle="Plans, language, appearance, sign out" onPress={() => router.push("/settings")} />
      </List>

      <Card style={{ gap: 12 }}>
        <Text style={s.cardTitle}>Account</Text>
        <Muted style={{ fontSize: 13 }}>Deleting your account removes your XP, scores and saved mistakes for good.</Muted>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={confirmDelete} style={s.danger}>
            <Trash2 size={16} color={C.redText} />
            <Text style={s.dangerText}>Delete account</Text>
          </Pressable>
        </View>
      </Card>
    </Screen>
  );
}

/** One notification on/off row in the reminder card. */
function AlertSwitch({ title, text, on, onChange }: { title: string; text: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Title style={{ fontSize: 15 }}>{title}</Title>
        <Muted style={{ fontSize: 12 }}>{text}</Muted>
      </View>
      <Switch value={on} onValueChange={onChange} accessibilityLabel={title}
        trackColor={{ true: C.mint, false: C.grey }} thumbColor={C.surface} ios_backgroundColor={C.grey} />
    </View>
  );
}

function StatTile({ icon: I, bg, fg, label, value, onPress }: { icon: LucideIcon; bg: string; fg: string; label: string; value: string | number; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} accessibilityLabel={`${label}: ${value}`} disabled={!onPress} onPress={onPress} style={s.stat}>
      <View style={[s.statIcon, { backgroundColor: bg }]}><I size={16} color={fg} /></View>
      <Muted style={{ fontSize: 12 }} numberOfLines={1}>{label}</Muted>
      <Text style={s.statValue} numberOfLines={1}>{value}</Text>
    </Pressable>
  );
}

function PlanFact({ icon: I, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return (
    <View style={s.fact}>
      <I size={15} color={C.mint} />
      <Text style={s.factValue} numberOfLines={1}>{value}</Text>
      <Text style={s.onDarkSmall} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontFamily: F.bold, fontSize: 17, color: C.ink },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: { width: "48%", flexGrow: 1, backgroundColor: C.surface, borderRadius: 18, padding: 12, gap: 4 },
  statIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  statValue: { fontFamily: F.extrabold, fontSize: 20, color: C.ink },
  rowItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowLabel: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  track: { height: 7, borderRadius: 4, backgroundColor: C.grey, overflow: "hidden" },
  fill: { height: 7, borderRadius: 4, backgroundColor: C.mint },
  fact: { flex: 1, alignItems: "center", gap: 3, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 14, paddingVertical: 10 },
  factValue: { fontFamily: F.bold, fontSize: 16, color: C.onDark },
  onDarkSmall: { fontFamily: F.medium, fontSize: 11, color: C.onDarkMuted },
  danger: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, minHeight: 40, borderRadius: 999, backgroundColor: C.redSoft },
  dangerText: { fontFamily: F.bold, fontSize: 14, color: C.redText },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: F.bold, fontSize: 22, color: C.mint },
  name: { fontFamily: F.extrabold, fontSize: 21, lineHeight: 26, letterSpacing: -0.6, color: C.ink },
}));
