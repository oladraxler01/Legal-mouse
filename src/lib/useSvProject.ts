"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import type { Blueprint, BlueprintReview, ChapterReview } from "@/lib/supervisor";

export interface SvProject {
  id: string;
  owner_id: string;
  title: string;
  institution: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  deadline: string | null;
  nalt_edition: string;
  supervisor_instructions: string | null;
  faculty_rules: string | null;
  blueprint: Blueprint;
  blueprint_review: BlueprintReview | null;
  invite_code: string;
  created_at: string;
  updated_at: string;
}

export interface SvSubmission {
  id: string;
  project_id: string;
  chapter_index: number;
  label: string;
  version: number;
  content: string;
  file_name: string | null;
  note: string | null;
  status: "submitted" | "reviewing" | "reviewed" | "failed";
  review: ChapterReview | null;
  reviewed_at: string | null;
  decision: "approved" | "returned" | null;
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface SvComment {
  id: string;
  submission_id: string | null;
  author_id: string;
  paragraph: number | null;
  body: string;
  created_at: string;
}

export interface SvMilestone {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;
}

export interface SvPeople {
  student: { id: string; name: string };
  supervisors: { id: string; name: string; institution: string }[];
}

/** Everything the project workspace needs, for either the student or a linked supervisor. */
export function useSvProject(id: string) {
  const [project, setProject] = useState<SvProject | null>(null);
  const [submissions, setSubmissions] = useState<SvSubmission[]>([]);
  const [comments, setComments] = useState<SvComment[]>([]);
  const [milestones, setMilestones] = useState<SvMilestone[]>([]);
  const [people, setPeople] = useState<SvPeople | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setMe(user?.id || null);
    const { data: p, error: pErr } = await supabase.from("sv_projects").select("*").eq("id", id).maybeSingle();
    if (pErr) {
      setState("error");
      setError(pErr.code === "42P01" || pErr.code === "PGRST205" ? "Supervisor will work once its database update has been run." : pErr.message);
      return;
    }
    if (!p) return setState("missing");
    const [subs, coms, mils, ppl] = await Promise.all([
      supabase.from("sv_submissions").select("*").eq("project_id", id).order("created_at", { ascending: false }),
      supabase.from("sv_comments").select("id, submission_id, author_id, paragraph, body, created_at").eq("project_id", id).order("created_at"),
      supabase.from("sv_milestones").select("id, title, due_date, done").eq("project_id", id).order("due_date", { ascending: true, nullsFirst: false }),
      supabase.rpc("project_people", { p_project: id }),
    ]);
    setProject(p as SvProject);
    setSubmissions((subs.data as SvSubmission[]) || []);
    setComments((coms.data as SvComment[]) || []);
    setMilestones((mils.data as SvMilestone[]) || []);
    setPeople((ppl.data as SvPeople) || null);
    setState("ready");
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
  }, [load]);

  const isOwner = !!project && project.owner_id === me;
  const nameOf = (uid: string) =>
    uid === people?.student.id ? people.student.name : people?.supervisors.find((s) => s.id === uid)?.name || "Supervisor";

  return { project, setProject, submissions, comments, milestones, people, me, isOwner, state, error, reload: load, nameOf };
}
