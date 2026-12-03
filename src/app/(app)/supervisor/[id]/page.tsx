"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ClipboardCheck, FileUp, Gavel, LayoutDashboard, ListTree, Loader2, ScrollText, ShieldCheck, UsersRound } from "lucide-react";
import { useSvProject } from "@/lib/useSvProject";
import Overview from "@/components/supervisor/Overview";
import BlueprintEditor from "@/components/supervisor/BlueprintEditor";
import SubmitPanel from "@/components/supervisor/SubmitPanel";
import ReviewView from "@/components/supervisor/ReviewView";
import CompliancePanel from "@/components/supervisor/CompliancePanel";
import CollabPanel from "@/components/supervisor/CollabPanel";
import DefenceRoom from "@/components/supervisor/DefenceRoom";
import FinalAudit from "@/components/supervisor/FinalAudit";

const TABS = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "blueprint", label: "Blueprint", icon: ListTree },
  { id: "submit", label: "Submit", icon: FileUp, ownerOnly: true },
  { id: "reviews", label: "Reviews", icon: ScrollText },
  { id: "compliance", label: "NALT Compliance", icon: ClipboardCheck },
  { id: "defence", label: "Defence Room", icon: Gavel },
  { id: "audit", label: "Final Audit", icon: ShieldCheck },
  { id: "people", label: "Supervisor", icon: UsersRound },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Module-level clock read (keeps Date.now() out of render). */
const nowMs = () => Date.now();

function Workspace({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { project, setProject, submissions, comments, milestones, people, me, isOwner, state, error, reload, nameOf } = useSvProject(id);
  const [tab, setTabState] = useState<Tab>((params.get("tab") as Tab) || "overview");
  const [selected, setSelected] = useState<string | null>(params.get("sub"));
  const [clock] = useState(nowMs);

  const setTab = (t: string) => {
    setTabState(t as Tab);
    router.replace(`/supervisor/${id}?tab=${t}`, { scroll: false });
  };

  if (state === "loading")
    return (
      <p className="p-12 flex items-center gap-2 text-on-surface-variant">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading project…
      </p>
    );
  if (state !== "ready" || !project)
    return (
      <div className="p-12">
        <p className="font-bold mb-2">{state === "missing" ? "Project not found" : "Couldn't load this project"}</p>
        <p className="text-on-surface-variant mb-4">{error || "It may have been deleted, or you don't have access to it."}</p>
        <Link href="/supervisor" className="text-primary font-bold">Back to Project Supervisor</Link>
      </div>
    );

  const isSupervisor = !isOwner && !!people?.supervisors.some((s) => s.id === me);
  const tabs = TABS.filter((t) => !("ownerOnly" in t) || isOwner);
  const merge = (p: Partial<typeof project>) => setProject({ ...project, ...p });

  return (
    <div className="min-h-screen bg-surface text-on-surface p-5 md:p-10 pb-32">
      <Link href={isSupervisor ? "/supervisor/lecturer" : "/supervisor"} className="inline-flex items-center gap-2 text-sm font-bold text-on-surface-variant mb-4">
        <ArrowLeft className="w-4 h-4" /> {isSupervisor ? "My students" : "My projects"}
      </Link>
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-1">{isSupervisor ? `Supervising · ${people?.student.name}` : "Project Supervisor"}</p>
        <h1 className="font-headline text-2xl md:text-4xl font-bold leading-tight max-w-4xl">{project.title}</h1>
        <p className="text-sm text-on-surface-variant mt-1">{[project.institution, project.department, project.level].filter(Boolean).join(" · ")}</p>
      </header>

      <nav className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap ${tab === t.id ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && <Overview project={project} submissions={submissions} milestones={milestones} go={setTab} nowMs={clock} />}
      {tab === "blueprint" && <BlueprintEditor project={project} canEdit={isOwner} onSaved={merge} />}
      {tab === "submit" && isOwner && (
        <SubmitPanel
          project={project}
          submissions={submissions}
          onSubmitted={(sid) => {
            setSelected(sid);
            reload();
            setTab("reviews");
          }}
        />
      )}
      {tab === "reviews" && (
        <ReviewView project={project} submissions={submissions} comments={comments} isOwner={isOwner} isSupervisor={isSupervisor} selectedId={selected} onSelect={setSelected} reload={reload} nameOf={nameOf} me={me} />
      )}
      {tab === "compliance" && <CompliancePanel project={project} submissions={submissions} isOwner={isOwner} isSupervisor={isSupervisor} hasSupervisor={!!people?.supervisors.length} onSaved={merge} />}
      {tab === "defence" && <DefenceRoom project={project} isOwner={isOwner} hasChapters={submissions.some((s) => s.chapter_index > 0)} />}
      {tab === "audit" && <FinalAudit project={project} isOwner={isOwner} hasChapters={submissions.length > 0} />}
      {tab === "people" && <CollabPanel project={project} people={people} milestones={milestones} comments={comments} isOwner={isOwner} me={me} nameOf={nameOf} reload={reload} />}
    </div>
  );
}

export default function SupervisorProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense fallback={null}>
      <Workspace id={id} />
    </Suspense>
  );
}
