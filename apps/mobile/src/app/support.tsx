import { useFocusEffect } from "expo-router";
import { Bug, CheckCircle2, CircleHelp, Clock, CreditCard, Lightbulb, Send, UserRound, type LucideIcon } from "lucide-react-native";
import { BrandMark, Mascot } from "@/components/Brand";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Card, Chip, ErrorText, Header, IconTile, Muted, Screen, s as ui } from "@/components/ui";
import { ago } from "@/lib/activity";
import { api, errorText, postJson } from "@/lib/api";
import { usePoll } from "@/lib/usePoll";
import { useSession } from "@/lib/session";
import { C, F, themed } from "@/lib/theme";

type Status = "open" | "answered" | "closed";
type Summary = { id: number; category: string; subject: string; status: Status; created_at: string; updated_at: string; last_message: string | null };
type Ticket = Summary & { messages: { id: number; author: "user" | "admin"; body: string; created_at: string }[] };

// Same topics and wording as the web Support page.
const CATEGORIES: { value: string; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "bug", label: "Something isn't working", hint: "Recording, scores, screens or errors", icon: Bug },
  { value: "payment", label: "Payments & plans", hint: "Charges, refunds or plan not active", icon: CreditCard },
  { value: "account", label: "Account & sign-in", hint: "Login, profile or deleting data", icon: UserRound },
  { value: "feedback", label: "Idea or feedback", hint: "Tell us what would help you", icon: Lightbulb },
  { value: "other", label: "Something else", hint: "Any other question", icon: CircleHelp },
];
const category = (c: string) => CATEGORIES.find((x) => x.value === c) ?? CATEGORIES[CATEGORIES.length - 1];
const STATUS: Record<Status, { text: string; tone: "peach" | "mint" | "grey" }> = {
  open: { text: "Waiting for support", tone: "peach" },
  answered: { text: "Support replied", tone: "mint" },
  closed: { text: "Closed", tone: "grey" },
};

