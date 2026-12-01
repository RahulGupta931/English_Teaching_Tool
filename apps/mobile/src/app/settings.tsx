import { router, useFocusEffect } from "expo-router";
import { LogOut, Sparkles } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, Card, ErrorText, Header, List, Muted, Row, Screen, Title } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { C, F, setTheme, themed, useTheme, type ThemeName } from "@/lib/theme";

/** Settings: a way to the Plans screen, explanation language, appearance and sign out. Buying lives on Plans. */
export default function Settings() {
  const { me, refresh } = useSession();
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => void refresh(), [refresh]));
  if (!me) return null;
  const { user } = me;

  async function setLang(explain_lang: "english" | "hinglish") {
    if (explain_lang === user.explain_lang) return;
    setBusy(true);
    try {
      await api("/v1/me", { method: "PATCH", body: JSON.stringify({ explain_lang }) });
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll style={{ paddingBottom: 40, gap: 18 }} onRefresh={refresh}>
      <Header title="Settings" />
      <ErrorText>{error}</ErrorText>

      <List>
        <Row first icon={Sparkles} iconBg={C.mintSoft} title="Plans" subtitle={`${user.plan.name} plan · upgrade for more interviews and speaking time`}
          onPress={() => router.push("/plans")} />
      </List>

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 10 }}>
          <View>
            <Title style={{ fontSize: 15 }}>Explanations in</Title>
            <Muted style={{ fontSize: 12 }}>Language for tips and corrections</Muted>
          </View>
          <View style={s.segment}>
            {(["english", "hinglish"] as const).map((l) => (
              <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: user.explain_lang === l }} disabled={busy} onPress={() => setLang(l)}
                style={[s.segItem, user.explain_lang === l && { backgroundColor: C.bg }]}>
                <Text style={[s.segText, user.explain_lang === l && { color: C.ink }]}>{l === "english" ? "English" : "Hinglish"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[{ gap: 10 }, s.rowLine]}>
          <View>
            <Title style={{ fontSize: 15 }}>Appearance</Title>
            <Muted style={{ fontSize: 12 }}>Day or night colours</Muted>
          </View>
          <View style={s.segment}>
            {(["day", "night"] as ThemeName[]).map((t) => (
              <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: theme === t }} onPress={() => setTheme(t)}
                style={[s.segItem, theme === t && { backgroundColor: C.bg }]}>
                <Text style={[s.segText, theme === t && { color: C.ink }]}>{t === "day" ? "Day" : "Night"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      <Button title="Sign out" icon={LogOut} tone="grey" small style={{ alignSelf: "flex-start" }} onPress={() => supabase?.auth.signOut()} />
    </Screen>
  );
}

const s = themed(() => StyleSheet.create({
  rowLine: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14 },
  segment: { alignSelf: "flex-start", flexDirection: "row", backgroundColor: C.grey, borderRadius: 999, padding: 4 },
  segItem: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  segText: { fontFamily: F.semibold, fontSize: 14, color: C.muted },
}));
