"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, Loader2, Plus, X } from "lucide-react";
import { extendProAction, giveProAction, listProAction, removeProAction, type ProMember, type ProPayment } from "@/app/actions/pro";

const card = "bg-surface-container-low border border-outline-variant/15 rounded-3xl p-6 md:p-7";
const pill = "inline-flex items-center text-[11px] font-bold rounded-full px-2.5 py-1 shrink-0";
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const naira = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;

/** Admin: who has Pro, when it ends, payments, and giving Pro by hand. */
export default function ProManager() {
  const [members, setMembers] = useState<ProMember[] | null>(null);
  const [payments, setPayments] = useState<ProPayment[]>([]);
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState<"active" | "soon" | "payments">("active");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [months, setMonths] = useState("1");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await listProAction();
    setMembers(r.members);
    setPayments(r.payments);
    setNow(Date.now());
    if (r.error) setErr(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<{ error?: string }>) => {
    setBusy(key);
    setErr(null);
    const r = await fn();
    if (r.error) setErr(r.error);
    await load();
    setBusy(null);
  };

  const active = (members ?? []).filter((m) => Date.parse(m.expires_at) > now);
  const soon = active.filter((m) => Date.parse(m.expires_at) - now < 7 * 86_400_000);
  const monthStart = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const thisMonth = payments.filter((p) => Date.parse(p.created_at) >= monthStart).reduce((t, p) => t + p.amount_kobo, 0);
  const [find, setFind] = useState("");
  const f = find.trim().toLowerCase();
  const hit = (x: { email: string; student_id: string; name?: string }) =>
    !f || x.email.toLowerCase().includes(f) || x.student_id.toLowerCase().includes(f) || (x.name || "").toLowerCase().includes(f);
  const list = (tab === "soon" ? soon : active).filter(hit);
  const paymentList = payments.filter(hit);

  async function give(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    await run("give", async () => {
      const r = await giveProAction(email, Number(months), note);
      if (!r.error && r.until) {
        setMsg(`Pro is on for ${email.trim()} until ${date(r.until)}.`);
        setEmail("");
        setNote("");
      }
      return r;
    });
  }

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      onClick={() => setTab(id)}
      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === id ? "bg-primary/10 text-primary" : "text-on-surface-variant hover:bg-surface-container"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
      <section className={card}>
        <div className="flex items-center gap-3 flex-wrap">
          <Crown className="w-5 h-5 text-primary" />
          <h2 className="font-headline text-xl font-extrabold text-on-surface">Pro members</h2>
          <span className="ml-auto text-xs font-semibold text-on-surface-variant">
            {active.length} active · {naira(thisMonth)} this month
          </span>
        </div>
        {err && (
          <div className="mt-4 flex items-start gap-2 text-sm bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 rounded-xl px-4 py-3">
            <span className="flex-1">{err}</span>
            <button onClick={() => setErr(null)} aria-label="Dismiss" className="cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        )}
        <div className="mt-4 flex gap-1.5 border-b border-outline-variant/15 pb-3">
          {tabBtn("active", "Active")}
          {tabBtn("soon", `Ending soon${soon.length ? ` (${soon.length})` : ""}`)}
          {tabBtn("payments", "Payments")}
        </div>

        <input
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Search by name, email or student ID"
          className="mt-3 w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-2.5 text-sm text-on-surface outline-none focus:border-primary"
        />

        {members === null && <p className="mt-4 text-sm text-on-surface-variant flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>}

        {members !== null && tab !== "payments" && (
          <div className="divide-y divide-outline-variant/10">
            {list.length === 0 && <p className="py-4 text-sm text-on-surface-variant">{tab === "soon" ? "Nobody's Pro ends this week." : "No Pro members yet."}</p>}
            {list.map((m) => {
              const days = Math.ceil((Date.parse(m.expires_at) - now) / 86_400_000);
              return (
                <div key={m.user_id} className="py-3 flex items-center gap-3 flex-wrap">
                  <div className="flex-1 min-w-[10rem]">
                    <b className="block text-sm text-on-surface truncate">{m.name || m.email}</b>
                    <span className="block text-xs text-on-surface-variant truncate">
                      {m.student_id ? `${m.student_id} · ` : ""}
                      {m.name ? `${m.email} · ` : ""}
                      {m.source === "paystack" ? `${m.plan === "yearly" ? "Yearly" : "Monthly"} · paid with Paystack` : m.note || "Given by admin"}
                    </span>
                  </div>
                  <span className={`${pill} ${days <= 7 ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-green-500/15 text-green-700 dark:text-green-400"}`}>
                    {days <= 7 ? `Ends in ${days} day${days === 1 ? "" : "s"}` : `Until ${date(m.expires_at)}`}
                  </span>
                  <button
                    onClick={() => run(`x${m.user_id}`, () => extendProAction(m.user_id, 1))}
                    disabled={!!busy}
                    className="text-xs font-bold text-primary border border-primary/30 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {busy === `x${m.user_id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "+1 month"}
                  </button>
                  <button
                    onClick={() => confirm(`End Pro for ${m.email} now?`) && run(`r${m.user_id}`, () => removeProAction(m.user_id))}
                    disabled={!!busy}
                    className="text-xs font-bold text-on-surface-variant border border-outline-variant/30 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {members !== null && tab === "payments" && (
          <div className="divide-y divide-outline-variant/10">
            {paymentList.length === 0 && <p className="py-4 text-sm text-on-surface-variant">{f ? "No payments match." : "No payments yet."}</p>}
            {paymentList.map((p) => (
              <div key={p.reference} className="py-3 flex items-center gap-3 text-sm">
                <div className="flex-1 min-w-0">
                  <b className="block text-on-surface truncate">{p.email}</b>
                  <span className="block text-xs text-on-surface-variant truncate">{p.student_id ? `${p.student_id} · ` : ""}{p.plan === "yearly" ? "Yearly" : "Monthly"} · {date(p.created_at)} · {p.reference}</span>
                </div>
                <b className="text-on-surface">{naira(p.amount_kobo)}</b>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-headline text-lg font-extrabold text-on-surface">Give Pro to someone</h2>
        <p className="text-sm text-on-surface-variant mt-1">For ambassadors, helpers or anyone who paid another way. It adds on top of any Pro they have.</p>
        <form onSubmit={give} className="mt-4 space-y-3">
          <label className="block">
            <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Their Legal Mouse email or student ID</span>
            <input required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com or LM00001"
              className="w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary" />
          </label>
          <div className="flex gap-3">
            <label className="w-32 block">
              <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Months</span>
              <input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)}
                className="w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary" />
            </label>
            <label className="flex-1 block">
              <span className="block text-xs font-bold text-on-surface-variant mb-1.5">Reason (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ambassador reward"
                className="w-full bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary" />
            </label>
          </div>
          <button disabled={busy === "give"} className="w-full flex items-center justify-center gap-2 bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold text-sm py-3.5 rounded-xl cursor-pointer disabled:opacity-60">
            {busy === "give" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Give Pro
          </button>
          {msg && <p className="text-sm text-green-700 dark:text-green-400">{msg}</p>}
        </form>
      </section>
    </div>
  );
}
