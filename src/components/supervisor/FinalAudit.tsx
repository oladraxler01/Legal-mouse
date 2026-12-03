"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, Download, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { AuditItem, AuditResult, AuditRow } from "@/lib/supervisor";
import type { SvProject } from "@/lib/useSvProject";
import { SectionTitle, SeverityBadge, btn, btnGhost, card } from "./ui";

const VERDICT = {
  ready_to_submit: { label: "Ready to submit", tone: "text-green-600 bg-green-500/10" },
  minor_fixes: { label: "Minor fixes needed", tone: "text-amber-700 bg-amber-500/10" },
  major_fixes: { label: "Major fixes needed", tone: "text-red-600 bg-red-500/10" },
} as const;

const STATUS_ICON = {
  pass: <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />,
  fail: <XCircle className="w-4 h-4 text-red-600 shrink-0" />,
  check: <CircleHelp className="w-4 h-4 text-amber-600 shrink-0" />,
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** Opens a clean, printable submission checklist (the browser's Print → Save as PDF downloads it). */
function printChecklist(project: SvProject, r: AuditResult, when: string) {
  const groups = r.items.reduce<Record<string, AuditItem[]>>((acc, i) => ((acc[i.area] ||= []).push(i), acc), {});
  const mark = { pass: "✔", fail: "✘", check: "?" } as const;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Submission checklist - ${esc(project.title)}</title>
<style>body{font-family:Georgia,'Times New Roman',serif;max-width:760px;margin:32px auto;padding:0 24px;color:#111;line-height:1.45}
h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;border-bottom:1px solid #ccc;padding-bottom:4px;text-transform:uppercase;letter-spacing:.06em}
.meta{color:#555;font-size:13px}.box{border:1px solid #ccc;border-radius:8px;padding:12px 14px;margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:13px}td{border-bottom:1px solid #eee;padding:6px 4px;vertical-align:top}
td.m{width:22px;font-weight:bold}.pass{color:#15803d}.fail{color:#b91c1c}.check{color:#b45309}.note{color:#555}
ol{font-size:13px;padding-left:20px}@media print{body{margin:0}}</style></head><body>
<h1>Submission checklist</h1>
<p class="meta">${esc(project.title)}<br>${esc([project.institution, project.level].filter(Boolean).join(" · "))}<br>Final Audit by Legal Mouse, ${esc(when)}</p>
<div class="box"><b>Readiness: ${r.readiness}/100. ${esc(VERDICT[r.verdict].label)}.</b><br>${esc(r.summary)}</div>
${r.top_fixes.length ? `<h2>Fix first</h2><ol>${r.top_fixes.map((f) => `<li>${esc(f)}</li>`).join("")}</ol>` : ""}
${Object.entries(groups)
  .map(([area, items]) => `<h2>${esc(area)}</h2><table>${items.map((i) => `<tr><td class="m ${i.status}">${mark[i.status]}</td><td><b>${esc(i.item)}</b>${i.note ? `<br><span class="note">${esc(i.note)}</span>` : ""}</td></tr>`).join("")}</table>`)
  .join("")}
<p class="meta" style="margin-top:24px">✔ passed · ✘ needs fixing · ? check by hand (could not be confirmed from the text, e.g. margins and page count). Citations marked "check" should be confirmed against the primary source.</p>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return alert("Allow pop-ups for Legal Mouse to download the checklist.");
  w.document.write(html);
  w.document.close();
}

export default function FinalAudit({ project, isOwner, hasChapters }: { project: SvProject; isOwner: boolean; hasChapters: boolean }) {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [filter, setFilter] = useState<"all" | "fail" | "check">("all");

  const load = useCallback(async () => {
    const { data } = await createClient().from("sv_audits").select("*").eq("project_id", project.id).order("created_at", { ascending: false }).limit(20);
    setRows((data as AuditRow[]) || []);
  }, [project.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
  }, [load]);

  const running = rows?.some((r) => r.status === "running");
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [running, load]);

  async function run() {
    setStarting(true);
    setErr(null);
    setSelected(null);
    const req = fetch("/api/supervisor/audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id }) });
    // Give the server a moment to record the run, then poll.
    setTimeout(load, 1500);
    const res = await req;
    const body = await res.json().catch(() => ({}));
    setStarting(false);
    if (!res.ok) setErr(body.error || "The audit failed.");
    load();
  }

  const current = rows?.find((r) => (selected ? r.id === selected : r.status === "done")) || null;
  const r = current?.result;
  const visible = r ? r.items.filter((i) => filter === "all" || i.status === filter) : [];
  const count = (s: string) => r?.items.filter((i) => i.status === s).length || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle title="Final Audit" sub="A check of your whole project as one document before you submit: structure, consistency across chapters, objectives answered, NALT citations, bibliography, and your supervisor's and faculty's rules." />
        <div className="flex gap-2">
          {r && current && (
            <button onClick={() => printChecklist(project, r, new Date(current.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))} className={btnGhost}>
              <Download className="w-4 h-4" /> Download checklist
            </button>
          )}
          {isOwner && (
            <button onClick={run} disabled={starting || running || !hasChapters} className={btn}>
              {starting || running ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} {starting || running ? "Auditing your project…" : rows?.length ? "Run a new audit" : "Run the Final Audit"}
            </button>
          )}
        </div>
      </div>
      {!hasChapters && <p className="text-sm text-on-surface-variant">Submit your chapters first. The audit reads the latest version of each one.</p>}
      {(starting || running) && <p className="text-sm text-on-surface-variant">This reads your whole project and takes two to four minutes. You can leave this tab and come back.</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}

      {r && (
        <>
          <div className={`${card} flex flex-wrap items-center gap-6`}>
            <div className="text-center">
              <p className={`font-headline text-5xl font-bold ${r.readiness >= 75 ? "text-green-600" : r.readiness >= 50 ? "text-amber-600" : "text-red-600"}`}>{r.readiness}</p>
              <p className="text-xs text-on-surface-variant">readiness</p>
            </div>
            <div className="flex-1 min-w-[14rem]">
              <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-2 ${VERDICT[r.verdict].tone}`}>{VERDICT[r.verdict].label}</span>
              <p className="text-sm">{r.summary}</p>
              {r.missing_chapters.length > 0 && <p className="text-sm text-red-600 mt-2">Not yet submitted: {r.missing_chapters.join(", ")}.</p>}
            </div>
          </div>

          {r.top_fixes.length > 0 && (
            <div className={card}>
              <p className="font-bold mb-2">Fix these first</p>
              <ol className="list-decimal pl-5 space-y-1.5 text-sm">{r.top_fixes.map((f) => <li key={f}>{f}</li>)}</ol>
            </div>
          )}

          <div className="grid xl:grid-cols-2 gap-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="font-bold">Submission checklist</p>
                <div className="flex gap-1.5">
                  {(["all", "fail", "check"] as const).map((f) => (
                    <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${filter === f ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}>
                      {f === "all" ? `All (${r.items.length})` : f === "fail" ? `To fix (${count("fail")})` : `Check by hand (${count("check")})`}
                    </button>
                  ))}
                </div>
              </div>
              <div className={`${card} !p-0 divide-y divide-outline-variant/15`}>
                {visible.map((i, n) => (
                  <div key={n} className="flex gap-3 p-3.5">
                    {STATUS_ICON[i.status]}
                    <div className="text-sm">
                      <p className="font-bold">{i.item}</p>
                      <p className="text-on-surface-variant">{i.note}</p>
                      <p className="text-[11px] text-on-surface-variant mt-0.5">{i.area}{i.chapter ? ` · ${i.chapter}` : ""}</p>
                    </div>
                  </div>
                ))}
                {visible.length === 0 && <p className="p-4 text-sm text-on-surface-variant">Nothing in this filter.</p>}
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <p className="font-bold mb-3">Objectives and research questions</p>
                <div className="space-y-2">
                  {r.objectives_coverage.map((o, n) => (
                    <div key={n} className={`${card} !p-3.5 text-sm`}>
                      <p className="flex gap-2">
                        {o.status === "answered" ? STATUS_ICON.pass : o.status === "partly" ? STATUS_ICON.check : STATUS_ICON.fail}
                        <span><b>{o.objective}</b><span className="block text-on-surface-variant">{o.status === "not_answered" ? "Not answered anywhere in the project." : `${o.status === "partly" ? "Partly answered" : "Answered"} in ${o.answered_in.join(", ") || "-"}.`}</span></span>
                      </p>
                    </div>
                  ))}
                  {r.objectives_coverage.length === 0 && <p className="text-sm text-on-surface-variant">Add objectives to your blueprint to have them traced.</p>}
                </div>
              </div>
              <div>
                <p className="font-bold mb-3">Consistency across chapters</p>
                <div className="space-y-2">
                  {r.consistency.map((c, n) => (
                    <div key={n} className={`${card} !p-4 text-sm`}>
                      <div className="flex flex-wrap items-center gap-2 mb-1"><SeverityBadge s={c.severity} /><span className="text-xs text-on-surface-variant">{c.chapters.join(", ")}</span></div>
                      <p className="font-bold">{c.title}</p>
                      <p className="text-on-surface-variant">{c.explanation}</p>
                      <p className="mt-1"><b>Fix:</b> {c.fix}</p>
                    </div>
                  ))}
                  {r.consistency.length === 0 && <p className="text-sm text-on-surface-variant flex gap-2"><CheckCircle2 className="w-4 h-4 text-green-600" /> No cross-chapter inconsistencies found.</p>}
                </div>
              </div>
            </div>
          </div>
          <p className="text-xs text-on-surface-variant flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Items marked &ldquo;check by hand&rdquo; couldn&apos;t be confirmed from the text (such as margins and page count). Confirm every authority against the primary source before you submit.</p>
        </>
      )}

      {rows && rows.length > 1 && (
        <div>
          <p className="font-bold mb-2 text-sm">Earlier audits</p>
          <div className="flex flex-wrap gap-2">
            {rows.map((a) => (
              <button key={a.id} onClick={() => a.status === "done" && setSelected(a.id)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${current?.id === a.id ? "bg-primary text-on-primary" : "bg-surface-container"}`}>
                {new Date(a.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })} · {a.status === "done" ? `${a.result?.readiness}/100` : a.status}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
