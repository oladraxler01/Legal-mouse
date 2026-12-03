"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Plus, Save, Sparkles, Trash2, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { DEFAULT_CHAPTERS, type Blueprint, type BlueprintChapter, type BlueprintReview } from "@/lib/supervisor";
import type { SvProject } from "@/lib/useSvProject";
import { SectionTitle, SeverityBadge, btn, btnGhost, card, input } from "./ui";

const TEXT_FIELDS: { key: keyof Blueprint; label: string; hint: string; rows: number }[] = [
  { key: "problem", label: "Research problem", hint: "The precise legal problem your project addresses. What is wrong, unclear or inadequate in the law?", rows: 4 },
  { key: "aim", label: "Aim", hint: "One sentence: what the project sets out to achieve.", rows: 2 },
  { key: "scope", label: "Scope", hint: "Jurisdiction, period, laws and institutions covered.", rows: 3 },
  { key: "limitations", label: "Limitations", hint: "What you could not cover and why.", rows: 2 },
  { key: "methodology", label: "Methodology", hint: "Doctrinal, comparative, empirical (qualitative/quantitative) or mixed, and why it suits your questions.", rows: 3 },
  { key: "significance", label: "Significance", hint: "Who benefits from this research and how.", rows: 2 },
];

export default function BlueprintEditor({ project, canEdit, onSaved }: { project: SvProject; canEdit: boolean; onSaved: (p: Partial<SvProject>) => void }) {
  const [bp, setBp] = useState<Blueprint>({
    ...project.blueprint,
    objectives: project.blueprint.objectives?.length ? project.blueprint.objectives : [""],
    questions: project.blueprint.questions?.length ? project.blueprint.questions : [""],
    chapters: project.blueprint.chapters?.length ? project.blueprint.chapters : DEFAULT_CHAPTERS,
  });
  const [review, setReview] = useState<BlueprintReview | null>(project.blueprint_review);
  const [busy, setBusy] = useState<"save" | "check" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const clean = (): Blueprint => ({
    ...bp,
    objectives: (bp.objectives || []).map((s) => s.trim()).filter(Boolean),
    questions: (bp.questions || []).map((s) => s.trim()).filter(Boolean),
    chapters: (bp.chapters || []).filter((c) => c.title.trim()),
  });

  async function save(silent = false) {
    setBusy("save");
    const next = clean();
    const { error } = await createClient().from("sv_projects").update({ blueprint: next }).eq("id", project.id);
    setBusy(null);
    if (error) {
      setMsg({ ok: false, text: `Couldn't save: ${error.message}` });
      return false;
    }
    onSaved({ blueprint: next });
    if (!silent) setMsg({ ok: true, text: "Blueprint saved." });
    return true;
  }

  async function check() {
    if (!(await save(true))) return;
    setBusy("check");
    setMsg(null);
    const res = await fetch("/api/supervisor/blueprint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id }) });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return setMsg({ ok: false, text: body.error || "The check failed." });
    setReview(body.review);
    onSaved({ blueprint_review: body.review });
  }

  const list = (key: "objectives" | "questions", label: string, prefix: string) => (
    <div>
      <p className="text-sm font-bold mb-1.5">{label}</p>
      <div className="space-y-2">
        {(bp[key] || []).map((v, i) => (
          <div key={i} className="flex gap-2 items-start">
            <span className="mt-3 text-xs font-bold text-on-surface-variant w-7 shrink-0">{prefix}{i + 1}</span>
            <textarea rows={2} disabled={!canEdit} value={v} onChange={(e) => setBp({ ...bp, [key]: bp[key]!.map((x, j) => (j === i ? e.target.value : x)) })} className={input} />
            {canEdit && (bp[key] || []).length > 1 && (
              <button type="button" onClick={() => setBp({ ...bp, [key]: bp[key]!.filter((_, j) => j !== i) })} className="mt-2.5 p-1.5 text-on-surface-variant hover:text-red-600" aria-label="Remove">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
      {canEdit && (
        <button type="button" onClick={() => setBp({ ...bp, [key]: [...(bp[key] || []), ""] })} className="mt-2 text-xs font-bold text-primary inline-flex items-center gap-1">
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      )}
    </div>
  );

  const setChapter = (i: number, patch: Partial<BlueprintChapter>) => setBp({ ...bp, chapters: bp.chapters!.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <div className="grid xl:grid-cols-5 gap-6">
      <div className="xl:col-span-3 space-y-5">
        <SectionTitle title="Research blueprint" sub="Every review measures your chapters against this plan, so make it precise." />
        <div className={`${card} space-y-5`}>
          {TEXT_FIELDS.slice(0, 2).map((f) => (
            <div key={f.key}>
              <p className="text-sm font-bold">{f.label}</p>
              <p className="text-xs text-on-surface-variant mb-1.5">{f.hint}</p>
              <textarea rows={f.rows} disabled={!canEdit} value={(bp[f.key] as string) || ""} onChange={(e) => setBp({ ...bp, [f.key]: e.target.value })} className={input} />
            </div>
          ))}
          {list("objectives", "Specific objectives", "O")}
          {list("questions", "Research questions", "Q")}
          {TEXT_FIELDS.slice(2).map((f) => (
            <div key={f.key}>
              <p className="text-sm font-bold">{f.label}</p>
              <p className="text-xs text-on-surface-variant mb-1.5">{f.hint}</p>
              <textarea rows={f.rows} disabled={!canEdit} value={(bp[f.key] as string) || ""} onChange={(e) => setBp({ ...bp, [f.key]: e.target.value })} className={input} />
            </div>
          ))}
        </div>

        <div className={`${card} space-y-3`}>
          <p className="text-sm font-bold">Chapter plan</p>
          {(bp.chapters || []).map((c, i) => (
            <div key={i} className="rounded-xl border border-outline-variant/20 p-3 space-y-2">
              <div className="flex gap-2">
                <input disabled={!canEdit} value={c.title} onChange={(e) => setChapter(i, { title: e.target.value })} className={`${input} font-bold`} />
                {canEdit && bp.chapters!.length > 1 && (
                  <button type="button" onClick={() => setBp({ ...bp, chapters: bp.chapters!.filter((_, j) => j !== i) })} className="p-2 text-on-surface-variant hover:text-red-600" aria-label="Remove chapter">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <textarea rows={2} disabled={!canEdit} value={c.purpose} onChange={(e) => setChapter(i, { purpose: e.target.value })} className={input} placeholder="What job does this chapter do?" />
            </div>
          ))}
          {canEdit && (
            <button type="button" onClick={() => setBp({ ...bp, chapters: [...(bp.chapters || []), { title: `Chapter ${(bp.chapters?.length || 0) + 1}`, purpose: "" }] })} className="text-xs font-bold text-primary inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add chapter
            </button>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-3 items-center">
            <button onClick={() => save()} disabled={!!busy} className={btnGhost}>
              {busy === "save" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
            </button>
            <button onClick={check} disabled={!!busy} className={btn}>
              {busy === "check" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {busy === "check" ? "Checking your blueprint…" : "Save and check coherence"}
            </button>
            {msg && <span className={`text-sm ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</span>}
          </div>
        )}
      </div>

      <div className="xl:col-span-2">
        <div className="xl:sticky xl:top-6 space-y-4">
          <SectionTitle title="Coherence check" sub="Do your problem, objectives, questions, method and chapters line up?" />
          {!review ? (
            <div className={`${card} text-sm text-on-surface-variant`}>Not checked yet. Fill in the problem, objectives and questions, then run the check.</div>
          ) : (
            <>
              <div className={card}>
                <p className={`flex items-center gap-2 font-bold mb-2 ${review.coherent ? "text-green-600" : "text-orange-600"}`}>
                  {review.coherent ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                  {review.coherent ? "Your blueprint holds together" : "Your blueprint needs work"}
                </p>
                <p className="text-sm leading-relaxed">{review.overall}</p>
                <p className="text-xs text-on-surface-variant mt-2">Checked {new Date(review.reviewed_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              {review.issues?.map((i) => (
                <div key={i.id} className={card}>
                  <div className="flex items-center gap-2 mb-1.5"><SeverityBadge s={i.severity} /><span className="text-xs text-on-surface-variant">{i.area}</span></div>
                  <p className="font-bold mb-1">{i.title}</p>
                  <p className="text-sm mb-2">{i.explanation}</p>
                  <p className="text-sm"><b>What to do:</b> {i.fix}</p>
                </div>
              ))}
              {!!review.links?.length && (
                <div className={card}>
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">How your plan connects</p>
                  <ul className="space-y-3 text-sm">
                    {review.links.map((l, n) => (
                      <li key={n}>
                        <p className="font-bold">{l.objective}</p>
                        <p className="text-on-surface-variant">Questions: {l.questions?.length ? l.questions.join("; ") : <span className="text-red-600">none: add a question</span>}</p>
                        <p className="text-on-surface-variant">Answered in: {l.chapters?.length ? l.chapters.join("; ") : <span className="text-red-600">no chapter</span>}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
