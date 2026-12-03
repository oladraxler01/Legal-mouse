"use client";

import { useEffect, useState } from "react";
import { Check, Gift, Loader2, Mail, X } from "lucide-react";
import { grantSvAccessAction, listSupervisorRequestsAction, reviewSupervisorAction, type SupervisorRequest } from "@/app/actions/admin";
import SvAccessManager from "./SvAccessManager";

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });

/** Admin: verify lecturers before they can supervise students' projects. */
export default function SupervisorsReview() {
  const [rows, setRows] = useState<SupervisorRequest[] | null>(null);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    listSupervisorRequestsAction().then(setRows);
  }, []);

  async function decide(r: SupervisorRequest, d: "approved" | "rejected") {
    setBusy(r.user_id);
    const res = await reviewSupervisorAction(r.user_id, d);
    setBusy(null);
    setMsg(res.success ? `${r.full_name} ${d === "approved" ? "approved" : "rejected"}.` : res.error || "That didn't work.");
    if (res.success) setRows((cur) => (cur || []).map((x) => (x.user_id === r.user_id ? { ...x, status: d } : x)));
  }

  async function gift(r: SupervisorRequest) {
    if (!confirm(`Give ${r.full_name} 12 months of supervisor access for free?`)) return;
    setBusy(r.user_id);
    const res = await grantSvAccessAction({ userId: r.user_id, kind: "supervisor", months: 12, note: "Free access from admin" });
    setBusy(null);
    setMsg(res.success ? `${r.full_name} has supervisor access until ${fmt(res.expires!)}.` : res.error || "That didn't work.");
    if (res.success) setRows((cur) => (cur || []).map((x) => (x.user_id === r.user_id ? { ...x, access_until: res.expires! } : x)));
  }

  const visible = (rows || []).filter((r) => r.status === filter);
  const count = (s: string) => (rows || []).filter((r) => r.status === s).length;

  return (
    <div className="max-w-5xl space-y-6 animate-in fade-in duration-300">
      <div>
        <h2 className="font-headline text-2xl font-bold text-on-surface mb-1">Project supervisors</h2>
        <p className="text-sm text-on-surface-variant">Lecturers who asked to supervise students&apos; projects. Check the name, university and email before approving: approved supervisors can read the projects of students who invite them.</p>
      </div>
      {msg && <p className="rounded-xl px-4 py-3 text-sm bg-primary/10 text-primary font-medium">{msg}</p>}
      <div className="flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`px-4 py-2 rounded-full text-xs font-bold capitalize ${filter === s ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}>
            {s} ({count(s)})
          </button>
        ))}
      </div>
      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-on-surface-variant">Nothing here.</p>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div key={r.user_id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container p-4">
              <div className="flex-1 min-w-[16rem]">
                <p className="font-bold text-on-surface">{[r.title, r.full_name].filter(Boolean).join(" ")}</p>
                <p className="text-sm text-on-surface-variant">{[r.department, r.institution].filter(Boolean).join(", ")}</p>
                <p className="text-xs text-on-surface-variant flex flex-wrap gap-x-4 mt-1">
                  {r.staff_email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> Staff: {r.staff_email}</span>}
                  {r.account_email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> Account: {r.account_email}</span>}
                  <span>Requested {new Date(r.requested_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
                </p>
                {r.status === "approved" && (
                  <p className="text-xs font-bold mt-1">
                    Subscription: {r.access_until && new Date(r.access_until) > new Date() ? <span className="text-green-600">active until {fmt(r.access_until)}</span> : <span className="text-amber-600">not active</span>}
                  </p>
                )}
              </div>
              {r.status === "approved" && (
                <button onClick={() => gift(r)} disabled={busy === r.user_id} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-primary text-sm font-bold disabled:opacity-50">
                  <Gift className="w-4 h-4" /> Give 12 months
                </button>
              )}
              {r.status !== "approved" && (
                <button onClick={() => decide(r, "approved")} disabled={busy === r.user_id} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-bold disabled:opacity-50">
                  {busy === r.user_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Approve
                </button>
              )}
              {r.status !== "rejected" && (
                <button onClick={() => decide(r, "rejected")} disabled={busy === r.user_id} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-red-600 text-sm font-bold disabled:opacity-50">
                  <X className="w-4 h-4" /> {r.status === "approved" ? "Revoke" : "Reject"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <SvAccessManager />
    </div>
  );
}
