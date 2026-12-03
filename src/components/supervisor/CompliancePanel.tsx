"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Save, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { naltFor } from "@/lib/naltRules";
import { NALT_EDITIONS } from "@/lib/supervisor";
import type { SvProject, SvSubmission } from "@/lib/useSvProject";
import { latestPerChapter } from "./Overview";
import PresetPicker, { appendRules } from "./PresetPicker";
import { SectionTitle, SeverityBadge, btn, card, input } from "./ui";

export default function CompliancePanel({ project, submissions, isOwner, isSupervisor, hasSupervisor, onSaved }: { project: SvProject; submissions: SvSubmission[]; isOwner: boolean; isSupervisor: boolean; hasSupervisor: boolean; onSaved: (p: Partial<SvProject>) => void }) {
  const [edition, setEdition] = useState(project.nalt_edition);
  const [rules, setRules] = useState(project.faculty_rules || "");
  const [instr, setInstr] = useState(project.supervisor_instructions || "");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ed = naltFor(edition);
  const studentMayEditInstructions = isOwner && !hasSupervisor;

  const complianceIssues = [...latestPerChapter(submissions).values()].flatMap((s) =>
    (s.review?.issues || []).filter((i) => i.area === "nalt" || i.source === "NALT" || i.source === "Faculty" || i.source === "Supervisor").map((i) => ({ ...i, chapter: s.label }))
  );

  async function saveStudent() {
    setBusy("student");
    const patch: Partial<SvProject> = { nalt_edition: edition, faculty_rules: rules.trim() || null };
    if (studentMayEditInstructions) patch.supervisor_instructions = instr.trim() || null;
    const { error } = await createClient().from("sv_projects").update(patch).eq("id", project.id);
    setBusy(null);
    if (error) return setMsg({ ok: false, text: error.message });
    onSaved(patch);
    setMsg({ ok: true, text: "Saved. The next review will use these rules." });
  }

  async function saveInstructions() {
    setBusy("sup");
    const { error } = await createClient().rpc("set_supervisor_instructions", { p_project: project.id, p_text: instr.trim() });
    setBusy(null);
    if (error) return setMsg({ ok: false, text: error.message });
    onSaved({ supervisor_instructions: instr.trim() || null });
    setMsg({ ok: true, text: "Instructions updated. The AI will check the student's next drafts against them." });
  }

  return (
    <div className="grid xl:grid-cols-2 gap-6">
      <div className="space-y-5">
        <SectionTitle title="NALT Compliance Centre" sub="Each correction says whether it comes from the NALT guide, your faculty or your supervisor." />
        <div className={`${card} space-y-3`}>
          <p className="text-sm font-bold">Citation guide</p>
          <select disabled={!isOwner} value={edition} onChange={(e) => setEdition(e.target.value)} className={input}>
            {NALT_EDITIONS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
          {!ed.validated && (
            <p className="text-xs rounded-xl bg-amber-500/10 text-amber-700 p-3 flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{ed.note} Legal Mouse flags inconsistent and incomplete citations, but exact NALT formats are marked &ldquo;not verified&rdquo; until the official text is loaded.</span>
            </p>
          )}
          <p className="text-sm font-bold pt-2">What gets checked</p>
          <ul className="space-y-2">
            {ed.rules.map((r) => (
              <li key={r.id} className="text-sm"><b>{r.area}.</b> <span className="text-on-surface-variant">{r.check}</span></li>
            ))}
          </ul>
        </div>

        <div className={`${card} space-y-3`}>
          <p className="text-sm font-bold">Faculty / university rules</p>
          <textarea rows={6} disabled={!isOwner} value={rules} onChange={(e) => setRules(e.target.value)} className={input} placeholder="Word limit, chapters, font, spacing, margins, preliminary pages…" />
          {isOwner && (
            <PresetPicker
              onPick={(p) => {
                setRules((cur) => appendRules(cur, p));
                if (p.nalt_edition) setEdition(p.nalt_edition);
                setMsg({ ok: true, text: `Added "${p.label}". Press Save rules to keep it.` });
              }}
            />
          )}
          <p className="text-sm font-bold">Supervisor&apos;s instructions</p>
          <textarea rows={4} disabled={!(studentMayEditInstructions || isSupervisor)} value={instr} onChange={(e) => setInstr(e.target.value)} className={input} />
          {isOwner && hasSupervisor && <p className="text-xs text-on-surface-variant">Your supervisor manages these instructions now.</p>}
          <div className="flex flex-wrap items-center gap-3">
            {isOwner && (
              <button onClick={saveStudent} disabled={!!busy} className={btn}>{busy === "student" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save rules</button>
            )}
            {isSupervisor && (
              <button onClick={saveInstructions} disabled={!!busy} className={btn}>{busy === "sup" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save my instructions</button>
            )}
            {msg && <span className={`text-sm ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</span>}
          </div>
        </div>
      </div>

      <div>
        <SectionTitle title="Citation & formatting issues" sub="From the latest version of each chapter." />
        {complianceIssues.length === 0 ? (
          <div className={`${card} text-sm text-on-surface-variant flex gap-2`}><ShieldCheck className="w-5 h-5 text-primary shrink-0" /> No compliance issues in your latest reviews yet. Submit a chapter to get a citation audit.</div>
        ) : (
          <div className="space-y-3">
            {complianceIssues.map((i, n) => (
              <div key={n} className={card}>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <SeverityBadge s={i.severity} />
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-container-high">Source: {i.source || "NALT"}</span>
                  <span className="text-xs text-on-surface-variant">{i.chapter}</span>
                </div>
                <p className="font-bold text-sm mb-1">{i.title}</p>
                <p className="text-sm">{i.fix}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
