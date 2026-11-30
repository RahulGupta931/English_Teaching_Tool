// Self-check for the notification rules. Run: node src/lib/notifyPlan.check.ts
import assert from "node:assert/strict";
import { planNotifications, type LearnerState, type Prefs } from "./notifyPlan.ts";

const now = new Date(2026, 10, 30, 12, 0); // 30 Nov 2026, noon
const base: LearnerState = { firstName: "Asha", streak: 0, practisedToday: false, hinglish: false, plan: { name: "Free", expires: null, upcoming: null } };
const off: Prefs = { reminder: null, streak: false, plan: false };
const ids = (s: Partial<LearnerState>, p: Partial<Prefs>) => planNotifications({ ...base, ...s }, { ...off, ...p }, now).map((n) => n.id);

// Daily reminder at 7 pm: 30 days starting today; today is skipped once practised, and a time already passed is skipped.
assert.equal(ids({}, { reminder: { hour: 19, minute: 0 } }).length, 30);
assert.equal(ids({ practisedToday: true }, { reminder: { hour: 19, minute: 0 } })[0], "reminder-1");
assert.equal(ids({}, { reminder: { hour: 8, minute: 0 } })[0], "reminder-1");
// Today's reminder warns about the streak when it's at risk.
const r = planNotifications({ ...base, streak: 5 }, { ...off, reminder: { hour: 19, minute: 0 } }, now)[0];
assert.match(r.title, /5-day streak/);

// Streak alert only without a daily reminder (one practice nudge a day), and only with a streak.
assert.deepEqual(ids({ streak: 3 }, { streak: true }), ["streak-0"]);
assert.deepEqual(ids({ streak: 3, practisedToday: true }, { streak: true }), ["streak-1"]);
assert.deepEqual(ids({ streak: 0 }, { streak: true }), []);
assert.ok(!ids({ streak: 3 }, { streak: true, reminder: { hour: 19, minute: 0 } }).some((id) => id.startsWith("streak")));

// Plan alerts: 3 days before and the day after the last day; "ends soon" is skipped when a next plan is queued.
const paid = { name: "Interview Pack", expires: "2026-12-10", upcoming: null };
assert.deepEqual(ids({ plan: paid }, { plan: true }), ["plan-soon", "plan-ended"]);
const soon = planNotifications({ ...base, plan: paid }, { ...off, plan: true }, now)[0];
assert.equal(soon.date.getDate(), 8);
assert.deepEqual(ids({ plan: { ...paid, upcoming: "Pro" } }, { plan: true }), ["plan-ended"]);
assert.deepEqual(ids({ plan: { ...paid, expires: "2026-11-01" } }, { plan: true }), []); // already over
assert.deepEqual(ids({ plan: paid }, { plan: false }), []);

// Hinglish learners get Hinglish text.
assert.match(planNotifications({ ...base, hinglish: true }, { ...off, reminder: { hour: 19, minute: 0 } }, now)[0].title, /practice ka time/);

console.log("notifyPlan: all checks passed");
