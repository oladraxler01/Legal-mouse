"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Download, Loader2, Mail, Phone, Search, Trash2 } from "lucide-react";
import { deleteWaitlistAction, listWaitlistAction, markWaitlistInvitedAction, type WaitlistEntry } from "@/app/actions/admin";

const ROLE_LABEL: Record<string, string> = { student: "Student", lecturer: "Lecturer", lawyer: "Lawyer", other: "Other" };
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function toCsv(rows: WaitlistEntry[]) {
  const cols = ["full_name", "email", "phone", "role", "institution", "level", "interests", "heard_from", "invited_at", "created_at"] as const;
  const esc = (v: unknown) => `"${String(Array.isArray(v) ? v.join("; ") : v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

/** Admin: everyone on the waitlist, with search, filters, CSV export and invite tracking. */
export default function WaitlistManager() {
  const [rows, setRows] = useState<WaitlistEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState<"all" | "waiting" | "invited">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    listWaitlistAction().then((r) => {
      setRows(r.rows);
      setErr(r.error || null);
    });
  }, []);

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter(
      (r) =>
        (role === "all" || r.role === role) &&
        (status === "all" || (status === "invited" ? !!r.invited_at : !r.invited_at)) &&
        (!s || [r.full_name, r.email, r.institution, r.phone, r.level].some((v) => v?.toLowerCase().includes(s)))
    );
  }, [rows, q, role, status]);

  const total = rows?.length || 0;
  const thisWeek = (rows || []).filter((r) => now - new Date(r.created_at).getTime() < 7 * 86400_000).length;
  const byRole = (k: string) => (rows || []).filter((r) => r.role === k).length;

  function download() {
    const blob = new Blob([toCsv(visible)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `legal-mouse-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function setInvited(r: WaitlistEntry, invited: boolean) {
    setBusy(r.id);
    const res = await markWaitlistInvitedAction([r.id], invited);
    setBusy(null);
    if (!res.success) return setErr(res.error || "Couldn't update.");
    setRows((cur) => (cur || []).map((x) => (x.id === r.id ? { ...x, invited_at: invited ? new Date().toISOString() : null } : x)));
  }

  async function remove(r: WaitlistEntry) {
    if (!confirm(`Remove ${r.full_name} (${r.email}) from the waitlist?`)) return;
    setBusy(r.id);
    const res = await deleteWaitlistAction(r.id);
    setBusy(null);
    if (!res.success) return setErr(res.error || "Couldn't delete.");
    setRows((cur) => (cur || []).filter((x) => x.id !== r.id));
  }

  return (
    <div className="max-w-6xl space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-bold text-on-surface mb-1">Waitlist</h2>
          <p className="text-sm text-on-surface-variant">Everyone who signed up at legal-mouse.vercel.app/waitlist.</p>
        </div>
        <button onClick={download} disabled={!visible.length} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold disabled:opacity-50">
          <Download className="w-4 h-4" /> Download CSV ({visible.length})
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          ["Total", total],
          ["This week", thisWeek],
          ["Students", byRole("student")],
          ["Lecturers", byRole("lecturer")],
          ["Invited", (rows || []).filter((r) => r.invited_at).length],
        ].map(([label, n]) => (
          <div key={label as string} className="rounded-2xl border border-outline-variant/20 bg-surface-container p-4">
            <p className="text-xs text-on-surface-variant font-bold uppercase tracking-wider">{label}</p>
            <p className="font-headline text-3xl font-bold text-on-surface">{(n as number).toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex-1 min-w-[14rem] flex items-center gap-2 rounded-xl bg-surface-container-low border border-outline-variant/30 px-3">
          <Search className="w-4 h-4 text-on-surface-variant" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, school, phone" className="flex-1 bg-transparent py-2.5 text-sm outline-none text-on-surface" />
        </div>
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface">
          <option value="all">Everyone</option>
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}s</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface">
          <option value="all">Any status</option>
          <option value="waiting">Not invited yet</option>
          <option value="invited">Invited</option>
        </select>
      </div>

      {err && <p className="rounded-xl px-4 py-3 text-sm bg-red-500/10 text-red-600">{err}</p>}
      {rows === null ? (
        <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-on-surface-variant text-sm">{total ? "No one matches these filters." : "No sign-ups yet."}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-sm">
            <thead className="bg-surface-container text-left text-xs uppercase tracking-wider text-on-surface-variant">
              <tr>
                <th className="p-3">Person</th>
                <th className="p-3">Contact</th>
                <th className="p-3">School / level</th>
                <th className="p-3">Interested in</th>
                <th className="p-3">Joined</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-t border-outline-variant/15 align-top">
                  <td className="p-3">
                    <p className="font-bold text-on-surface">{r.full_name}</p>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">{ROLE_LABEL[r.role] || r.role}</span>
                  </td>
                  <td className="p-3 text-xs space-y-1">
                    <a href={`mailto:${r.email}`} className="flex items-center gap-1 text-on-surface hover:text-primary"><Mail className="w-3 h-3" /> {r.email}</a>
                    {r.phone && <a href={`https://wa.me/${r.phone.replace(/\D/g, "").replace(/^0/, "234")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-on-surface-variant hover:text-primary"><Phone className="w-3 h-3" /> {r.phone}</a>}
                  </td>
                  <td className="p-3 text-xs">
                    <p className="text-on-surface">{r.institution || "-"}</p>
                    <p className="text-on-surface-variant">{r.level}</p>
                  </td>
                  <td className="p-3 text-xs text-on-surface-variant max-w-[14rem]">
                    {r.interests?.join(", ") || "-"}
                    {r.heard_from && <p className="mt-1">Heard via {r.heard_from}</p>}
                  </td>
                  <td className="p-3 text-xs text-on-surface-variant whitespace-nowrap">{fmt(r.created_at)}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button onClick={() => setInvited(r, !r.invited_at)} disabled={busy === r.id} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold mr-1 disabled:opacity-50 ${r.invited_at ? "bg-green-500/10 text-green-700" : "bg-surface-container-high text-on-surface"}`} title={r.invited_at ? `Invited ${fmt(r.invited_at)} (click to undo)` : "Mark as invited"}>
                      <Check className="w-3.5 h-3.5" /> {r.invited_at ? "Invited" : "Mark invited"}
                    </button>
                    <button onClick={() => remove(r)} disabled={busy === r.id} className="p-1.5 text-on-surface-variant hover:text-red-600 disabled:opacity-50" aria-label="Remove">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
