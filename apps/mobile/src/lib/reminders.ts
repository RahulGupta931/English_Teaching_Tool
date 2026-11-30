import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { doneToday } from "@/lib/activity";
import type { Me } from "@/lib/api";
import { planNotifications, type Channel, type Prefs, type ReminderTime } from "@/lib/notifyPlan";

export type { ReminderTime };

/** expo-notifications runs on Android and iOS only; the web build hides the settings. */
export const REMINDERS_SUPPORTED = Platform.OS !== "web";

const KEY = { reminder: "daily-reminder", streak: "notify-streak", plan: "notify-plan", asked: "notify-asked" };
// One Android channel per kind, so learners can also turn each off in the phone's own settings.
const CHANNELS: Record<Channel, string> = { reminders: "Daily practice reminder", streak: "Streak alerts", plan: "Plan alerts" };

if (REMINDERS_SUPPORTED) {
  // Show notifications even if they fire while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function getPrefs(): Promise<Prefs> {
  try {
    const [r, s, p] = await Promise.all([KEY.reminder, KEY.streak, KEY.plan].map((k) => AsyncStorage.getItem(k)));
    return { reminder: r ? (JSON.parse(r) as ReminderTime) : null, streak: s !== "off", plan: p !== "off" };
  } catch {
    return { reminder: null, streak: true, plan: true };
  }
}

async function channels() {
  if (Platform.OS !== "android") return;
  for (const [id, name] of Object.entries(CHANNELS)) {
    // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported via `export *` from a .types file, which this rule can't follow
    await Notifications.setNotificationChannelAsync(id, { name, importance: Notifications.AndroidImportance.DEFAULT });
  }
}

/** Ask for permission if needed. Android 13+ shows the prompt only once a channel exists. */
async function allowed(ask: boolean): Promise<boolean> {
  await channels();
  let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted && ask && canAskAgain) ({ granted } = await Notifications.requestPermissionsAsync());
  return granted;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Re-plan every local notification from the learner's current state: called whenever /v1/me loads and when a
 * setting changes. Asks for permission once, after the first activity (not at launch); never throws.
 */
export function syncNotifications(me: Me): Promise<unknown> {
  if (!REMINDERS_SUPPORTED) return Promise.resolve();
  // Serialised: two overlapping syncs could otherwise both clear and then both schedule (duplicates).
  queue = queue.then(async () => {
    const prefs = await getPrefs();
    const askedBefore = (await AsyncStorage.getItem(KEY.asked)) === "1";
    const ask = !askedBefore && me.activities.length > 0 && (prefs.streak || prefs.plan || !!prefs.reminder);
    if (ask) await AsyncStorage.setItem(KEY.asked, "1");
    if (!(await allowed(ask))) return;

    // Everything scheduled comes from here, so clearing all and re-adding is exact.
    await Notifications.cancelAllScheduledNotificationsAsync();
    const u = me.user;
    const planned = planNotifications({
      firstName: u.name.split(" ")[0], streak: u.streak, practisedToday: doneToday(me.activities).size > 0,
      hinglish: u.explain_lang === "hinglish", plan: u.plan,
    }, prefs, new Date());
    for (const n of planned) {
      await Notifications.scheduleNotificationAsync({
        identifier: n.id,
        content: { title: n.title, body: n.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: n.channel },
      });
    }
  }).catch(() => {}); // notifications are a nice-to-have; never break the app over them
  return queue;
}

/** On sign-out: nothing should fire for the previous learner. */
export function clearNotifications(): Promise<unknown> {
  if (!REMINDERS_SUPPORTED) return Promise.resolve();
  queue = queue.then(() => Notifications.cancelAllScheduledNotificationsAsync()).catch(() => {});
  return queue;
}

/** Turn the daily reminder on at `time`, or off with null. Resolves false if notifications are not allowed. */
export async function setReminder(time: ReminderTime | null, me: Me): Promise<boolean> {
  if (time && !(await allowed(true))) return false;
  if (time) await AsyncStorage.setItem(KEY.reminder, JSON.stringify(time));
  else await AsyncStorage.removeItem(KEY.reminder);
  await syncNotifications(me);
  return true;
}

/** Turn streak or plan alerts on or off. Resolves false if notifications are not allowed. */
export async function setAlert(kind: "streak" | "plan", on: boolean, me: Me): Promise<boolean> {
  if (on && !(await allowed(true))) return false;
  await AsyncStorage.setItem(KEY[kind], on ? "on" : "off");
  await syncNotifications(me);
  return true;
}