/** Help & support: raise a request and follow the conversation with the team. */
export default function Support() {
  const [tickets, setTickets] = useState<Summary[] | null>(null);
  const [view, setView] = useState<number | { topic: string } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Summary[]>("/v1/support/tickets").then((t) => { setTickets(t); setError(""); })
    .catch((e) => setError(errorText(e))), []);
  useFocusEffect(useCallback(() => void load(), [load]));
  usePoll(load, 15_000); // statuses and "new reply" markers update without pulling to refresh

  if (view !== null && typeof view === "object") {
    return <NewRequest topic={view.topic} onBack={() => setView(null)} onCreated={(t) => { load(); setView(t.id); }} />;
  }
  if (view !== null) return <Thread id={view} onBack={() => { load(); setView(null); }} />;

  const waiting = tickets?.filter((t) => t.status === "answered").length ?? 0;
  return (
    <Screen scroll style={{ paddingBottom: 40, gap: 18 }} onRefresh={load}>
      <Header title="Help & support" />

      <View style={s.hero}>
        {/* Light disc behind the mascot: its dark paws and ears vanish against the dark card otherwise. */}
        <View style={s.heroHalo} />
        <Mascot width={118} style={s.heroMascot} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.heroTitle}>How can we help?</Text>
          <Text style={s.heroText}>Our team usually replies within a day.</Text>
        </View>
      </View>

      <ErrorText>{error}</ErrorText>

      <View style={{ gap: 10 }}>
        <Text style={s.section}>Start a new request</Text>
        {CATEGORIES.map((c) => (
          <Pressable key={c.value} accessibilityRole="button" accessibilityLabel={`New request: ${c.label}`} onPress={() => setView({ topic: c.value })}
            style={({ pressed }) => [s.topic, pressed && { opacity: 0.8 }]}>
            <IconTile icon={c.icon} bg={C.mintSoft} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={s.topicTitle}>{c.label}</Text>
              <Muted style={{ fontSize: 12 }}>{c.hint}</Muted>
            </View>
          </Pressable>
        ))}
      </View>

      {!tickets ? (!error && <ActivityIndicator color={C.green} />) : tickets.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={s.section}>Your requests</Text>
            {waiting > 0 && <Chip text={`${waiting} new ${waiting === 1 ? "reply" : "replies"}`} tone="mint" />}
          </View>
          {tickets.map((t) => {
            const fresh = t.status === "answered";
            return (
              <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`${t.subject}, ${STATUS[t.status].text}`} onPress={() => setView(t.id)}
                style={({ pressed }) => [s.item, fresh && s.itemFresh, pressed && { opacity: 0.8 }]}>
                <IconTile icon={category(t.category).icon} bg={fresh ? C.mint : C.bg} color={fresh ? C.onMint : C.ink} size={38} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={[s.subject, fresh && { fontFamily: F.extrabold }]} numberOfLines={1}>{t.subject}</Text>
                    {fresh && <View style={s.dot} accessibilityLabel="New reply" />}
                  </View>
                  {!!t.last_message && <Muted numberOfLines={1} style={{ fontSize: 13 }}>{t.last_message}</Muted>}
                  <Text style={[s.meta, fresh && { color: C.progress, fontFamily: F.bold }, t.status === "open" && { color: C.redText }]}>
                    {STATUS[t.status].text} · {ago(t.updated_at)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function NewRequest({ topic, onBack, onCreated }: { topic: string; onBack: () => void; onCreated: (t: Ticket) => void }) {
  const [cat, setCat] = useState(topic);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [focused, setFocused] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = subject.trim().length >= 3 && body.trim().length >= 5;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onCreated(await postJson<Ticket>("/v1/support/tickets", { category: cat, subject, message: body }));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Screen scroll style={{ paddingBottom: 40, gap: 18 }}>
      <Header title="New request" right={<Chip text="Cancel" tone="grey" onPress={onBack} />} />
      <Muted>Include what you did, what you expected and what happened.</Muted>
      <View style={{ gap: 8 }}>
        <Text style={s.label}>Topic</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup">
          {CATEGORIES.map((c) => <Chip key={c.value} icon={c.icon} text={c.label} tone={cat === c.value ? "mint" : "white"} onPress={() => setCat(c.value)} />)}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Subject</Text>
        <TextInput style={[ui.input, focused === "subject" && s.focus]} value={subject} onChangeText={setSubject} maxLength={120} accessibilityLabel="Subject"
          placeholder="e.g. I paid but my plan didn't change" placeholderTextColor={C.muted}
          onFocus={() => setFocused("subject")} onBlur={() => setFocused("")} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Message</Text>
        <TextInput style={[ui.input, s.multi, focused === "body" && s.focus]} value={body} onChangeText={setBody} maxLength={4000} multiline
          accessibilityLabel="Message" placeholder="What happened? When did it start?" placeholderTextColor={C.muted} textAlignVertical="top"
          onFocus={() => setFocused("body")} onBlur={() => setFocused("")} />
        <Muted style={{ fontSize: 12, alignSelf: "flex-end" }}>{body.length} / 4000</Muted>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button title="Send to support" icon={Send} tone="dark" busy={busy} disabled={!ready || busy} onPress={submit} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center" }}>
        <Clock size={13} color={C.muted} />
        <Muted style={{ fontSize: 12 }}>Usually answered within a day</Muted>
      </View>
    </Screen>
  );
}

function Thread({ id, onBack }: { id: number; onBack: () => void }) {
  const { me } = useSession();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Ticket>(`/v1/support/tickets/${id}`).then(setTicket).catch((e) => setError(errorText(e))), [id]);
  useFocusEffect(useCallback(() => void load(), [load]));
  usePoll(load, 4_000); // live chat: support's replies appear within a few seconds

  async function act(path: string, data: unknown) {
    setBusy(true);
    setError("");
    try {
      setTicket(await postJson<Ticket>(path, data));
      setReply("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const closed = ticket?.status === "closed";
  const photo = me?.user.avatar_url;
  return (
    <Screen scroll style={{ paddingBottom: 40, gap: 14 }} onRefresh={load}>
      <Header title="Request" subtitle={ticket ? `#${ticket.id} · ${category(ticket.category).label}` : undefined}
        right={<Chip text="All" tone="grey" onPress={onBack} />} />
      <ErrorText>{error}</ErrorText>
      {!ticket ? (!error && <ActivityIndicator color={C.green} />) : (
        <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <IconTile icon={category(ticket.category).icon} bg={C.mintSoft} size={40} />
              <Text style={[s.subject, { fontSize: 17 }]} numberOfLines={3}>{ticket.subject}</Text>
            </View>
            <Chip text={STATUS[ticket.status].text} tone={STATUS[ticket.status].tone} style={{ alignSelf: "flex-start" }} />
          </Card>

          {ticket.messages.map((m) => {
            const mine = m.author === "user";
            return (
              <View key={m.id} style={[s.msgRow, mine && { flexDirection: "row-reverse" }]}>
                {mine
                  ? (photo ? <Image source={{ uri: photo }} style={s.avatar} /> : <View style={[s.avatar, s.avatarMe]}><Text style={s.avatarText}>{me?.user.name[0]?.toUpperCase()}</Text></View>)
                  : <BrandMark size={30} round />}
                <View style={[{ maxWidth: "80%", gap: 4 }, mine && { alignItems: "flex-end" }]}>
                  <Muted style={{ fontSize: 11 }}>{mine ? "You" : "Rakkoon support"} · {ago(m.created_at)}</Muted>
                  <View style={[s.bubble, mine ? s.mine : s.theirs]}>
                    <Text style={[s.bubbleText, mine && { color: C.onMint }]}>{m.body}</Text>
                  </View>
                </View>
              </View>
            );
          })}

          {ticket.status === "open" && (
            <View style={s.note}><Clock size={13} color={C.muted} /><Muted style={{ fontSize: 12 }}>Waiting for our team. We usually reply within a day.</Muted></View>
          )}
          {closed && (
            <View style={s.note}><CheckCircle2 size={13} color={C.muted} /><Muted style={{ fontSize: 12 }}>This request is closed.</Muted></View>
          )}

          <Card style={{ gap: 10, marginTop: 4 }}>
            <TextInput style={[ui.input, s.multi, { backgroundColor: C.bg, minHeight: 90 }]} value={reply} onChangeText={setReply} maxLength={4000} multiline
              accessibilityLabel="Reply" placeholder={closed ? "Still need help? Writing here reopens this request." : "Write a reply…"}
              placeholderTextColor={C.muted} textAlignVertical="top" />
            <Button title={closed ? "Reopen and send" : "Send reply"} icon={Send} tone="dark" busy={busy} disabled={!reply.trim() || busy}
              onPress={() => act(`/v1/support/tickets/${id}/messages`, { message: reply })} />
            {!closed && (
              <Button title="My problem is solved" icon={CheckCircle2} tone="grey" small disabled={busy}
                onPress={() => act(`/v1/support/tickets/${id}/close`, {})} />
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  // The mascot peeks in from the bottom-right corner; the text keeps clear of it.
  hero: { backgroundColor: C.green, borderRadius: 22, padding: 18, paddingRight: 120, minHeight: 104, justifyContent: "center", overflow: "hidden" },
  heroMascot: { position: "absolute", right: -8, bottom: -16 },
  heroHalo: { position: "absolute", right: -18, bottom: -34, width: 136, height: 136, borderRadius: 68, backgroundColor: C.mint },
  heroTitle: { fontFamily: F.extrabold, fontSize: 20, color: C.onDark, letterSpacing: -0.4 },
  heroText: { fontFamily: F.regular, fontSize: 14, color: C.onDarkMuted },
  section: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  topic: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.surface, borderRadius: 18, padding: 12 },
  topicTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: C.surface, borderRadius: 18, padding: 12, borderWidth: 1.5, borderColor: "transparent" },
  itemFresh: { borderColor: C.mint },
  subject: { flexShrink: 1, fontFamily: F.bold, fontSize: 15, color: C.ink },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.mint },
  meta: { fontFamily: F.medium, fontSize: 12, color: C.muted },
  label: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  multi: { minHeight: 130 },
  focus: { borderWidth: 1.5, borderColor: C.progress },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  avatar: { width: 30, height: 30, borderRadius: 15 },
  avatarMe: { backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: F.bold, fontSize: 13, color: C.mint },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  mine: { backgroundColor: C.mint, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: C.surface, borderBottomLeftRadius: 6 },
  bubbleText: { fontFamily: F.regular, fontSize: 15, lineHeight: 21, color: C.ink },
  note: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center", backgroundColor: C.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
}));
