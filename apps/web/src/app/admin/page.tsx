"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Activity, Check, Download, ExternalLink, Pencil, Play, RotateCcw, IndianRupee, LoaderCircle, LogOut, Search, ShoppingCart, Users, type LucideIcon } from "lucide-react";
import { ButtonLink, IconTile, Page, PageHeader, Segmented, Tabs } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_URL, api, errorText, playAudio } from "@/lib/api";
import { SupportDesk } from "@/components/admin/Support";
import { BrandMark, BrandWordmark } from "@/components/Brand";
import { usePoll } from "@/lib/usePoll";
import { UserPanel } from "@/components/admin/UserPanel";

type Plan = {
  id: number;
  name: string;
  price_inr: number;
  mrp_inr: number | null;
  sale_ends: string | null;
  days: number | null;
  interviews: number | null;
  daily_minutes: number;
  azure_voice: number;
  listed: number;
  users: number;
};
type AdminUser = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  level: string | null;
  xp: number;
  last_active: string | null;
  created_at: string;
  is_minor: boolean;
  plan_id: number;
  plan_name: string;
  plan_expires: string | null;
  interviews_used: number;
  interviews_left: number | null;
  blocked: number;
};

type Payment = {
  id: number;
  created_at: string;
  paid_at: string | null;
  status: string;
  outcome: string | null;
  amount_paise: number;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  coupon: string | null;
  plan_name: string;
  user_name: string | null;
  email: string | null;
  phone: string | null;
};

const TOKEN_KEY = "adminToken";
const readToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
let memoryToken: string | null = null; // fallback when storage is blocked
const listeners = new Set<() => void>();
const saveToken = (token: string | null) => {
  memoryToken = token;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: the admin stays signed in for this page only.
  }
  listeners.forEach((l) => l());
};
/** undefined while rendering on the server, null when signed out. */
function useAdminToken(): string | null | undefined {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => readToken() ?? memoryToken,
    () => undefined,
  );
}

const EMPTY_PLAN = { name: "", price_inr: "", mrp_inr: "", sale_ends: "", days: "", interviews: "", daily_minutes: "15", azure_voice: true };

