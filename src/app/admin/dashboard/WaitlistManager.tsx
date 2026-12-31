"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Download, Link2, Loader2, Mail, Phone, Search, Send, Trash2, UserPlus, X } from "lucide-react";
import { deleteWaitlistAction, emailStatusAction, inviteByEmailAction, sendTestEmailAction, listWaitlistAction, markWaitlistInvitedAction, sendWaitlistInvitesAction, type WaitlistEntry } from "@/app/actions/admin";
import type { InviteResult } from "@/lib/waitlistInvites";

const ROLE_LABEL: Record<string, string> = { student: "Student", lecturer: "Lecturer", lawyer: "Lawyer", other: "Other" };
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function toCsv(rows: WaitlistEntry[]) {
  const cols = ["full_name", "email", "phone", "role", "institution", "level", "interests", "heard_from", "ref_code", "referred_by", "invited_at", "created_at"] as const;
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
  const [notice, setNotice] = useState<InviteResult | null>(null);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [mail, setMail] = useState<Awaited<ReturnType<typeof emailStatusAction>>>(null);
  const [testTo, setTestTo] = useState("");
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  function reload() {
    return listWaitlistAction().then((r) => {
      setRows(r.rows);
      setErr(r.error || null);
    });
  }

  useEffect(() => {
    reload();
    emailStatusAction().then(setMail);
  }, []);

  // Bring the result into view, so it isn't missed on a phone.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [notice]);

  async function copyLink(r: WaitlistEntry) {
    if (!r.invite_token) return;
    await navigator.clipboard.writeText(`${window.location.origin}/install?invite=${r.invite_token}${r.ref_code ? `&ref=${r.ref_code}` : ""}`);
    setCopied(r.id);
    setTimeout(() => setCopied((c) => (c === r.id ? null : c)), 2000);
  }

  async function sendTest(e: React.FormEvent) {
    e.preventDefault();
    setBusy("test");
    setTest(null);
    const res = await sendTestEmailAction(testTo);
    setBusy(null);
    setTest(res.success ? { ok: true, msg: `Sent to ${testTo.trim()}. If it isn't in the inbox within a minute, check Spam and Promotions.` } : { ok: false, msg: res.error || "Couldn't send." });
  }

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter(
      (r) =>
        (role === "all" || r.role === role) &&
        (status === "all" || (status === "invited" ? !!r.invited_at : !r.invited_at)) &&
        (!s || [r.full_name, r.email, r.institution, r.phone, r.level, r.ref_code, r.referred_by].some((v) => v?.toLowerCase().includes(s)))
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

  function applyInvite(ids: string[], res: InviteResult) {
    setNotice(res);
    if (!res.success) return setErr(res.error || "Couldn't send the invite.");
    setErr(null);
    setRows((cur) => (cur || []).map((x) => (ids.includes(x.id) ? { ...x, invited_at: res.invitedAt || new Date().toISOString() } : x)));
    reload(); // picks up the new sign-up links for "Copy link"
  }

  async function sendInvites(list: WaitlistEntry[]) {
    if (!list.length) return;
    if (list.length > 1 && !confirm(`Email a personal sign-up link to ${list.length} people?`)) return;
    setBusy(list.length === 1 ? list[0].id : "bulk");
    const ids = list.map((r) => r.id);
    const res = await sendWaitlistInvitesAction(ids);
    setBusy(null);
    applyInvite(ids, res);
  }

  async function inviteNew(e: React.FormEvent) {
    e.preventDefault();
    setBusy("new");
    const res = await inviteByEmailAction(newName, newEmail);
    setBusy(null);
    setNotice(res);
    if (!res.success) return setErr(res.error || "Couldn't send the invite.");
    setErr(null);
    setNewName("");
    setNewEmail("");
    if (res.entry) setRows((cur) => [res.entry!, ...(cur || []).filter((x) => x.id !== res.entry!.id)]);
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
          <p className="text-sm text-on-surface-variant">Everyone who signed up on the waitlist page.</p>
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

      {mail && (
        <div className={`rounded-2xl border p-4 space-y-3 ${mail.configured ? "border-outline-variant/20 bg-surface-container" : "border-amber-500/40 bg-amber-500/10"}`}>
          <div className="flex items-start gap-2">
            {mail.configured ? <Mail className="w-4 h-4 mt-0.5 text-primary shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />}
            <div className="text-sm">
              {mail.configured ? (
                <p className="text-on-surface"><span className="font-bold">Email is set up</span> via {mail.via}, sending as {mail.from}.</p>
              ) : (
                <p className="text-on-surface">
                  <span className="font-bold">Invite emails can&apos;t be sent yet.</span> In Vercel → Settings → Environment Variables, add {mail.missing.join(" and ")}, then redeploy. Until then, use <span className="font-bold">Copy link</span> on each invited person and send it by WhatsApp.
                </p>
              )}
              <p className="text-xs text-on-surface-variant">Not sure it works? Send yourself a test. Invites from Gmail often land in Spam or Promotions, so ask people to check there.</p>
            </div>
          </div>
          <form onSubmit={sendTest} className="flex flex-wrap gap-2">
            <input value={testTo} onChange={(e) => setTestTo(e.target.value)} type="email" required placeholder="Your email" className="flex-1 min-w-[12rem] rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2 text-sm text-on-surface" />
            <button disabled={!!busy} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-primary text-primary text-sm font-bold disabled:opacity-50">
              {busy === "test" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send test email
            </button>
          </form>
          {test && <p className={`text-sm rounded-lg px-3 py-2 ${test.ok ? "bg-green-500/10 text-green-800 dark:text-green-300" : "bg-red-500/10 text-red-700 dark:text-red-300"}`}>{test.ok ? "✓ " : "✗ "}{test.msg}</p>}
        </div>
      )}

      <form onSubmit={inviteNew} className="rounded-2xl border border-outline-variant/20 bg-surface-container p-4 flex flex-wrap items-end gap-2">
        <div className="w-full">
          <p className="font-bold text-on-surface flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" /> Invite someone directly</p>
          <p className="text-xs text-on-surface-variant">Sign-up is invite-only. Use this for team members and testers who aren&apos;t on the waitlist. They get the &ldquo;Your access is ready&rdquo; email.</p>
        </div>
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" required className="flex-1 min-w-[10rem] rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface" />
        <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" type="email" required className="flex-1 min-w-[12rem] rounded-xl bg-surface-container-low border border-outline-variant/30 px-3 py-2.5 text-sm text-on-surface" />
        <button disabled={!!busy} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold disabled:opacity-50">
          {busy === "new" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send invite
        </button>
      </form>

      {notice?.success && (
        <div ref={noticeRef} className="scroll-mt-24 rounded-xl px-4 py-3 text-sm bg-green-500/10 text-green-800 dark:text-green-300 space-y-2">
          <div className="flex justify-between gap-2">
            <p>
              {notice.emailed === notice.invited ? `✓ Invite emailed to ${notice.invited === 1 ? "them" : `all ${notice.invited}`}. Ask them to check Spam/Promotions if it isn't in their inbox.` : `Invited ${notice.invited}. Emailed ${notice.emailed}.`}
              {notice.links.length > 0 && " Some emails didn't send. Copy these links and send them by WhatsApp instead:"}
            </p>
            <button onClick={() => setNotice(null)} aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
          {notice.links.map((l) => (
            <div key={l.email} className="flex items-center gap-2 text-xs">
              <span className="font-bold">{l.email}</span>
              <code className="flex-1 truncate bg-white/50 dark:bg-black/20 rounded px-2 py-1">{l.link}</code>
              <button onClick={() => navigator.clipboard.writeText(l.link)} className="p-1 hover:text-primary" aria-label="Copy link"><Copy className="w-3.5 h-3.5" /></button>
            </div>
          ))}
          {notice.links[0]?.error && <p className="text-xs opacity-80">Email error: {notice.links[0].error}</p>}
        </div>
      )}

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
        {(() => {
          const pending = visible.filter((r) => !r.invited_at).slice(0, 50);
          return (
            <button onClick={() => sendInvites(pending)} disabled={!!busy || !pending.length} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary text-primary text-sm font-bold disabled:opacity-40" title="Emails the first 50 people shown who haven't been invited">
              {busy === "bulk" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Invite {pending.length} not yet invited
            </button>
          );
        })()}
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
                    {r.ref_code && (
                      <p className="mt-1.5 text-[11px] text-on-surface-variant">
                        Referred by <b className="text-amber-700">{r.referred_by || "ambassador"}</b> <span className="font-mono">({r.ref_code})</span>
                      </p>
                    )}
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
                    <button onClick={() => sendInvites([r])} disabled={!!busy} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold mr-1 disabled:opacity-50 ${r.invited_at ? "bg-green-500/10 text-green-700" : "bg-primary text-on-primary"}`} title={r.invited_at ? `Invited ${fmt(r.invited_at)}. Click to email the link again.` : "Email them a personal sign-up link"}>
                      {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : r.invited_at ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                      {r.invited_at ? "Invited · resend" : "Send invite"}
                    </button>
                    {r.invited_at && r.invite_token && (
                      <button onClick={() => copyLink(r)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold mr-1 bg-surface-container-high text-on-surface hover:text-primary" title="Copy their personal sign-up link to send by WhatsApp">
                        {copied === r.id ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                        {copied === r.id ? "Copied" : "Copy link"}
                      </button>
                    )}
                    {r.invited_at && (
                      <button onClick={() => confirm(`Cancel ${r.full_name}'s invite? Their sign-up link will stop working.`) && setInvited(r, false)} disabled={!!busy} className="p-1.5 text-on-surface-variant hover:text-amber-600 disabled:opacity-50" title="Cancel invite" aria-label="Cancel invite">
                        <X className="w-4 h-4" />
                      </button>
                    )}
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
