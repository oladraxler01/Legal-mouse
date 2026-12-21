"use client";

import { useState, useEffect } from "react";
import { 
  Search, 
  Plus, 
  Lock, 
  Globe, 
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import NotificationBell from "@/components/notifications/NotificationBell";

interface StudyGroup {
  id: string;
  name: string;
  description: string;
  member_count: number;
  is_private: boolean;
  is_member: boolean;
  request_status: string | null;
}

interface JoinRequest {
  id: string;
  group_name: string;
  requester_name: string;
}

export default function StudyGroupsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [newGroupPrivate, setNewGroupPrivate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [inviteInput, setInviteInput] = useState("");

  const fetchGroups = async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data, error }, { data: reqs }] = await Promise.all([
      supabase.rpc("list_all_groups"),
      supabase.rpc("list_join_requests"),
    ]);
    if (error) {
      // Database step not run yet: fall back to the older lists (your groups + open groups).
      console.warn("list_all_groups unavailable, using fallback:", error.message);
      const { data: mine, error: mineError } = await supabase
        .from("group_members")
        .select("group_id, study_groups(id, name, description, is_private, member_count)")
        .eq("user_id", user.id);
      const { data: open } = await supabase
        .from("study_groups")
        .select("id, name, description, is_private, member_count")
        .eq("is_private", false)
        .order("created_at", { ascending: false })
        .limit(50);
      type Row = { id: string; name: string; description: string | null; is_private: boolean | null; member_count: number | null };
      const mineRows = ((mine || []) as unknown as { study_groups: Row | null }[]).map((m) => m.study_groups).filter(Boolean) as Row[];
      const mineIds = new Set(mineRows.map((g) => g.id));
      const toGroup = (g: Row, is_member: boolean): StudyGroup => ({
        id: g.id, name: g.name, description: g.description || "", is_private: !!g.is_private,
        member_count: g.member_count ?? 0, is_member, request_status: null,
      });
      setLoadError(!!mineError);
      setGroups([
        ...mineRows.map((g) => toGroup(g, true)),
        ...((open || []) as Row[]).filter((g) => !mineIds.has(g.id)).map((g) => toGroup(g, false)),
      ]);
    } else {
      setLoadError(false);
      setGroups((data as StudyGroup[]) || []);
    }
    setRequests((reqs as JoinRequest[]) || []);
    setLoaded(true);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchGroups();
    // Live: new join requests on my groups, and answers to my own requests.
    const supabase = createClient();
    const channel = supabase
      .channel("group-join-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "group_join_requests" }, () => void fetchGroups())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
     
  }, []);

  const handleJoin = async (group: StudyGroup) => {
    setJoiningId(group.id);
    setActionError(null);
    const { data, error } = await createClient().rpc("request_to_join_group", { p_group_id: group.id });
    setJoiningId(null);
    if (error && !group.is_private && /function|schema cache/i.test(error.message)) {
      // Database step not run yet: join an open group the older way.
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const { error: insertError } = user
        ? await supabase.from("group_members").insert({ group_id: group.id, user_id: user.id })
        : { error: new Error("Not signed in") };
      if (!insertError || /duplicate|unique/i.test(insertError.message)) return router.push(`/groups/${group.id}`);
    }
    if (error) {
      console.error("Error joining group:", error);
      setActionError(`Couldn't join ${group.name}. Please try again.`);
      return;
    }
    if (data === "joined") {
      router.push(`/groups/${group.id}`);
    } else {
      setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, request_status: "pending" } : g)));
    }
  };

  const respond = async (req: JoinRequest, accept: boolean) => {
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
    const { error } = await createClient().rpc("respond_to_join_request", { p_request_id: req.id, p_accept: accept });
    if (error) {
      setActionError(`Couldn't ${accept ? "let in" : "decline"} ${req.requester_name}. Please try again.`);
      void fetchGroups();
    } else if (accept) {
      void fetchGroups();
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || isCreating) return;

    setIsCreating(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) { setIsCreating(false); return; }

    setCreateError(null);
    const { data, error } = await supabase.rpc("create_study_group", {
      p_name: newGroupName.trim(),
      p_description: newGroupDesc.trim(),
      p_is_private: newGroupPrivate,
    });
    const created = Array.isArray(data) ? data[0] : data;
    if (error || !created) {
      console.error("Error creating group:", error);
      setCreateError("The group couldn't be created. Please try again.");
      setIsCreating(false);
      return;
    }
    setIsModalOpen(false);
    setIsCreating(false);
    router.push(`/groups/${created.id}`);
  };

  const openInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteInput.trim().split("/").filter(Boolean).pop();
    if (code) router.push(`/groups/join/${code}`);
  };

  const matches = (g: StudyGroup) =>
    `${g.name} ${g.description || ""}`.toLowerCase().includes(searchQuery.toLowerCase());
  const yourGroups = groups.filter((g) => g.is_member && matches(g));
  const otherGroups = groups.filter((g) => !g.is_member && matches(g));

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32">
      {/* Header */}
      <header className="flex justify-between items-start mb-10">
        <div>
          <h1 className="font-headline text-4xl font-bold mb-2">Study Groups</h1>
          <p className="text-on-surface-variant/60 font-body">Find your people. Join any group.</p>
        </div>
        <div className="flex items-center gap-3">
        <NotificationBell />
        <button 
          onClick={() => setIsModalOpen(true)}
          aria-label="Create a group"
          className="w-12 h-12 rounded-full bg-primary flex items-center justify-center hover:scale-110 transition-transform shadow-lg shadow-primary/20"
        >
          <Plus className="w-6 h-6 text-white" />
        </button>
        </div>
      </header>

      {/* Create Group Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-md bg-surface-container-high border border-outline-variant/10 rounded-3xl p-8 shadow-2xl">
            <h2 className="font-headline text-2xl font-bold mb-6">Create New Group</h2>
            <form onSubmit={handleCreateGroup} className="space-y-6">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant/40 mb-2 uppercase tracking-[0.2em] px-1">Group Name</label>
                <input 
                  autoFocus
                  type="text" 
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="e.g. Constitutional Law Study Circle"
                  className="w-full bg-surface-container-lowest border border-outline-variant/10 rounded-xl p-4 outline-none focus:border-primary/50 transition-all text-on-surface"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant/40 mb-2 uppercase tracking-[0.2em] px-1">Description</label>
                <textarea 
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  placeholder="What is this group all about?"
                  rows={3}
                  className="w-full bg-surface-container-lowest border border-outline-variant/10 rounded-xl p-4 outline-none focus:border-primary/50 transition-all resize-none text-on-surface"
                />
              </div>
              <label className="flex items-start gap-3 cursor-pointer select-none px-1">
                <input
                  type="checkbox"
                  checked={newGroupPrivate}
                  onChange={(e) => setNewGroupPrivate(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[var(--primary)]"
                />
                <span>
                  <span className="block text-sm font-bold text-on-surface">Private group</span>
                  <span className="block text-xs text-on-surface-variant/70">Still listed, but people must ask to join and you let them in. Your invite link lets people straight in.</span>
                </span>
              </label>
              {createError && <p className="text-sm text-red-600 font-medium px-1">{createError}</p>}
              <div className="flex gap-4 pt-2">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-4 rounded-xl border border-outline-variant/10 font-bold hover:bg-surface-container-low transition-all text-on-surface-variant"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={!newGroupName.trim() || isCreating}
                  className="flex-[2] px-8 py-4 bg-primary rounded-xl font-bold text-white hover:bg-primary-container transition-all disabled:opacity-50"
                >
                  {isCreating ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative mb-12">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-on-surface-variant/40" />
        <input 
          type="text" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search study groups..."
          className="w-full bg-surface-container-low border border-outline-variant/5 rounded-2xl py-5 pl-12 pr-6 outline-none focus:border-primary/30 transition-colors text-on-surface"
        />
      </div>

      {/* Join with an invite link */}
      <form onSubmit={openInvite} className="flex gap-3 mb-12 -mt-6">
        <input
          value={inviteInput}
          onChange={(e) => setInviteInput(e.target.value)}
          placeholder="Have an invite link? Paste it here"
          className="flex-1 bg-surface-container-low border border-outline-variant/10 rounded-xl px-4 py-3 outline-none focus:border-primary/30 text-sm text-on-surface"
        />
        <button type="submit" disabled={!inviteInput.trim()} className="px-5 py-3 rounded-xl bg-primary/10 text-primary font-bold text-sm disabled:opacity-40">
          Join
        </button>
      </form>

      {actionError && <p className="mb-6 text-sm font-medium text-red-600">{actionError}</p>}

      {/* Join requests on groups I own */}
      {requests.length > 0 && (
        <div className="space-y-3 mb-10">
          {requests.map((r) => (
            <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-primary/[0.07] border border-primary/25 rounded-2xl px-5 py-4">
              <p className="text-sm text-on-surface/90">
                <b className="text-on-surface">{r.requester_name}</b> wants to join <b className="text-on-surface">{r.group_name}</b>
              </p>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => respond(r, false)} className="px-4 py-2 rounded-xl text-sm font-bold bg-surface-container border border-outline-variant/20 text-on-surface">
                  Decline
                </button>
                <button onClick={() => respond(r, true)} className="px-4 py-2 rounded-xl text-sm font-bold bg-primary text-white">
                  Let in
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <section className="mb-12">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-on-surface-variant/70 mb-4">Your groups</h2>
        {loaded && yourGroups.length === 0 ? (
          <p className="text-on-surface-variant/60 text-sm font-body">You haven&apos;t joined any groups yet. Pick one below or create your own.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {yourGroups.map((g) => (
              <GroupCard key={g.id} group={g}>
                <Link href={`/groups/${g.id}`} className="px-4 py-2 rounded-xl text-sm font-bold bg-surface-container border border-outline-variant/20 text-on-surface hover:border-primary/40">
                  Open chat
                </Link>
              </GroupCard>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-on-surface-variant/70 mb-4">All groups</h2>
        {!loaded && <p className="text-on-surface-variant/60 text-sm">Loading groups...</p>}
        {loaded && otherGroups.length === 0 && (
          <p className="text-on-surface-variant/60 text-sm font-body">
            {loadError
              ? "We couldn't load groups right now. Please try again shortly."
              : searchQuery
              ? "No groups match your search."
              : "No other groups yet. Create one with the + button."}
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          {otherGroups.map((g) => (
            <GroupCard key={g.id} group={g}>
              {g.request_status === "pending" ? (
                <span className="px-4 py-2 rounded-xl text-sm font-bold border border-dashed border-outline-variant/40 text-on-surface-variant">
                  Request sent
                </span>
              ) : g.is_private ? (
                <button
                  onClick={() => handleJoin(g)}
                  disabled={joiningId === g.id}
                  className="px-4 py-2 rounded-xl text-sm font-bold border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  {joiningId === g.id ? "Sending..." : "Ask to join"}
                </button>
              ) : (
                <button
                  onClick={() => handleJoin(g)}
                  disabled={joiningId === g.id}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-primary text-white hover:bg-primary-container disabled:opacity-50"
                >
                  {joiningId === g.id ? "Joining..." : "Join"}
                </button>
              )}
            </GroupCard>
          ))}
        </div>
      </section>
    </div>
  );
}

function GroupCard({ group, children }: { group: StudyGroup; children: React.ReactNode }) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-5 flex flex-col gap-2.5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-headline font-bold text-base leading-snug text-on-surface">{group.name}</h3>
        {group.is_private ? (
          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" /> Private
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-green-600 bg-green-500/10 px-2.5 py-1 rounded-full">
            <Globe className="w-3 h-3" /> Open
          </span>
        )}
      </div>
      <p className="text-sm text-on-surface-variant/80 leading-relaxed line-clamp-2 min-h-[2.5rem]">{group.description || "No description yet."}</p>
      <div className="flex items-center justify-between gap-3 mt-1">
        <span className="text-xs font-semibold text-on-surface-variant/70">
          {group.member_count} member{group.member_count === 1 ? "" : "s"}
        </span>
        {children}
      </div>
    </div>
  );
}