export default function Admin() {
  const token = useAdminToken();
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<"users" | "plans" | "payments" | "support" | "settings" | "log" | "system">("users");
  const [openUser, setOpenUser] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null); // plan id being edited in the form
  const [payFilter, setPayFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [loaded, setLoaded] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(EMPTY_PLAN);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0); // bump to reload users and plans

  const call = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      try {
        return await api<T>(path, { ...init, headers: { "X-Admin-Token": token ?? "" } });
      } catch (e) {
        if (errorText(e) !== "Admin sign-in required.") throw e;
        saveToken(null);
        throw new Error("Your admin session ended. Sign in again."); // shown on the sign-in form, not mistaken for a failed login
      }
    },
    [token],
  );

  // Requests waiting for a reply: shown on the Support tab and in the browser tab title, on every admin tab.
  const [needsReply, setNeedsReply] = useState(0);
  const checkSupport = useCallback(() => {
    if (token) call<{ counts: { open: number } }>("/v1/admin/support?status=open").then((r) => setNeedsReply(r.counts.open)).catch(() => {});
  }, [call, token]);
  useEffect(checkSupport, [checkSupport]);
  usePoll(checkSupport, 20_000);
  useEffect(() => {
    document.title = needsReply ? `(${needsReply}) Admin · Rakkoon` : "Admin · Rakkoon";
  }, [needsReply]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      call<AdminUser[]>(`/v1/admin/users?q=${encodeURIComponent(query)}`),
      call<Plan[]>("/v1/admin/plans"),
      call<Payment[]>("/v1/admin/payments"),
    ])
      .then(([u, p, pay]) => {
        setUsers(u);
        setPlans(p);
        setPayments(pay);
        setLoaded(true);
      })
      .catch((e) => setMessage(errorText(e)));
  }, [call, query, token, version]);

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
      setVersion((v) => v + 1);
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await api<{ token: string }>("/v1/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      saveToken(r.token);
      setPassword("");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const switchPlan = (user: AdminUser, planId: number) =>
    act(
      () => call(`/v1/admin/users/${user.id}/plan`, { method: "POST", body: JSON.stringify({ plan_id: planId }) }),
      `${user.name} is now on ${plans.find((p) => p.id === planId)?.name}.`,
    );

  const setListed = (plan: Plan, listed: boolean) =>
    act(
      () => call(`/v1/admin/plans/${plan.id}/listed`, { method: "POST", body: JSON.stringify({ listed }) }),
      `${plan.name} ${listed ? "relisted" : "unlisted"}.`,
    );

  function createPlan(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name: form.name,
      price_inr: Number(form.price_inr),
      mrp_inr: form.mrp_inr === "" ? null : Number(form.mrp_inr),
      sale_ends: form.sale_ends || null,
      days: editing === 1 ? null : Number(form.days),
      interviews: form.interviews === "" ? null : Number(form.interviews),
      daily_minutes: Number(form.daily_minutes),
      azure_voice: form.azure_voice,
    };
    act(async () => {
      await call(editing ? `/v1/admin/plans/${editing}` : "/v1/admin/plans", { method: editing ? "PUT" : "POST", body: JSON.stringify(body) });
      setForm(EMPTY_PLAN);
      setEditing(null);
    }, editing ? `Plan "${form.name}" saved.` : `Plan "${form.name}" created.`);
  }

  function startEdit(p: Plan) {
    setEditing(p.id);
    setForm({ name: p.name, price_inr: String(p.price_inr), mrp_inr: p.mrp_inr === null ? "" : String(p.mrp_inr), sale_ends: p.sale_ends ?? "", days: p.days ? String(p.days) : "", interviews: p.interviews === null ? "" : String(p.interviews),
      daily_minutes: String(p.daily_minutes), azure_voice: !!p.azure_voice });
    document.getElementById("plan-form")?.scrollIntoView({ behavior: "smooth" });
  }

  /** CSV downloads need the admin header, so they're fetched and saved as a file rather than opened as a link. */
  async function download(path: string, filename: string) {
    try {
      const r = await fetch(API_URL + path, { headers: { "X-Admin-Token": token ?? "" } });
      if (!r.ok) throw new Error(`Export failed (${r.status}).`);
      const url = URL.createObjectURL(await r.blob());
      Object.assign(document.createElement("a"), { href: url, download: filename }).click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMessage(errorText(e));
    }
  }

  if (token === undefined) return <Page />;
  if (!token) {
    return (
      <Page className="max-w-md">
        <Card>
          <form onSubmit={signIn} className="flex flex-col gap-(--card-spacing)">
            <CardHeader>
              <BrandWordmark size={96} className="mb-1" />
              <span className="text-xs font-semibold tracking-wider text-accent-fg uppercase">Rakkoon Admin</span>
              <CardTitle className="text-2xl">Sign in</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="admin-password">Admin password</Label>
                <Input id="admin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </div>
              <Button type="submit" size="lg" disabled={busy}>{busy ? <><LoaderCircle className="animate-spin" />Signing in…</> : "Sign in"}</Button>
              <p role="alert" className="text-sm text-danger-fg empty:hidden">{message}</p>
            </CardContent>
          </form>
        </Card>
      </Page>
    );
  }

  const listedPlans = plans.filter((p) => p.listed);
  const interviews = (n: number | null) => (n === null ? "Unlimited" : String(n));
  const status = (ok: boolean, yes: string, no: string) => <Badge variant={ok ? "default" : "secondary"}>{ok ? yes : no}</Badge>;
  const shownPayments = payFilter === "all" ? payments : payments.filter((p) => (p.status === "paid") === (payFilter === "paid"));

  return (
    <Page>
      <PageHeader
        title={<span className="flex items-center gap-3"><BrandMark size={44} />Rakkoon Admin</span>}
        subtitle="Manage learners, plans, payments and support requests."
        actions={<>
          <ButtonLink href="/" variant="ghost" icon={ExternalLink}>View site</ButtonLink>
          <Button variant="secondary" onClick={() => saveToken(null)}><LogOut />Sign out</Button>
        </>}
      />

      {/* Totals come from the plans list (users per plan) and every payment, so search doesn't change them. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Users} tone="mint" label="Learners" value={plans.reduce((n, p) => n + p.users, 0)} />
        <Stat icon={Check} tone="mint" label="On a paid plan" value={plans.filter((p) => p.price_inr > 0).reduce((n, p) => n + p.users, 0)} />
        <Stat icon={IndianRupee} tone="link" label="Revenue" value={`₹${(payments.filter((p) => p.status === "paid").reduce((n, p) => n + p.amount_paise, 0) / 100).toLocaleString("en-IN")}`} />
        <Stat icon={ShoppingCart} tone="coral" label="Checkouts not finished" value={payments.filter((p) => p.status !== "paid").length} />
      </div>

      <Tabs label="Admin sections" value={tab} onChange={setTab}
        tabs={[{ value: "users", label: `Users (${users.length})` }, { value: "plans", label: `Plans (${plans.length})` }, { value: "payments", label: `Payments (${payments.length})` }, { value: "support", label: needsReply ? `Support (${needsReply} new)` : "Support" }, { value: "settings", label: "Settings" }, { value: "log", label: "Activity log" }, { value: "system", label: "System" }]} />
      <p role="status" aria-live="polite" className="text-sm font-medium text-fg-2 empty:hidden">{message}</p>

      {tab === "users" ? (
        <Card>
          <CardHeader className="gap-3">
            <div className="relative max-w-sm">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email or mobile" aria-label="Search by name, email or mobile" className="pl-10" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardDescription>Click a name to see details, adjust, block or delete. Changing a plan starts it today and resets the interview count.</CardDescription>
              <Button variant="secondary" size="sm" onClick={() => download("/v1/admin/export/users.csv", "users.csv")}><Download />Export CSV</Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Mobile</TableHead><TableHead>Plan</TableHead><TableHead>Plan ends</TableHead>
                  <TableHead>Interviews used / left</TableHead><TableHead>Level</TableHead><TableHead>XP</TableHead><TableHead>Last active</TableHead><TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      <button type="button" onClick={() => setOpenUser(u.id)} className="text-left font-semibold text-link hover:underline">{u.name}</button>
                      {u.is_minor && <Badge variant="secondary" className="ml-1">Under 18</Badge>}
                      {!!u.blocked && <Badge variant="destructive" className="ml-1">Blocked</Badge>}
                    </TableCell>
                    <TableCell>{u.email ?? "–"}</TableCell>
                    <TableCell>{u.phone ?? "–"}</TableCell>
                    <TableCell>
                      <select
                        value={u.plan_id}
                        disabled={busy}
                        onChange={(e) => switchPlan(u, Number(e.target.value))}
                        aria-label={`Plan for ${u.name}`}
                        className="h-9 cursor-pointer rounded-input border border-input bg-surface px-2.5 text-sm"
                      >
                        {!listedPlans.some((p) => p.id === u.plan_id) && <option value={u.plan_id}>{u.plan_name} (unlisted)</option>}
                        {listedPlans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </TableCell>
                    <TableCell>{u.plan_expires ?? "Never"}</TableCell>
                    <TableCell>{u.interviews_used} / {interviews(u.interviews_left)}</TableCell>
                    <TableCell className="capitalize">{u.level ?? "–"}</TableCell>
                    <TableCell className="tabular-nums">{u.xp}</TableCell>
                    <TableCell>{u.last_active ?? "–"}</TableCell>
                    <TableCell>{u.created_at.slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
                {users.length === 0 && <TableRow><TableCell colSpan={10} className="py-8 text-center text-fg-2">No users found.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : tab === "plans" ? (
        <>
          <Card>
            <CardHeader>
              <CardDescription>Unlisting stops a plan being given to more users; people already on it keep it until it ends. Edits apply to new purchases and plan switches.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead><TableHead>Price</TableHead><TableHead>Length</TableHead><TableHead>Interviews</TableHead><TableHead>Speaking / day</TableHead>
                    <TableHead>Voice</TableHead><TableHead>Users</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold">{p.name}</TableCell>
                      <TableCell>₹{p.price_inr}{p.mrp_inr && <span className="ml-1.5 text-xs text-fg-2 line-through">₹{p.mrp_inr}</span>}{p.sale_ends && <span className="block text-xs text-fg-2">until {p.sale_ends}</span>}</TableCell>
                      <TableCell>{p.days ? `${p.days} days` : "Forever"}</TableCell>
                      <TableCell>{interviews(p.interviews)}</TableCell>
                      <TableCell>{p.daily_minutes} min</TableCell>
                      <TableCell>{p.azure_voice ? "Azure" : "Browser"}</TableCell>
                      <TableCell className="tabular-nums">{p.users}</TableCell>
                      <TableCell>{status(!!p.listed, "Listed", "Unlisted")}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => startEdit(p)}><Pencil />Edit</Button>
                        {p.id !== 1 && <Button variant="ghost" size="sm" disabled={busy} onClick={() => setListed(p, !p.listed)}>{p.listed ? "Unlist" : "Relist"}</Button>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="max-w-xl" id="plan-form">
            <form onSubmit={createPlan} className="flex flex-col gap-(--card-spacing)">
              <CardHeader><CardTitle>{editing ? `Edit ${plans.find((p) => p.id === editing)?.name}` : "Create a plan"}</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field id="plan-name" label="Name" className="sm:col-span-2">
                  <Input id="plan-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={40} />
                </Field>
                <Field id="plan-price" label="Price (₹)">
                  <Input id="plan-price" type="number" min={0} value={form.price_inr} onChange={(e) => setForm({ ...form, price_inr: e.target.value })} required />
                </Field>
                <Field id="plan-mrp" label="Real price (₹)" hint="Shown crossed out as the discount. Empty = no discount">
                  <Input id="plan-mrp" type="number" min={Number(form.price_inr || 0) + 1} value={form.mrp_inr} onChange={(e) => setForm({ ...form, mrp_inr: e.target.value })} disabled={editing === 1} />
                </Field>
                <Field id="plan-sale-ends" label="Sale ends" hint="Last day of the discount, then the real price. Empty = no end">
                  <Input id="plan-sale-ends" type="date" value={form.sale_ends} onChange={(e) => setForm({ ...form, sale_ends: e.target.value })} disabled={!form.mrp_inr} />
                </Field>
                <Field id="plan-days" label="Length (days)">
                  <Input id="plan-days" type="number" min={1} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} required={editing !== 1}
                    disabled={editing === 1} placeholder={editing === 1 ? "Never expires" : "e.g. 90 for 3 months"} />
                </Field>
                <Field id="plan-interviews" label="Interviews included" hint="Leave empty for unlimited">
                  <Input id="plan-interviews" type="number" min={0} value={form.interviews} onChange={(e) => setForm({ ...form, interviews: e.target.value })} />
                </Field>
                <Field id="plan-minutes" label="Speaking minutes per day">
                  <Input id="plan-minutes" type="number" min={1} max={240} value={form.daily_minutes} onChange={(e) => setForm({ ...form, daily_minutes: e.target.value })} required />
                </Field>
                <label className="flex items-center gap-3 rounded-tile bg-raised p-4 text-sm sm:col-span-2">
                  <input type="checkbox" checked={form.azure_voice} onChange={(e) => setForm({ ...form, azure_voice: e.target.checked })} className="size-4 accent-[var(--ring)]" />
                  Azure voice (unticked: the browser&apos;s free built-in voice)
                </label>
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" disabled={busy}><Check />{editing ? "Save plan" : "Create plan"}</Button>
                  {editing && <Button type="button" variant="ghost" onClick={() => { setEditing(null); setForm(EMPTY_PLAN); }}>Cancel</Button>}
                </div>
              </CardContent>
            </form>
          </Card>

          <Coupons call={call} plans={plans} />
        </>
      ) : tab === "support" ? (
        <SupportDesk call={call} onOpenUser={setOpenUser} />
      ) : tab === "settings" ? (
        <AppSettings call={call} />
      ) : tab === "log" ? (
        <AuditLog call={call} />
      ) : tab === "system" ? (
        <SystemStatus databaseOk={loaded} />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardDescription>&quot;Not paid&quot; means checkout was opened but not completed. Refunds are made from the Razorpay dashboard.</CardDescription>
              <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => download("/v1/admin/export/payments.csv", "payments.csv")}><Download />Export CSV</Button>
              <Segmented label="Show payments" value={payFilter} onChange={setPayFilter}
                options={[{ value: "all", label: "All" }, { value: "paid", label: "Paid" }, { value: "unpaid", label: "Not paid" }]} />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>User</TableHead><TableHead>Plan</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead>
                  <TableHead>Result</TableHead><TableHead>Razorpay payment</TableHead><TableHead>Razorpay order</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shownPayments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{(p.paid_at ?? p.created_at).slice(0, 16)}</TableCell>
                    <TableCell>
                      {p.user_name ?? <span className="text-fg-2">Deleted account</span>}
                      {p.email && <div className="text-xs text-fg-2">{p.email}</div>}
                    </TableCell>
                    <TableCell>{p.plan_name}</TableCell>
                    <TableCell className="tabular-nums">₹{p.amount_paise / 100}{p.coupon && <span className="block text-xs text-fg-2">{p.coupon}</span>}</TableCell>
                    <TableCell>{status(p.status === "paid", "Paid", "Not paid")}</TableCell>
                    <TableCell>{p.outcome === "queued" ? "Starts after current plan" : p.outcome === "activated" ? "Started" : "–"}</TableCell>
                    <TableCell className="font-mono text-xs">{p.razorpay_payment_id ?? "–"}</TableCell>
                    <TableCell className="font-mono text-xs">{p.razorpay_order_id}</TableCell>
                  </TableRow>
                ))}
                {shownPayments.length === 0 && <TableRow><TableCell colSpan={8} className="py-8 text-center text-fg-2">{payments.length ? "No payments match this filter." : "No payments yet."}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {openUser !== null && <UserPanel userId={openUser} call={call} onClose={() => setOpenUser(null)} onChanged={() => setVersion((v) => v + 1)} />}
    </Page>
  );
}

/** Every admin change, newest first. */
type Coupon = { id: number; code: string; percent_off: number; plan_name: string | null; max_uses: number | null; uses: number; expires: string | null; active: number };
const EMPTY_COUPON = { code: "", percent_off: "", plan_id: "", max_uses: "", expires: "" };

function Coupons({ call, plans }: { call: Call; plans: Plan[] }) {
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    call<Coupon[]>("/v1/admin/coupons").then(setRows).catch((e) => setMessage(errorText(e)));
  }, [call, version]);

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
      setVersion((v) => v + 1);
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function create(e: React.FormEvent) {
    e.preventDefault();
    const body = { code: form.code, percent_off: Number(form.percent_off), plan_id: form.plan_id ? Number(form.plan_id) : null,
      max_uses: form.max_uses ? Number(form.max_uses) : null, expires: form.expires || null };
    act(async () => {
      await call("/v1/admin/coupons", { method: "POST", body: JSON.stringify(body) });
      setForm(EMPTY_COUPON);
    }, `Coupon ${form.code.toUpperCase()} created.`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Coupons</CardTitle>
        <CardDescription>Learners type the code before buying. It takes a % off today&apos;s price (after any sale). A use counts once the payment goes through.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {message && <p role="status" className="text-sm">{message}</p>}
        {rows && (
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Off</TableHead><TableHead>Plan</TableHead><TableHead>Used</TableHead><TableHead>Last day</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold">{c.code}</TableCell>
                  <TableCell>{c.percent_off}%</TableCell>
                  <TableCell>{c.plan_name ?? "Any"}</TableCell>
                  <TableCell className="tabular-nums">{c.uses}{c.max_uses ? ` / ${c.max_uses}` : ""}</TableCell>
                  <TableCell>{c.expires ?? "Never"}</TableCell>
                  <TableCell><Badge variant={c.active ? "default" : "secondary"}>{c.active ? "On" : "Off"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => act(() => call(`/v1/admin/coupons/${c.id}/active`, { method: "POST", body: JSON.stringify({ active: !c.active }) }),
                      `${c.code} turned ${c.active ? "off" : "on"}.`)}>{c.active ? "Turn off" : "Turn on"}</Button>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-fg-2">No coupons yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}
        <form onSubmit={create} className="grid max-w-xl gap-4 sm:grid-cols-2">
          <Field id="coupon-code" label="Code" hint="3-20 letters, numbers, - or _">
            <Input id="coupon-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required pattern="[A-Za-z0-9_\-]{3,20}" />
          </Field>
          <Field id="coupon-off" label="% off" hint="1-90">
            <Input id="coupon-off" type="number" min={1} max={90} value={form.percent_off} onChange={(e) => setForm({ ...form, percent_off: e.target.value })} required />
          </Field>
          <Field id="coupon-plan" label="Plan">
            <select id="coupon-plan" value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })} className="h-9 rounded-input border border-input bg-surface px-2.5 text-sm">
              <option value="">Any plan</option>
              {plans.filter((p) => p.price_inr > 0).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field id="coupon-max" label="Max uses" hint="Empty = unlimited">
            <Input id="coupon-max" type="number" min={1} value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} />
          </Field>
          <Field id="coupon-expires" label="Last day" hint="Empty = never expires">
            <Input id="coupon-expires" type="date" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} />
          </Field>
          <div className="flex items-end"><Button type="submit" disabled={busy}><Check />Create coupon</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

function AuditLog({ call }: { call: Call }) {
  const [rows, setRows] = useState<{ at: string; action: string; detail: string }[] | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    call<{ at: string; action: string; detail: string }[]>("/v1/admin/audit").then(setRows).catch((e) => setMessage(errorText(e)));
  }, [call]);
  return (
    <Card>
      <CardHeader><CardDescription>Who changed what is recorded here. Everyone shares one admin password for now, so entries show the change, not the person.</CardDescription></CardHeader>
      <CardContent>
        {!rows ? <p className="text-sm text-fg-2">{message || "Loading…"}</p> : (
          <Table>
            <TableHeader><TableRow><TableHead>When (UTC)</TableHead><TableHead>Change</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="whitespace-nowrap tabular-nums">{r.at}</TableCell>
                  <TableCell><Badge variant="secondary">{r.action}</Badge></TableCell>
                  <TableCell className="whitespace-normal">{r.detail}</TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && <TableRow><TableCell colSpan={3} className="py-8 text-center text-fg-2">No changes yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

type Setting = { key: string; value: string; default: string; saved: boolean; help: string; options: string[] | null };
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;

const GROUPS: { title: string; description: string; keys: [string, string][] }[] = [
  { title: "Voice", description: "Which service reads replies aloud, and with which voice. Plans without the AI voice always use the device's voice.",
    keys: [["tts_provider", "Voice service"], ["plivo_voice", "Plivo voice (English)"], ["plivo_voice_hindi", "Plivo voice (Hindi)"],
      ["azure_voice", "Azure voice (English)"], ["azure_voice_hindi", "Azure voice (Hindi)"], ["azure_rate", "Azure speed"]] },
  { title: "AI", description: "OpenAI models. A wrong name stops conversations and scoring, so test after changing.",
    keys: [["openai_model", "Chat model"], ["openai_stt_model", "Speech-to-text model"]] },
  { title: "Messages to learners", description: "Shown at the top of web and mobile. Maintenance mode pauses practice for everyone except admin.",
    keys: [["announcement", "Announcement banner"], ["maintenance_mode", "Maintenance mode"], ["maintenance_message", "Maintenance message"]] },
  { title: "Server", description: "Switch both apps to another API server without a rebuild. It must use this same database and allow the web app in its WEB_ORIGIN. Keep the old server running for a day while apps move over.",
    keys: [["api_url", "API address"]] },
  { title: "Mobile app updates", description: "Compared with the version of the installed app. Raise these after publishing a new build.",
    keys: [["min_app_version", "Required version (force update)"], ["latest_app_version", "Latest version (optional update)"],
      ["app_update_url", "Update link"]] },
  { title: "Limits", description: "Bigger limits cost more AI and voice time.",
    keys: [["session_turns", "Replies per role-play or coach session"], ["resume_max_mb", "Resume size (MB)"], ["resume_max_pages", "Resume pages read"],
      ["word_chain_turn_seconds", "Word Chain seconds per turn"], ["daily_word_tries", "Daily Word tries"], ["requests_per_minute", "Requests per learner per minute"]] },
  { title: "XP rewards", description: "How much XP each achievement earns.",
    keys: [["xp_daily_word_bonus", "Daily Word sentence bonus"], ["xp_word_chain_win", "Word Chain win bonus"], ["xp_quiz_correct", "Per correct quiz answer"],
      ["twister_pass_mark", "Tongue twister pass mark (%)"]] },
];
// Two columns: voice and messages on the left, numbers on the right.
const COLUMNS = [["Voice", "Messages to learners", "Server", "Mobile app updates"], ["AI", "Limits", "XP rewards"]];

/** Settings learners feel at once (voice, AI models, session length). Saved values apply within a minute, no redeploy. */
function AppSettings({ call }: { call: Call }) {
  const [rows, setRows] = useState<Setting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState("Hello! Let's practise speaking English together. Aaj hum interview ki practice karenge.");

  useEffect(() => {
    call<Setting[]>("/v1/admin/settings").then(setRows).catch((e) => setMessage(errorText(e)));
  }, [call]);

  if (!rows) return <p role="status" className="text-sm text-fg-2">{message || "Loading settings…"}</p>;
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
  const value = (k: string) => draft[k] ?? byKey[k]?.value ?? "";
  const changed = Object.keys(draft).filter((k) => draft[k] !== byKey[k]?.value);

  async function save(body: Record<string, string>, done: string) {
    setBusy(true);
    setMessage("");
    try {
      setRows(await call<Setting[]>("/v1/admin/settings", { method: "PUT", body: JSON.stringify(body) }));
      setDraft({});
      setMessage(done);
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function testVoice() {
    setBusy(true);
    setMessage("");
    try {
      const r = await call<{ audio: string | null; note: string | null }>("/v1/admin/voice-test", { method: "POST", body: JSON.stringify({ text: sample }) });
      if (r.audio) playAudio(r.audio);
      else playAudio(null, sample); // browser setting: this is what learners hear
      setMessage(r.note ?? "Playing the saved voice.");
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {COLUMNS.map((titles) => GROUPS.filter((g) => titles.includes(g.title))).map((column, c) => (
          <div key={c} className="flex flex-col gap-5">
          {column.map((g) => (
          <Card key={g.title}>
            <CardHeader>
              <CardTitle>{g.title}</CardTitle>
              <CardDescription>{g.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {g.keys.map(([k, label]) => {
                const row = byKey[k];
                if (!row) return null;
                const id = `setting-${k}`;
                const isDefault = value(k) === row.default;
                return (
                  <div key={k} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={id}>{label}</Label>
                      {row.saved && (
                        <button type="button" disabled={busy} onClick={() => save({ [k]: "" }, `${label} is back to the default.`)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline disabled:opacity-50">
                          <RotateCcw size={12} aria-hidden />Use default
                        </button>
                      )}
                    </div>
                    {row.options ? (
                      <select id={id} value={value(k)} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                        className="h-10 cursor-pointer rounded-input border border-input bg-surface px-3 text-sm">
                        {row.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <Input id={id} value={value(k)} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                        inputMode={/^\d+$/.test(row.default) ? "numeric" : undefined} className={/^\d+$/.test(row.default) || k.includes("voice") || k.includes("model") ? "font-mono text-sm" : "text-sm"} />
                    )}
                    <span className="text-xs text-fg-2">{row.help}{!isDefault && <> Default: <code>{row.default || "(empty)"}</code>.</>}</span>
                  </div>
                );
              })}
              {g.title === "Voice" && (
                <div className="flex flex-col gap-2 rounded-tile bg-raised p-4">
                  <Label htmlFor="voice-sample">Test the saved voice</Label>
                  <Input id="voice-sample" value={sample} maxLength={200} onChange={(e) => setSample(e.target.value)} />
                  <Button type="button" variant="secondary" disabled={busy || !sample.trim() || changed.length > 0} onClick={testVoice} className="self-start">
                    <Play />Play sample
                  </Button>
                  {changed.length > 0 && <span className="text-xs text-fg-2">Save your changes first; the test uses saved settings.</span>}
                </div>
              )}
            </CardContent>
          </Card>
          ))}
          </div>
        ))}
      </div>

      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
        <Button disabled={busy || changed.length === 0} onClick={() => save(Object.fromEntries(changed.map((k) => [k, draft[k]])), "Settings saved. Learners get them within a minute.")}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Check />}Save {changed.length > 0 ? `${changed.length} change${changed.length === 1 ? "" : "s"}` : "changes"}
        </Button>
        {changed.length > 0 && <Button variant="ghost" disabled={busy} onClick={() => setDraft({})}>Discard</Button>}
        <p role="status" aria-live="polite" className="text-sm text-fg-2">{message}</p>
      </div>
    </div>
  );
}

function Stat({ icon, tone, label, value }: { icon: LucideIcon; tone: "mint" | "coral" | "link"; label: string; value: React.ReactNode }) {
  return (
    <Card className="flex-row items-center gap-3 p-4 sm:p-4">
      <IconTile icon={icon} tone={tone} size={40} />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-xs text-fg-2">{label}</span>
        <span className="text-xl font-bold tabular-nums">{value}</span>
      </div>
    </Card>
  );
}

/** Which API this web build talks to, and whether it answers. Addresses are fixed at build time, so they're changed in deploy settings, not here. */
function SystemStatus({ databaseOk }: { databaseOk: boolean }) {
  const [health, setHealth] = useState<{ ok: boolean; ms: number } | null>(null);
  const [run, setRun] = useState(0); // bump to check again
  useEffect(() => {
    let live = true;
    const t = performance.now();
    fetch(`${API_URL}/v1/health`).then((r) => r.ok, () => false)
      .then((ok) => live && setHealth({ ok, ms: Math.round(performance.now() - t) }));
    return () => { live = false; };
  }, [run]);

  const rows: [string, React.ReactNode][] = [
    ["API address (this browser)", <code key="a" className="break-all">{API_URL}</code>],
    ["API health", health === null ? "Checking…" : <Badge key="h" variant={health.ok ? "default" : "destructive"}>{health.ok ? `Up · ${health.ms} ms` : "Not reachable"}</Badge>],
    ["Database", <Badge key="d" variant={databaseOk ? "default" : "destructive"}>{databaseOk ? "Connected" : "Not answering"}</Badge>],
  ];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2"><Activity className="size-5 text-accent-fg" aria-hidden />Status</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => { setHealth(null); setRun((n) => n + 1); }}>Check again</Button>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="flex flex-col divide-y divide-line">
            {rows.map(([k, v]) => (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <dt className="text-fg-2">{k}</dt><dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Changing settings</CardTitle>
          <CardDescription>For safety these can&apos;t be changed from this page: app addresses are built into each app, and API keys are secrets.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3 text-sm">
            <li><strong>API address:</strong> Settings tab → Server, no rebuild. The built-in fallback is <code>NEXT_PUBLIC_API_URL</code> (web, Vercel) and <code>EXPO_PUBLIC_API_URL</code> (mobile, <code>eas.json</code>); the apps return to it when the setting is empty or the new server stops answering.</li>
            <li><strong>API keys and database:</strong> <code>DATABASE_URL</code>, OpenAI, Azure, Razorpay and Supabase keys in the API project&apos;s Vercel settings, then redeploy.</li>
            <li><strong>Plans and prices:</strong> on the Plans tab, no redeploy needed.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ id, label, hint, className, children }: { id: string; label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <span className="text-xs text-fg-2">{hint}</span>}
    </div>
  );
}
