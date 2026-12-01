import { router, useFocusEffect } from "expo-router";
import { Check, Lock, ReceiptText, RefreshCcw, ShieldCheck, TicketPercent, Zap, type LucideIcon } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Checkout, type CheckoutResult, type Order } from "@/components/Checkout";
import { Body, Button, Chip, ErrorText, Header, Muted, Screen, s as ui } from "@/components/ui";
import { api, errorText, postJson } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F, themed } from "@/lib/theme";

type Plan = {
  id: number; name: string; price_inr: number; mrp_inr: number | null; sale_ends: string | null; days: number; interviews: number | null; daily_minutes: number; azure_voice: number;
  on_purchase: "activates_now" | "starts_later" | "blocked"; starts?: string;
};
type Summary = {
  current: { id: number; name: string; expires: string | null; interviews_left: number | null };
  upcoming: { id: number; name: string; starts: string } | null;
};

const day = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
// Same wording as the web Plans page: "1 month", "3 months", otherwise days.
const length = (days: number) => (days % 30 === 0 ? `${days / 30} ${days === 30 ? "month" : "months"}` : `${days} days`);

/** Plans: your current plan, every plan as a selectable card, a coupon box, and one checkout bar for the chosen plan. */
export default function Plans() {
  const { refresh } = useSession();
  const [data, setData] = useState<({ plans: Plan[] } & Summary) | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState<"buy" | "activate" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(""); // the applied code; plan prices already include it

  const load = useCallback((next: string) => {
    api<{ plans: Plan[] } & Summary>(`/v1/plans?coupon=${encodeURIComponent(next)}`)
      .then((r) => {
        setData(r);
        setCoupon(next);
      })
      .catch((e) => setError(errorText(e)));
  }, []);
  useFocusEffect(useCallback(() => load(""), [load]));

  async function buy(plan: Plan) {
    setBusy("buy");
    setMessage("");
    setError("");
    try {
      setOrder(await postJson<Order>("/v1/payments/order", { plan_id: plan.id, coupon }));
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  }

  async function paid(result: CheckoutResult) {
    setOrder(null);
    try {
      const r = await postJson<{ outcome: string } & Summary>("/v1/payments/verify", result);
      setMessage(r.outcome === "queued" && r.upcoming
        ? `Payment received. ${r.upcoming.name} starts on ${day(r.upcoming.starts)}, after your current plan.`
        : `Payment received. You're on ${r.current.name}${r.current.expires ? ` until ${day(r.current.expires)}` : ""}.`);
      refresh();
      setCode("");
      load(""); // the coupon is spent; show normal prices
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function activateUpcoming() {
    setBusy("activate");
    setMessage("");
    setError("");
    try {
      const r = await postJson<Summary>("/v1/plans/activate-upcoming", {});
      setMessage(`${r.current.name} has started.`);
      refresh();
      load(coupon);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }


  const [couponOpen, setCouponOpen] = useState(false);
  const chosen = data ? data.plans.find((p) => p.id === selected) ?? data.plans[0] : undefined; // first ("Popular") until picked
  const when = !chosen ? "" : chosen.on_purchase === "blocked" ? `Available once ${data?.upcoming?.name} has started`
    : chosen.on_purchase === "activates_now" ? `${length(chosen.days)} · starts today` : `${length(chosen.days)} · starts ${day(chosen.starts!)}`;

  // Checkout summary, like an order total, with one full-width pay button.
  const footer = chosen && (
    <View style={s.bar}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flexShrink: 1 }}>
          <Muted style={{ fontSize: 12 }} numberOfLines={1}>Total · {chosen.name}</Muted>
          <Text style={s.total}>
            ₹{chosen.price_inr}
            {chosen.mrp_inr ? <Text style={s.totalWas}>  ₹{chosen.mrp_inr}</Text> : null}
          </Text>
        </View>
        <Muted style={{ fontSize: 12, textAlign: "right", flexShrink: 1 }} numberOfLines={2}>{when}</Muted>
      </View>
      <Button title={chosen.on_purchase === "blocked" ? "Not available yet" : `Continue to pay ₹${chosen.price_inr}`} icon={Lock} tone="mint"
        busy={busy === "buy"} disabled={busy !== null || chosen.on_purchase === "blocked"} onPress={() => buy(chosen)} />
    </View>
  );

  return (
    <Screen scroll style={{ paddingBottom: 24, gap: 20 }} footer={footer} onRefresh={async () => load(coupon)}>
      <Header />
      <View style={{ gap: 6, marginTop: -6 }}>
        <Text style={s.h1}>Choose your plan</Text>
        <Muted>One-time payment by UPI or card. No auto-renewal.</Muted>
      </View>

      {/* Where you are now: one quiet line, not a card */}
      {data && (
        <View style={s.current}>
          <Text style={s.currentText} numberOfLines={2}>
            Current plan: <Text style={{ fontFamily: F.bold, color: C.ink }}>{data.current.name}</Text>
            {` · ${data.current.interviews_left === null ? "unlimited interviews" : `${data.current.interviews_left} interview${data.current.interviews_left === 1 ? "" : "s"} left`}`}
            {data.current.expires ? ` · until ${day(data.current.expires)}` : ""}
          </Text>
          {data.upcoming && (
            <View style={{ gap: 8 }}>
              <Muted style={{ fontSize: 13 }}>{data.upcoming.name} is lined up next, from {day(data.upcoming.starts)}.</Muted>
              {data.current.interviews_left === 0 && (
                <Button title={`Start ${data.upcoming.name} now`} icon={Zap} small tone="mint" busy={busy === "activate"} onPress={activateUpcoming}
                  style={{ alignSelf: "flex-start" }} />
              )}
            </View>
          )}
        </View>
      )}

      {message ? <Body style={{ color: C.progress }}>{message}</Body> : null}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <ActivityIndicator color={C.green} />}

      {data && (
        <>
          {data.plans.length === 0 ? <Muted>No plans to buy right now.</Muted> : (
            <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
              {data.plans.map((p, i) => (
                <PlanCard key={p.id} plan={p} popular={i === 0} chosen={p.id === chosen?.id} onPress={() => setSelected(p.id)} />
              ))}
            </View>
          )}

          {/* Coupon: a link until it's needed */}
          {coupon ? (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Chip icon={TicketPercent} text={`${coupon.toUpperCase()} applied`} tone="mint" />
              <Button title="Remove" small tone="grey" onPress={() => { setCode(""); load(""); }} />
            </View>
          ) : couponOpen ? (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <TextInput style={[ui.input, { flex: 1 }]} value={code} onChangeText={setCode} maxLength={20} autoCapitalize="characters" autoFocus
                accessibilityLabel="Coupon code" placeholder="Coupon code" placeholderTextColor={C.muted} />
              <Button title="Apply" small tone="grey" disabled={!code.trim()} onPress={() => { setMessage(""); setError(""); load(code.trim()); }} />
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setCouponOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" }}>
              <TicketPercent size={16} color={C.progress} />
              <Text style={s.link}>Have a coupon code?</Text>
            </Pressable>
          )}

          {/* Why it's safe to pay, in one compact row */}
          <View style={s.trustRow}>
            <TrustItem icon={ShieldCheck} text="Secure payment by Razorpay" />
            <TrustItem icon={RefreshCcw} text="No auto-renewal" />
            <TrustItem icon={ReceiptText} text="7-day refunds" onPress={() => router.push({ pathname: "/legal", params: { page: "refunds" } })} />
          </View>
        </>
      )}

      {order && (
        <Checkout order={order} onPaid={paid}
          onFailed={(m) => { setOrder(null); setBusy(null); setError(m); }}
          onClose={() => { setOrder(null); setBusy(null); }} />
      )}
    </Screen>
  );
}

/** One plan, selectable like a radio button: the chosen card gets a dark outline and a filled radio dot. */
function PlanCard({ plan, popular, chosen, onPress }: { plan: Plan; popular: boolean; chosen: boolean; onPress: () => void }) {
  const perks = [
    plan.interviews === null ? "Unlimited resume interviews" : `${plan.interviews} resume interview${plan.interviews === 1 ? "" : "s"}`,
    `${plan.daily_minutes} min speaking a day`,
    plan.azure_voice ? "Natural AI voice" : "Device voice",
  ];
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: chosen }} accessibilityLabel={`${plan.name}, ₹${plan.price_inr} for ${length(plan.days)}`}
      onPress={onPress} style={({ pressed }) => [s.card, chosen ? s.cardOn : s.cardOff, pressed && !chosen && { opacity: 0.85 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[s.radio, { borderColor: chosen ? C.ink : C.line }]}>{chosen && <View style={s.radioDot} />}</View>
        <Text style={s.name} numberOfLines={1}>{plan.name}</Text>
        {popular && <View style={s.popular}><Text style={s.popularText}>Most popular</Text></View>}
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap", flexShrink: 1 }}>
          <Text style={s.price}>₹{plan.price_inr}</Text>
          {plan.mrp_inr ? <Text style={s.was}>₹{plan.mrp_inr}</Text> : null}
          {plan.mrp_inr ? <View style={s.off}><Text style={s.offText}>{Math.round((1 - plan.price_inr / plan.mrp_inr) * 100)}% off</Text></View> : null}
        </View>
        <Muted style={{ fontSize: 12, textAlign: "right" }}>{length(plan.days)}{"\n"}≈ ₹{Math.max(1, Math.round(plan.price_inr / plan.days))}/day</Muted>
      </View>

      <View style={s.divider} />
      <View style={{ gap: 8 }}>
        {perks.map((p) => (
          <View key={p} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <Check size={16} color={C.progress} strokeWidth={2.6} />
            <Body style={{ fontSize: 14 }}>{p}</Body>
          </View>
        ))}
      </View>
      {plan.mrp_inr && plan.sale_ends ? <Muted style={{ fontSize: 12 }}>Offer ends {day(plan.sale_ends)}</Muted> : null}
    </Pressable>
  );
}

