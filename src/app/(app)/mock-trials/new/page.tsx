"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Gavel, Share2, Sparkles, Upload, User, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { PREDEFINED_SCENARIOS, type CaseNature } from "@/lib/scenarios";
import { CASE_TYPE_LABELS, MOCK_TRIAL_RULES, inviteMessage, type TrialCaseType } from "@/lib/mockTrial";

const TYPES: { key: TrialCaseType; desc: string }[] = [
  { key: "criminal", desc: "The State v. an accused person" },
  { key: "civil", desc: "Claimant v. Respondent: contract, tort, land" },
  { key: "hybrid", desc: "A civil claim with criminal or regulatory elements" },
  { key: "arbitration", desc: "Before an arbitrator or tribunal" },
];

interface CustomCase {
  title: string;
  facts: string;
  parties: string;
  issues: string;
  statutes: string;
  case_law: string;
  other_info: string;
}

const EMPTY_CASE: CustomCase = { title: "", facts: "", parties: "", issues: "", statutes: "", case_law: "", other_info: "" };

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-on-surface">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {hint && <span className="block text-xs text-on-surface-variant">{hint}</span>}
      <div className="mt-2">{children}</div>
    </label>
  );
}

const inputCls =
  "w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface outline-none focus:border-primary/50";

export default function NewMockTrialPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [caseType, setCaseType] = useState<TrialCaseType | null>(null);
  const [source, setSource] = useState<"ai" | "custom" | null>(null);
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [custom, setCustom] = useState<CustomCase>(EMPTY_CASE);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; code: string; title: string; scheduledAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const scenarios = useMemo(
    () => (caseType ? PREDEFINED_SCENARIOS[caseType.toUpperCase() as CaseNature] || [] : []),
    [caseType]
  );
  const scenario = scenarios.find((s) => s.id === scenarioId) || null;
  const caseReady = source === "ai" ? !!scenario : source === "custom" ? custom.title.trim().length > 2 && custom.facts.trim().length > 10 : false;

  async function createTrial() {
    setError(null);
    if (!date || !time) return setError("Choose the date and time the trial will hold.");
    const when = new Date(`${date}T${time}`);
    if (Number.isNaN(when.getTime())) return setError("That date or time isn't valid.");
    if (when.getTime() < Date.now() - 60000) return setError("Choose a time in the future.");
    if (!caseType) return;

    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return router.push("/login?next=/mock-trials/new");
    }

    const row =
      source === "ai" && scenario
        ? {
            title: scenario.title,
            case_type: caseType,
            source: "ai",
            scenario_id: scenario.id,
            facts: scenario.chargeSheet,
            other_info: scenario.witnessStatement,
          }
        : {
            title: custom.title.trim(),
            case_type: caseType,
            source: "custom",
            facts: custom.facts.trim(),
            parties: custom.parties.trim() || null,
            issues: custom.issues.trim() || null,
            statutes: custom.statutes.trim() || null,
            case_law: custom.case_law.trim() || null,
            other_info: custom.other_info.trim() || null,
          };

    // Save without reading the row back in the same request: Postgres checks the read rule before the
    // new row is visible, which would cancel the save. Read it back afterwards instead.
    const id = crypto.randomUUID();
    const { error } = await supabase
      .from("mock_trials")
      .insert({ ...row, id, creator_id: user.id, scheduled_at: when.toISOString() });
    if (error) {
      setSaving(false);
      console.error("Create trial failed:", error);
      return setError(`The trial couldn't be created: ${error.message}`);
    }
    const { data, error: readError } = await supabase.rpc("get_mock_trial", { p_trial: id });
    setSaving(false);
    if (readError || !data?.invite_code) {
      console.error("Reading new trial failed:", readError);
      return setError("The trial was saved, but its invite link couldn't be loaded. Open it from Mock trials.");
    }
    setCreated({ id, code: data.invite_code, title: data.title, scheduledAt: data.scheduled_at });
  }

  /* ── Created: share the invite ───────────────────── */
  if (created) {
    const link = `${typeof window !== "undefined" ? window.location.origin : ""}/mock-trials/join/${created.code}`;
    const message = inviteMessage(created.title, created.scheduledAt, link);
    return (
      <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
        <div className="max-w-2xl">
          <div className="w-14 h-14 rounded-2xl bg-green-500/15 text-green-600 flex items-center justify-center mb-6">
            <Check className="w-7 h-7" />
          </div>
          <h1 className="font-headline text-3xl md:text-4xl font-bold mb-2">Your mock trial is scheduled</h1>
          <p className="text-on-surface-variant mb-8">
            <b className="text-on-surface">{created.title}</b> ·{" "}
            {new Date(created.scheduledAt).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}
          </p>

          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 mb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Invite link</p>
            <p className="font-mono text-sm break-all text-primary mb-4">{link}</p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(message);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex items-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl font-bold text-sm"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied with rules!" : "Copy invite + rules"}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-green-600 text-white px-5 py-3 rounded-xl font-bold text-sm"
              >
                <Share2 className="w-4 h-4" /> Share on WhatsApp
              </a>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button
                  onClick={() => navigator.share({ title: created.title, text: message }).catch(() => {})}
                  className="flex items-center gap-2 border border-outline-variant/30 px-5 py-3 rounded-xl font-bold text-sm"
                >
                  <Share2 className="w-4 h-4" /> More options
                </button>
              )}
            </div>
          </div>

          <details className="rounded-2xl border border-outline-variant/20 p-5 mb-8">
            <summary className="font-bold cursor-pointer">Rules sent with the invite</summary>
            <ol className="list-decimal ml-5 mt-3 space-y-2 text-sm text-on-surface-variant">
              {MOCK_TRIAL_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </details>

          <div className="flex flex-wrap gap-3">
            <Link href={`/mock-trials/join/${created.code}`} className="flex items-center gap-2 bg-primary text-on-primary px-6 py-3 rounded-xl font-bold">
              Pick my seat <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href={`/mock-trials/${created.id}`} className="flex items-center gap-2 border border-outline-variant/30 px-6 py-3 rounded-xl font-bold">
              Go to the trial lobby
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── Wizard ──────────────────────────────────────── */
  const stepTitles = ["Type of case", "The case", "Practice or mock trial", "Date and time"];
  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <Link href="/mock-trials" className="inline-flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary mb-6">
        <ArrowLeft className="w-4 h-4" /> Mock trials
      </Link>
      <h1 className="font-headline text-3xl md:text-4xl font-bold mb-2">New mock trial</h1>
      <p className="text-on-surface-variant mb-8">Set up a case, schedule it and invite classmates to take the roles.</p>

      <ol className="flex flex-wrap gap-2 mb-10">
        {stepTitles.map((t, i) => (
          <li
            key={t}
            className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              step === i + 1 ? "bg-primary text-on-primary" : step > i + 1 ? "bg-primary/15 text-primary" : "bg-surface-container text-on-surface-variant"
            }`}
          >
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      <div className="max-w-3xl">
        {step === 1 && (
          <div className="grid sm:grid-cols-2 gap-4">
            {TYPES.map(({ key, desc }) => (
              <button
                key={key}
                onClick={() => {
                  setCaseType(key);
                  setScenarioId(null);
                  setStep(2);
                }}
                className={`text-left p-6 rounded-2xl border transition-all ${
                  caseType === key ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant/20 bg-surface-container-low hover:border-primary/40"
                }`}
              >
                <h3 className="text-xl font-black uppercase mb-1">{CASE_TYPE_LABELS[key]}</h3>
                <p className="text-sm text-on-surface-variant">{desc}</p>
              </button>
            ))}
          </div>
        )}

        {step === 2 && caseType && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <button
                onClick={() => setSource("ai")}
                className={`text-left p-6 rounded-2xl border ${source === "ai" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant/20 bg-surface-container-low"}`}
              >
                <Sparkles className="w-6 h-6 text-primary mb-3" />
                <h3 className="font-bold text-lg">AI-generated case</h3>
                <p className="text-sm text-on-surface-variant">Pick a ready-made {CASE_TYPE_LABELS[caseType].toLowerCase()} scenario.</p>
              </button>
              <button
                onClick={() => setSource("custom")}
                className={`text-left p-6 rounded-2xl border ${source === "custom" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant/20 bg-surface-container-low"}`}
              >
                <Upload className="w-6 h-6 text-primary mb-3" />
                <h3 className="font-bold text-lg">Custom case</h3>
                <p className="text-sm text-on-surface-variant">Enter your own facts, parties, issues and authorities.</p>
              </button>
            </div>

            {source === "ai" && (
              <div className="grid gap-3">
                {scenarios.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setScenarioId(s.id)}
                    className={`text-left p-5 rounded-xl border ${scenarioId === s.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant/20 bg-surface-container-low"}`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary">{s.stage}</p>
                    <p className="font-bold text-on-surface">{s.title}</p>
                    <p className="text-sm text-on-surface-variant mt-1">{s.chargeSheet}</p>
                  </button>
                ))}
              </div>
            )}

            {source === "custom" && (
              <div className="space-y-5 rounded-2xl border border-outline-variant/20 p-5">
                <Field label="Case title" required>
                  <input className={inputCls} value={custom.title} onChange={(e) => setCustom({ ...custom, title: e.target.value })} placeholder="e.g. The State v. Adeyemi" />
                </Field>
                <Field label="Background and material facts" required>
                  <textarea rows={5} className={inputCls} value={custom.facts} onChange={(e) => setCustom({ ...custom, facts: e.target.value })} />
                </Field>
                <Field label="Parties involved">
                  <textarea rows={2} className={inputCls} value={custom.parties} onChange={(e) => setCustom({ ...custom, parties: e.target.value })} />
                </Field>
                <Field label="Legal issues for determination">
                  <textarea rows={3} className={inputCls} value={custom.issues} onChange={(e) => setCustom({ ...custom, issues: e.target.value })} />
                </Field>
                <Field label="Relevant statutory provisions">
                  <textarea rows={2} className={inputCls} value={custom.statutes} onChange={(e) => setCustom({ ...custom, statutes: e.target.value })} />
                </Field>
                <Field label="Applicable case law" hint="Optional">
                  <textarea rows={2} className={inputCls} value={custom.case_law} onChange={(e) => setCustom({ ...custom, case_law: e.target.value })} />
                </Field>
                <Field label="Other relevant information" hint="Witness statements, exhibits, documents">
                  <textarea rows={3} className={inputCls} value={custom.other_info} onChange={(e) => setCustom({ ...custom, other_info: e.target.value })} />
                </Field>
              </div>
            )}

            <div className="flex justify-between">
              <button onClick={() => setStep(1)} className="flex items-center gap-2 px-5 py-3 rounded-xl border border-outline-variant/30 font-bold text-sm">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                disabled={!caseReady}
                onClick={() => setStep(3)}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-sm disabled:opacity-40"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <Link href="/coach?mode=ai" className="text-left p-6 rounded-2xl border border-outline-variant/20 bg-surface-container-low hover:border-primary/40">
                <User className="w-6 h-6 text-primary mb-3" />
                <h3 className="font-bold text-lg">Individual practice</h3>
                <p className="text-sm text-on-surface-variant">Practise alone against the AI opposing counsel and AI judge. No invite link needed.</p>
              </Link>
              <button onClick={() => setStep(4)} className="text-left p-6 rounded-2xl border border-primary bg-primary/5 ring-1 ring-primary">
                <Users className="w-6 h-6 text-primary mb-3" />
                <h3 className="font-bold text-lg">Mock trial</h3>
                <p className="text-sm text-on-surface-variant">Schedule a live hearing and invite classmates to take the judge, counsel, witness and officer seats.</p>
              </button>
            </div>
            <button onClick={() => setStep(2)} className="flex items-center gap-2 px-5 py-3 rounded-xl border border-outline-variant/30 font-bold text-sm">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6 max-w-xl">
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5">
              <p className="flex items-center gap-2 font-bold mb-4">
                <CalendarDays className="w-5 h-5 text-primary" /> When will the trial hold?
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Date" required>
                  <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label="Time" required>
                  <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
                </Field>
              </div>
              <p className="text-xs text-on-surface-variant mt-4">
                Counsel, witnesses and officers can join until 25 minutes after this time. The audience can join any time. If the Judge&apos;s seat is
                still empty 30 minutes after the start, an AI Judge presides.
              </p>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-between">
              <button onClick={() => setStep(3)} className="flex items-center gap-2 px-5 py-3 rounded-xl border border-outline-variant/30 font-bold text-sm">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                onClick={createTrial}
                disabled={saving || !date || !time}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-sm disabled:opacity-40"
              >
                <Gavel className="w-4 h-4" /> {saving ? "Creating..." : "Create mock trial"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
