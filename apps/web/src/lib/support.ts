/** Support requests: shared by the learner's Support page and the admin Support tab. */

import { Bug, CircleHelp, CreditCard, Lightbulb, UserRound, type LucideIcon } from "lucide-react";

export type TicketStatus = "open" | "answered" | "closed";
export type SupportMessage = { id: number; author: "user" | "admin"; body: string; created_at: string };
export type TicketSummary = {
  id: number; category: string; subject: string; status: TicketStatus; created_at: string; updated_at: string; last_message: string | null;
};
export type Ticket = TicketSummary & { messages: SupportMessage[] };

export const CATEGORIES: { value: string; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "bug", label: "Something isn't working", hint: "Recording, scores, screens or errors", icon: Bug },
  { value: "payment", label: "Payments & plans", hint: "Charges, refunds or plan not active", icon: CreditCard },
  { value: "account", label: "Account & sign-in", hint: "Login, profile or deleting data", icon: UserRound },
  { value: "feedback", label: "Idea or feedback", hint: "Tell us what would help you", icon: Lightbulb },
  { value: "other", label: "Something else", hint: "Any other question", icon: CircleHelp },
];
const category = (c: string) => CATEGORIES.find((x) => x.value === c) ?? CATEGORIES[CATEGORIES.length - 1];
export const categoryLabel = (c: string) => category(c).label;
export const categoryIcon = (c: string) => category(c).icon;

/** What each status means to the person reading it. */
export const STATUS: Record<TicketStatus, { learner: string; admin: string; tone: "coral" | "mint" | "neutral" }> = {
  open: { learner: "Waiting for support", admin: "Needs reply", tone: "coral" },
  answered: { learner: "Support replied", admin: "Waiting for learner", tone: "mint" },
  closed: { learner: "Closed", admin: "Closed", tone: "neutral" },
};

/** Database times are UTC text ("2026-11-30 10:15:00"). */
export const when = (utc: string) =>
  new Date(utc.replace(" ", "T") + "Z").toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
