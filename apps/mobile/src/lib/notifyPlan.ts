/**
 * Which local notifications to schedule, as a pure function of the learner's state (no React Native imports,
 * so notifyPlan.check.ts can run it with plain Node). lib/reminders.ts turns the result into real notifications.
 *
 * Rules:
 * - Daily reminder: one a day at the chosen time for the next 30 days, skipping today once you've practised.
 *   (30 one-off notifications instead of a repeating one, so a single day can be skipped; iOS allows 64 pending.)
 * - Streak alert: 8 pm today if you have a streak and haven't practised; 8 pm tomorrow if you practised today.
 *   Only when no daily reminder is set, so learners get at most one practice nudge a day.
 * - Plan alerts: 10 am three days before a paid plan ends, and 10 am the day after it ends.
 */

export type ReminderTime = { hour: number; minute: number };
export type Prefs = { reminder: ReminderTime | null; streak: boolean; plan: boolean };
export type LearnerState = {
  firstName: string;
  streak: number;
  practisedToday: boolean;
  hinglish: boolean;
  plan: { name: string; expires: string | null; upcoming: string | null }; // expires: last day, "YYYY-MM-DD"
};
export type Channel = "reminders" | "streak" | "plan";
export type Planned = { id: string; channel: Channel; date: Date; title: string; body: string };

const REMINDER_DAYS = 30;
const STREAK_HOUR = 20;
const PLAN_HOUR = 10;

const at = (base: Date, addDays: number, hour: number, minute = 0) =>
  new Date(base.getFullYear(), base.getMonth(), base.getDate() + addDays, hour, minute);

// A few lines so a daily reminder doesn't read the same every day.
const DAILY = {
  en: [
    ["Time to practise English", "A few minutes today keeps your English moving."],
    ["Ready to speak?", "Try a quick role-play or today's Daily Word."],
    ["Your coach is waiting", "Fix one mistake from yesterday. It takes two minutes."],
    ["Small steps, big progress", "Speak for one minute in JAM today."],
  ],
  hi: [
    ["English practice ka time", "Aaj bas kuch minute, aur aapki English aage badhegi."],
    ["Bolne ke liye ready?", "Ek quick role-play ya aaj ka Daily Word try karein."],
    ["Aapka coach wait kar raha hai", "Kal ki ek mistake fix karein. Sirf do minute."],
    ["Chhote steps, badi progress", "Aaj JAM mein ek minute boliye."],
  ],
};

export function planNotifications(s: LearnerState, prefs: Prefs, now: Date): Planned[] {
  const out: Planned[] = [];
  const hi = s.hinglish;
  const streakRisk = (n: number) => hi
    ? { title: `Aapki ${n}-day streak khatre mein hai`, body: "Aaj raat 12 baje se pehle 2 minute practice karein." }
    : { title: `Your ${n}-day streak ends at midnight`, body: "Practise for two minutes to keep it going." };
  const streakNext = (n: number) => hi
    ? { title: `Day ${n + 1} aapka wait kar raha hai`, body: "Streak jaari rakhne ke liye aaj thodi practice karein." }
    : { title: `Day ${n + 1} of your streak is waiting`, body: "A little practice today keeps it going." };

  if (prefs.reminder) {
    const { hour, minute } = prefs.reminder;
    for (let d = 0; d < REMINDER_DAYS; d++) {
      const date = at(now, d, hour, minute);
      if (date <= now || (d === 0 && s.practisedToday)) continue;
      const line = DAILY[hi ? "hi" : "en"][d % 4];
      // Today and tomorrow know your streak; later days don't, so they get the plain rotating text.
      const text = d === 0 && s.streak > 0 ? streakRisk(s.streak)
        : d === 1 && s.practisedToday && s.streak > 0 ? streakNext(s.streak)
          : { title: line[0], body: line[1] };
      out.push({ id: `reminder-${d}`, channel: "reminders", date, ...text });
    }
  } else if (prefs.streak && s.streak > 0) {
    const today = at(now, 0, STREAK_HOUR);
    if (!s.practisedToday && today > now) out.push({ id: "streak-0", channel: "streak", date: today, ...streakRisk(s.streak) });
    if (s.practisedToday) out.push({ id: "streak-1", channel: "streak", date: at(now, 1, STREAK_HOUR), ...streakNext(s.streak) });
  }

  if (prefs.plan && s.plan.expires) {
    const [y, m, d] = s.plan.expires.split("-").map(Number);
    const lastDay = new Date(y, m - 1, d);
    const name = s.plan.name;
    const soon = at(lastDay, -2, PLAN_HOUR);
    if (!s.plan.upcoming && soon > now) {
      out.push({ id: "plan-soon", channel: "plan", date: soon,
        title: hi ? `${name} 3 din mein khatam hoga` : `${name} ends in 3 days`,
        body: hi ? "Practice jaari rakhne ke liye Settings mein plan renew karein." : "Renew in Settings to keep your interviews and speaking time." });
    }
    const ended = at(lastDay, 1, PLAN_HOUR);
    if (ended > now) {
      out.push({ id: "plan-ended", channel: "plan", date: ended,
        ...(s.plan.upcoming
          ? { title: hi ? `${s.plan.upcoming} shuru ho gaya` : `Your ${s.plan.upcoming} plan has started`, body: hi ? "Aapka naya plan aaj se active hai." : "Your new plan is active from today." }
          : { title: hi ? `${name} khatam ho gaya` : `Your ${name} plan has ended`, body: hi ? "Aap ab Free plan par hain. Settings mein kabhi bhi upgrade karein." : "You're on the Free plan now. Upgrade any time in Settings." }) });
    }
  }
  return out;
}