function TrustItem({ icon: I, text, onPress }: { icon: LucideIcon; text: string; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? "link" : undefined} style={{ flex: 1, alignItems: "center", gap: 6 }}>
      <I size={18} color={C.progress} />
      <Text style={[s.trustText, onPress && { textDecorationLine: "underline" }]}>{text}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  h1: { fontFamily: F.display, fontSize: 30, lineHeight: 36, color: C.ink },
  current: { gap: 10, backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: C.line },
  currentText: { fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: C.muted },
  card: { backgroundColor: C.surface, borderRadius: 20, padding: 18, gap: 14, borderWidth: 2 },
  cardOn: { borderColor: C.ink },
  cardOff: { borderColor: C.line },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
  name: { flex: 1, fontFamily: F.bold, fontSize: 17, color: C.ink },
  popular: { backgroundColor: C.mint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  popularText: { fontFamily: F.bold, fontSize: 11, color: C.onMint },
  price: { fontFamily: F.extrabold, fontSize: 30, letterSpacing: -1, color: C.ink },
  was: { fontFamily: F.regular, fontSize: 15, color: C.muted, textDecorationLine: "line-through" },
  off: { backgroundColor: C.mintSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  offText: { fontFamily: F.bold, fontSize: 11, color: C.ink },
  divider: { height: 1, backgroundColor: C.line },
  link: { fontFamily: F.semibold, fontSize: 14, color: C.ink, textDecorationLine: "underline" },
  trustRow: { flexDirection: "row", gap: 8, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.line },
  trustText: { fontFamily: F.medium, fontSize: 11, lineHeight: 15, color: C.muted, textAlign: "center" },
  // flex: 1 so it fills the screen footer's row.
  bar: { flex: 1, gap: 12, backgroundColor: C.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.line,
    shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  total: { fontFamily: F.extrabold, fontSize: 24, letterSpacing: -0.5, color: C.ink },
  totalWas: { fontFamily: F.regular, fontSize: 14, color: C.muted, textDecorationLine: "line-through" },
}));
