import { Fredoka_600SemiBold, Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, useFonts } from "@expo-google-fonts/nunito";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Download, Wrench } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, View } from "react-native";
import { Body, Button, H1, Loading, Screen } from "@/components/ui";
import { APP_VERSION, isOlder, useAppConfig } from "@/lib/appConfig";
import { clearNotifications, syncNotifications } from "@/lib/reminders";
import { SessionProvider, useSession } from "@/lib/session";
import { C, loadTheme, useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function Root() {
  const [fonts] = useFonts({
    Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Fredoka_600SemiBold, Fredoka_700Bold,
  });
  const [themeReady, setThemeReady] = useState(false);
  useEffect(() => void loadTheme().finally(() => setThemeReady(true)), []);
  const theme = useTheme();
  return (
    <SessionProvider>
      <StatusBar style={theme === "night" ? "light" : "dark"} />
      <Gate fonts={fonts && themeReady} theme={theme} />
    </SessionProvider>
  );
}

/** Signed out -> welcome; signed in without a profile -> profile form; otherwise the app. */
function Gate({ fonts, theme }: { fonts: boolean; theme: string }) {
  const { session, me, needsProfile, error, refresh } = useSession();
  const [config, reloadConfig] = useAppConfig();
  const signedIn = !!session;
  // The native splash only waits for local reads; the network wait for the profile gets a visible spinner below.
  const loaded = fonts && session !== undefined;
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);
  // Re-plan reminders, streak and plan alerts whenever the profile loads (app open, tab focus, after practice);
  // clear them on sign-out so the next person on this phone doesn't get them.
  useEffect(() => {
    if (me) void syncNotifications(me);
    else if (session === null) void clearNotifications();
  }, [me, session]);
  const mustUpdate = !!config && isOlder(APP_VERSION, config.min_version);
  const mayUpdate = !!config && !mustUpdate && isOlder(APP_VERSION, config.latest_version);
  useEffect(() => {
    // shortcut: asks once per app launch; remember "Later" in AsyncStorage if learners find it nagging.
    if (mayUpdate && config)
      Alert.alert("Update available", "A new version of Rakkoon is ready.", [
        { text: "Later", style: "cancel" },
        { text: "Update", onPress: () => void Linking.openURL(config.update_url) },
      ]);
  }, [mayUpdate]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!loaded) return null;
  if (mustUpdate && config) {
    return (
      <Screen style={{ alignItems: "center", justifyContent: "center", gap: 14 }}>
        <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
          <Download size={26} color={C.progress} />
        </View>
        <H1 style={{ fontSize: 26 }}>Update needed</H1>
        <Body style={{ textAlign: "center", color: C.muted }}>
          This version ({APP_VERSION}) is no longer supported. Please update Rakkoon to keep practising.
        </Body>
        <Button title="Update" small onPress={() => void Linking.openURL(config.update_url)} />
      </Screen>
    );
  }
  if (config?.maintenance) {
    return (
      <Screen style={{ alignItems: "center", justifyContent: "center", gap: 14 }}>
        <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
          <Wrench size={26} color={C.progress} />
        </View>
        <H1 style={{ fontSize: 26 }}>Back soon</H1>
        <Body style={{ textAlign: "center", color: C.muted }}>{config.maintenance_message}</Body>
        <Button title="Try again" tone="grey" small onPress={() => { reloadConfig(); refresh(); }} />
      </Screen>
    );
  }
  if (signedIn && !me && !needsProfile) return error ? <Loading error={error} onRetry={refresh} /> : <Starting />;

  return (
    // key: a theme switch redraws every screen with the new palette (navigation state is kept by the container).
    <Stack key={theme} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      {/* Explicit redirects for a blocked screen: otherwise the router picks the first allowed screen by name, which
          sent signed-out learners to the always-open About page (legal) instead of Welcome. */}
      <Stack.Protected guard={!signedIn} redirectTo={needsProfile ? "/profile" : "/"}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && needsProfile} redirectTo={signedIn ? "/" : "/welcome"}>
        <Stack.Screen name="profile" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !!me} redirectTo={signedIn ? "/profile" : "/welcome"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="roleplay" />
        <Stack.Screen name="interview" />
        <Stack.Screen name="coach" />
        <Stack.Screen name="jam" />
        <Stack.Screen name="daily-word" />
        <Stack.Screen name="word-chain" />
        <Stack.Screen name="tongue-twister" />
        <Stack.Screen name="quiz" />
        <Stack.Screen name="placement" />
        <Stack.Screen name="mistakes" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="plans" />
        <Stack.Screen name="support" />
      </Stack.Protected>
      <Stack.Screen name="auth-callback" />
      <Stack.Screen name="legal" />
    </Stack>
  );
}

/** Looks like the native splash, plus a spinner, so a slow profile load never looks frozen. */
function Starting() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: "#FFF8EC", alignItems: "center", justifyContent: "center", gap: 28 }}>
      <StatusBar style="dark" />
      <Image source={require("../../assets/images/splash-icon.png")} style={{ width: 220, height: 220 }} resizeMode="contain" />
      <ActivityIndicator size="small" color="#2B2A33" />
      <Body style={{ color: "#2B2A33", opacity: slow ? 0.8 : 0, textAlign: "center", paddingHorizontal: 32 }}>
        Still loading — this can take a few seconds on a slow connection.
      </Body>
    </View>
  );
}
