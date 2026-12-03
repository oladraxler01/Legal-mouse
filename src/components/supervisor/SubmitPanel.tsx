"use client";

import { useState } from "react";
import { FileText, Loader2, Send, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { DEFAULT_CHAPTERS, MAX_SUBMISSION_CHARS, chapterLabel, toParagraphs } from "@/lib/supervisor";
import type { SvProject, SvSubmission } from "@/lib/useSvProject";
import { SectionTitle, btn, card, input } from "./ui";

export default function SubmitPanel({ project, submissions, onSubmitted }: { project: SvProject; submissions: SvSubmission[]; onSubmitted: (id: string) => void }) {
  const chapters = project.blueprint.chapters?.length ? project.blueprint.chapters : DEFAULT_CHAPTERS;
  const [chapter, setChapter] = useState(0);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<"idle" | "reading" | "saving" | "reviewing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const versions = submissions.filter((s) => s.chapter_index === chapter);
  const nextVersion = versions.reduce((m, s) => Math.max(m, s.version), 0) + 1;
  const paragraphs = toParagraphs(text).length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  async function readFile(file: File) {
    setPhase("reading");
    setError(null);
    setWarning(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/supervisor/extract", { method: "POST", body: fd });
    const body = await res.json().catch(() => ({}));
    setPhase("idle");
    if (!res.ok) return setError(body.error || "Couldn't read that file.");
    setText(body.text);
    setFileName(file.name);
    if (body.truncated) setWarning("This file is very long, so only the first part was loaded. Submit one chapter at a time.");
  }

  async function submit() {
    if (words < 150) return setError("Add the full chapter text (at least 150 words) before submitting.");
    setError(null);
    setPhase("saving");
    const supabase = createClient();
    const id = crypto.randomUUID();
    const { error } = await supabase.from("sv_submissions").insert({
      id,
      project_id: project.id,
      chapter_index: chapter,
      label: chapterLabel(chapter, chapters),
      version: nextVersion,
      content: text.slice(0, MAX_SUBMISSION_CHARS),
      file_name: fileName,
      note: note.trim() || null,
    });
    if (error) {
      setPhase("idle");
      return setError(
        /row-level security/i.test(error.message)
          ? "Your Project Supervisor access has expired. Renew it on the Project Supervisor home page to submit new chapters."
          : `Couldn't submit: ${error.message}`
      );
    }
    setPhase("reviewing");
    // Start the review; the Reviews tab shows progress and the report when it's ready.
    fetch("/api/supervisor/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionId: id }) }).catch(() => {});
    setText("");
    setNote("");
    setFileName(null);
    setPhase("idle");
    onSubmitted(id);
  }

  return (
    <div className="max-w-3xl space-y-5">
      <SectionTitle title="Submit for supervision" sub="Submit one chapter at a time. Each new version is compared with the last, so you can see which corrections you've resolved." />
      <div className={`${card} space-y-4`}>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-bold mb-1.5">What are you submitting?</p>
            <select value={chapter} onChange={(e) => setChapter(Number(e.target.value))} className={input}>
              {[0, ...chapters.map((_, i) => i + 1)].map((i) => (
                <option key={i} value={i}>
                  {chapterLabel(i, chapters)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="text-sm font-bold mb-1.5">Version</p>
            <p className="rounded-xl bg-surface px-4 py-3 text-sm border border-outline-variant/30">
              Version {nextVersion}
              {nextVersion > 1 && <span className="text-on-surface-variant"> · compared with version {nextVersion - 1}</span>}
            </p>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <p className="text-sm font-bold">Chapter text</p>
            <label className="inline-flex items-center gap-1.5 text-sm font-bold text-primary cursor-pointer">
              {phase === "reading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload Word or PDF
              <input type="file" accept=".docx,.pdf,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
            </label>
          </div>
          {fileName && (
            <p className="text-xs text-on-surface-variant mb-1.5 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" /> {fileName}
            </p>
          )}
          <textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} className={`${input} font-serif leading-relaxed`} placeholder="Paste your chapter here, or upload the file. Keep your footnotes in the text if you can, so citations can be checked." />
          <p className="text-xs text-on-surface-variant mt-1.5">
            {words.toLocaleString()} words · {paragraphs} paragraphs. Feedback refers to paragraph numbers.
          </p>
          {warning && <p className="text-xs text-amber-600 mt-1">{warning}</p>}
        </div>

        <div>
          <p className="text-sm font-bold mb-1.5">Note to your supervisor (optional)</p>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="e.g. I restructured section 2.3 as you suggested." />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <button onClick={submit} disabled={phase !== "idle"} className={btn}>
          {phase === "saving" || phase === "reviewing" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Submit for review
        </button>
        <p className="text-xs text-on-surface-variant">A full review takes one to three minutes. You can keep working; the report appears under Reviews.</p>
      </div>
    </div>
  );
}
