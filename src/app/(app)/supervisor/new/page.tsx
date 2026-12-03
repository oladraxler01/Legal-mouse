"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { DEFAULT_CHAPTERS, NALT_EDITIONS } from "@/lib/supervisor";
import { fmtDate, useSvAccess } from "@/lib/useSvAccess";
import Paywall from "@/components/supervisor/Paywall";
import PresetPicker, { appendRules } from "@/components/supervisor/PresetPicker";

const field =
  "w-full rounded-xl bg-surface-container-low border border-outline-variant/30 px-4 py-3 text-on-surface outline-none focus:border-primary/60";
const labelCls = "block text-sm font-bold mb-1.5";

export default function NewProjectPage() {
  const router = useRouter();
  const [f, setF] = useState({
    title: "",
    institution: "",
    faculty: "Faculty of Law",
    department: "",
    level: "500 Level (final year)",
    deadline: "",
    nalt_edition: "3rd-2022",
    supervisor_instructions: "",
    faculty_rules: "",
  });
  const access = useSvAccess();
  const [finalYear, setFinalYear] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const up =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  async function importRules(file: File) {
    setReading(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/supervisor/extract", {
      method: "POST",
      body: fd,
    });
    const body = await res.json().catch(() => ({}));
    setReading(false);
    if (!res.ok) return setError(body.error || "Couldn't read that file.");
    setF((cur) => ({
      ...cur,
      faculty_rules:
        (cur.faculty_rules ? cur.faculty_rules + "\n\n" : "") +
        body.text.slice(0, 40000),
    }));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return setError("Enter your approved project title.");
    if (!finalYear)
      return setError(
        "Project Supervisor is for final-year students. Confirm that you are in your final year.",
      );
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return router.push("/login?next=/supervisor/new");
    const id = crypto.randomUUID();
    const { error } = await supabase.from("sv_projects").insert({
      id,
      owner_id: user.id,
      title: f.title.trim(),
      institution: f.institution.trim() || null,
      faculty: f.faculty.trim() || null,
      department: f.department.trim() || null,
      level: f.level || null,
      final_year_confirmed: true,
      deadline: f.deadline || null,
      nalt_edition: f.nalt_edition,
      supervisor_instructions: f.supervisor_instructions.trim() || null,
      faculty_rules: f.faculty_rules.trim() || null,
      blueprint: {
        chapters: DEFAULT_CHAPTERS,
        objectives: [""],
        questions: [""],
      },
    });
    setSaving(false);
    if (error)
      return setError(`The project couldn't be created: ${error.message}`);
    router.push(`/supervisor/${id}?tab=blueprint`);
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <Link
        href="/supervisor"
        className="inline-flex items-center gap-2 text-sm font-bold text-on-surface-variant mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Project Supervisor
      </Link>
      <h1 className="font-headline text-4xl font-bold mb-2">
        Set up your project
      </h1>
      <p className="text-on-surface-variant mb-8 max-w-2xl">
        These details shape every review. The AI checks your work against your
        approved title, your faculty&apos;s rules and your supervisor&apos;s
        instructions, and tells you which one each correction comes from.
      </p>

      {access.loading ? (
        <p className="text-on-surface-variant flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Checking your access…
        </p>
      ) : !access.active.student ? (
        <Paywall
          kind="student"
          access={access}
          intro="Project Supervisor is for final-year law students. Activate it to set up your project and get your chapters supervised."
        />
      ) : (
        <form onSubmit={create} className="max-w-3xl space-y-8">
          <p className="text-xs text-on-surface-variant -mt-4">
            Access active until {fmtDate(access.active.student)}.
          </p>
          <section className="space-y-4">
            <h2 className="font-headline text-xl font-bold">Your project</h2>
            <div>
              <label className={labelCls}>
                Approved project title <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={2}
                value={f.title}
                onChange={up("title")}
                className={field}
                placeholder="e.g. An Appraisal of the Legal Framework for Data Protection in Nigeria"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>University</label>
                <input
                  value={f.institution}
                  onChange={up("institution")}
                  className={field}
                  placeholder="e.g. University of Lagos"
                />
              </div>
              <div>
                <label className={labelCls}>Faculty</label>
                <input
                  value={f.faculty}
                  onChange={up("faculty")}
                  className={field}
                />
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <input
                  value={f.department}
                  onChange={up("department")}
                  className={field}
                  placeholder="e.g. Commercial and Industrial Law"
                />
              </div>
              <div>
                <label className={labelCls}>Level</label>
                <select
                  value={f.level}
                  onChange={up("level")}
                  className={field}
                >
                  {[
                    "500 Level (final year)",
                    "400 Level (final year, 4-year programme)",
                    "Final year (other)",
                  ].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Submission deadline</label>
                <input
                  type="date"
                  value={f.deadline}
                  onChange={up("deadline")}
                  className={field}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-headline text-xl font-bold">
              Rules your work must follow
            </h2>
            <div>
              <label className={labelCls}>
                Citation guide your faculty uses
              </label>
              <select
                value={f.nalt_edition}
                onChange={up("nalt_edition")}
                className={field}
              >
                {NALT_EDITIONS.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-on-surface-variant mt-1.5">
                Check your project handbook. If your faculty names a different
                edition, choose the closest and note it in the faculty rules
                below.
              </p>
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-sm font-bold">
                  Faculty / university project rules
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-primary cursor-pointer">
                  {reading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  Import handbook (.docx / .pdf)
                  <input
                    type="file"
                    accept=".docx,.pdf,.txt"
                    className="hidden"
                    onChange={(e) =>
                      e.target.files?.[0] && importRules(e.target.files[0])
                    }
                  />
                </label>
              </div>
              <textarea
                rows={5}
                value={f.faculty_rules}
                onChange={up("faculty_rules")}
                className={field}
                placeholder="Word limit, number of chapters, font, spacing, margins, preliminary pages, anything your handbook prescribes."
              />
              <PresetPicker
                onPick={(p) =>
                  setF((cur) => ({
                    ...cur,
                    faculty_rules: appendRules(cur.faculty_rules, p),
                    nalt_edition: p.nalt_edition || cur.nalt_edition,
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>
                Your supervisor&apos;s instructions
              </label>
              <textarea
                rows={4}
                value={f.supervisor_instructions}
                onChange={up("supervisor_instructions")}
                className={field}
                placeholder="Anything your supervisor told you, e.g. 'Limit the scope to Lagos State', 'Use at least 10 Supreme Court decisions'."
              />
              <p className="text-xs text-on-surface-variant mt-1.5">
                If you invite your supervisor later, they can update these
                themselves.
              </p>
            </div>
          </section>

          <label className="flex items-start gap-3 rounded-xl border border-outline-variant/30 p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={finalYear}
              onChange={(e) => setFinalYear(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[var(--primary)]"
            />
            <span className="text-sm">
              I confirm I am a final-year law student writing my undergraduate
              long essay (project).
            </span>
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={saving}
            className="flex items-center gap-2 bg-primary text-on-primary px-6 py-3.5 rounded-xl font-bold disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Create
            project and build my blueprint
          </button>
        </form>
      )}
    </div>
  );
}
