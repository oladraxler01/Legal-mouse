"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpenCheck, CalendarDays, ChevronRight, GraduationCap, Plus, ShieldCheck, UserCheck } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { fmtDate, useSvAccess } from "@/lib/useSvAccess";

interface ProjectRow {
  id: string;
  owner_id: string;
  title: string;
  level: string | null;
  deadline: string | null;
  updated_at: string;
}

type LecturerStatus = "none" | "pending" | "approved" | "rejected";

export default function SupervisorHome() {
  const access = useSvAccess();
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [lecturer, setLecturer] = useState<LecturerStatus>("none");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data, error }, { data: sup }] = await Promise.all([
        supabase.from("sv_projects").select("id, owner_id, title, level, deadline, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }),
        supabase.from("supervisors").select("status").eq("user_id", user.id).maybeSingle(),
      ]);
      if (error) {
        setError(error.code === "42P01" || error.code === "PGRST205" ? "Supervisor will work once its database update has been run." : error.message);
        setProjects([]);
      } else setProjects((data as ProjectRow[]) || []);
      setLecturer((sup?.status as LecturerStatus) || "none");
    })();
  }, []);

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      <header className="mb-10 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">Project Supervisor</p>
        <h1 className="font-headline text-4xl md:text-5xl font-bold mb-3">From approved topic to a project you can defend</h1>
        <p className="text-on-surface-variant leading-relaxed">
          Build your research blueprint, submit chapters for rigorous review, track every correction and check your citations against the NALT guide. Your
          supervisor can follow along, comment and approve chapters.
        </p>
        {!access.loading && access.plans && (
          <p className="mt-4 inline-flex rounded-full bg-primary/10 text-primary px-4 py-1.5 text-xs font-bold">
            {access.active.student
              ? `Your access is active until ${fmtDate(access.active.student)}`
              : access.expired.student
                ? `Your access ended on ${fmtDate(access.expired.student)}: renew to submit new chapters`
                : `For final-year law students · ₦${access.plans.student.priceNgn.toLocaleString()} for ${access.plans.student.months} months`}
          </p>
        )}
      </header>

      {error && <p className="mb-6 rounded-xl bg-amber-500/10 text-amber-700 px-4 py-3 text-sm">{error}</p>}

      <section className="mb-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-headline text-2xl font-bold">My projects</h2>
          <Link href="/supervisor/new" className="flex items-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl font-bold shadow-lg shadow-primary/20">
            <Plus className="w-5 h-5" /> New project
          </Link>
        </div>
        {projects === null ? (
          <p className="text-on-surface-variant">Loading…</p>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-outline-variant/40 p-8 text-center">
            <BookOpenCheck className="w-10 h-10 mx-auto text-primary mb-3" />
            <p className="font-bold mb-1">No project yet</p>
            <p className="text-sm text-on-surface-variant mb-4">Start with your approved title, your faculty&apos;s rules and your supervisor&apos;s instructions.</p>
            <Link href="/supervisor/new" className="inline-flex items-center gap-2 text-primary font-bold">
              Set up my project <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/supervisor/${p.id}`}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 hover:border-primary/40 transition-colors"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-[12rem]">
                  <p className="font-bold">{p.title}</p>
                  <p className="text-sm text-on-surface-variant flex flex-wrap gap-x-3">
                    {p.level && <span>{p.level}</span>}
                    {p.deadline && (
                      <span className="flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5" /> Due {new Date(p.deadline).toLocaleDateString(undefined, { dateStyle: "medium" })}
                      </span>
                    )}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-on-surface-variant" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-6 flex flex-wrap items-center gap-5 max-w-3xl">
        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          {lecturer === "approved" ? <UserCheck className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
        </div>
        <div className="flex-1 min-w-[14rem]">
          <p className="font-bold">
            {lecturer === "approved" ? "You're an approved project supervisor" : lecturer === "pending" ? "Your supervisor request is being reviewed" : "Are you a lecturer?"}
          </p>
          <p className="text-sm text-on-surface-variant">
            {lecturer === "approved"
              ? "See every student who has invited you, read their chapters and the AI reports, comment and approve."
              : lecturer === "pending"
                ? "The Legal Mouse team checks every supervisor before access is given. You'll be able to join your students' projects once approved."
                : lecturer === "rejected"
                  ? "Your request wasn't approved. Contact the Legal Mouse team if you think this is a mistake."
                  : "Supervise your students' projects in Legal Mouse. Request supervisor access and we'll verify you."}
          </p>
        </div>
        <Link href="/supervisor/lecturer" className="px-5 py-3 rounded-xl bg-surface-container-high font-bold text-sm">
          {lecturer === "approved" ? "Open supervisor dashboard" : lecturer === "none" ? "Request access" : "View status"}
        </Link>
      </section>
    </div>
  );
}
