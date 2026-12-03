"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ChevronRight, Clock, Inbox, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { fmtDate, useSvAccess } from "@/lib/useSvAccess";
import Paywall from "@/components/supervisor/Paywall";

interface SupRow {
  status: "pending" | "approved" | "rejected";
  full_name: string;
  title: string | null;
  institution: string;
}
interface Student {
  id: string;
  title: string;
  level: string | null;
  deadline: string | null;
  student: string;
  submissions: number;
  awaiting: number;
  last_submission: string | null;
}

const field = "w-full rounded-xl bg-surface-container-low border border-outline-variant/30 px-4 py-3 text-on-surface outline-none focus:border-primary/60";

export default function LecturerPage() {
  const access = useSvAccess();
  const [sup, setSup] = useState<SupRow | null | undefined>(undefined);
  const [students, setStudents] = useState<Student[] | null>(null);
  const [f, setF] = useState({ title: "Dr.", full_name: "", institution: "", department: "", staff_email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from("supervisors").select("status, full_name, title, institution").eq("user_id", user.id).maybeSingle();
    setSup((data as SupRow) || null);
    if (data?.status === "approved") {
      const { data: list } = await supabase.rpc("my_supervised_projects");
      setStudents((list as Student[]) || []);
    }
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
  }, []);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    if (!f.full_name.trim() || !f.institution.trim()) return setError("Enter your full name and institution.");
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = await supabase.from("supervisors").insert({
      user_id: user?.id,
      title: f.title || null,
      full_name: f.full_name.trim(),
      institution: f.institution.trim(),
      department: f.department.trim() || null,
      staff_email: f.staff_email.trim() || null,
    });
    setBusy(false);
    if (error) return setError(error.code === "23505" ? "You've already sent a request." : `Couldn't send your request: ${error.message}`);
    load();
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <Link href="/supervisor" className="inline-flex items-center gap-2 text-sm font-bold text-on-surface-variant mb-6">
        <ArrowLeft className="w-4 h-4" /> Project Supervisor
      </Link>

      {sup === undefined ? (
        <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
      ) : sup === null ? (
        <div className="max-w-2xl">
          <h1 className="font-headline text-4xl font-bold mb-2">Become a project supervisor</h1>
          <p className="text-on-surface-variant mb-8">
            Lecturers can follow their students&apos; projects, read each chapter alongside the AI&apos;s review, comment, approve or return chapters, and set milestones. We verify every supervisor before
            giving access, so students know their supervisor is genuine.
          </p>
          <form onSubmit={request} className="space-y-4">
            <div className="grid grid-cols-[7rem_1fr] gap-3">
              <div>
                <label className="block text-sm font-bold mb-1.5">Title</label>
                <select value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field}>
                  {["Dr.", "Prof.", "Barr.", "Mr.", "Mrs.", "Ms."].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold mb-1.5">Full name <span className="text-red-500">*</span></label>
                <input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} className={field} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">University <span className="text-red-500">*</span></label>
              <input value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} className={field} placeholder="e.g. University of Lagos" />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">Department</label>
              <input value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} className={field} />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">Staff email</label>
              <input type="email" value={f.staff_email} onChange={(e) => setF({ ...f, staff_email: e.target.value })} className={field} placeholder="Your university email helps us verify you faster" />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="flex items-center gap-2 bg-primary text-on-primary px-6 py-3.5 rounded-xl font-bold disabled:opacity-50">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Request supervisor access
            </button>
          </form>
        </div>
      ) : sup.status !== "approved" ? (
        <div className="max-w-2xl rounded-2xl border border-outline-variant/20 bg-surface-container-low p-8">
          {sup.status === "pending" ? <Clock className="w-10 h-10 text-amber-500 mb-3" /> : <ShieldCheck className="w-10 h-10 text-red-500 mb-3" />}
          <h1 className="font-headline text-2xl font-bold mb-2">{sup.status === "pending" ? "Your request is being reviewed" : "Your request wasn't approved"}</h1>
          <p className="text-on-surface-variant">
            {sup.status === "pending"
              ? `Thank you, ${sup.title || ""} ${sup.full_name}. The Legal Mouse team is verifying your details. Once approved, open your students' invite links to supervise their projects.`
              : "Contact the Legal Mouse team if you think this is a mistake."}
          </p>
        </div>
      ) : (
        <>
          <header className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">Supervisor dashboard</p>
            <h1 className="font-headline text-4xl font-bold mb-2">My students</h1>
            <p className="text-on-surface-variant">{[sup.title, sup.full_name].filter(Boolean).join(" ")} · {sup.institution}. Students add you by sending their project&apos;s invite link.</p>
            {access.active.supervisor && <p className="text-xs text-on-surface-variant mt-1">Subscription active until {fmtDate(access.active.supervisor)}.</p>}
          </header>
          {!access.loading && !access.active.supervisor && (
            <div className="mb-8">
              <Paywall kind="supervisor" access={access} intro="Your account is verified. Activate your supervisor subscription to join your students' projects, approve chapters and set instructions." />
            </div>
          )}
          {students === null ? (
            <p className="text-on-surface-variant">Loading…</p>
          ) : students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant/40 p-8 text-center max-w-2xl">
              <Inbox className="w-10 h-10 mx-auto text-primary mb-3" />
              <p className="font-bold mb-1">No students yet</p>
              <p className="text-sm text-on-surface-variant">Ask your students to open their project in Legal Mouse, go to the Supervisor tab and send you the invite link.</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {students.map((s) => (
                <Link key={s.id} href={`/supervisor/${s.id}?tab=${s.awaiting ? "reviews" : "overview"}`} className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 hover:border-primary/40">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"><UserRound className="w-6 h-6" /></div>
                  <div className="flex-1 min-w-[14rem]">
                    <p className="font-bold">{s.student}</p>
                    <p className="text-sm text-on-surface-variant line-clamp-1">{s.title}</p>
                    <p className="text-xs text-on-surface-variant flex flex-wrap gap-x-3 mt-1">
                      <span>{s.submissions} submission{s.submissions === 1 ? "" : "s"}</span>
                      {s.last_submission && <span>Last: {new Date(s.last_submission).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>}
                      {s.deadline && <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Due {new Date(s.deadline).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>}
                    </p>
                  </div>
                  {s.awaiting > 0 && <span className="text-xs font-bold px-3 py-1 rounded-full bg-primary text-on-primary">{s.awaiting} awaiting your decision</span>}
                  <ChevronRight className="w-5 h-5 text-on-surface-variant" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
