"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Loader2, MessageCircle, Plus, Send, Trash2, UserMinus, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { SvComment, SvMilestone, SvPeople, SvProject } from "@/lib/useSvProject";
import { SectionTitle, btn, btnGhost, card, input } from "./ui";

interface Props {
  project: SvProject;
  people: SvPeople | null;
  milestones: SvMilestone[];
  comments: SvComment[];
  isOwner: boolean;
  me: string | null;
  nameOf: (uid: string) => string;
  reload: () => void;
}

export default function CollabPanel({ project, people, milestones, comments, isOwner, me, nameOf, reload }: Props) {
  const [copied, setCopied] = useState(false);
  const [m, setM] = useState({ title: "", due: "" });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const link = origin ? `${origin}/supervisor/join/${project.invite_code}` : "";
  const general = comments.filter((c) => !c.submission_id);
  const db = () => createClient();

  const run = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(key);
    setErr(null);
    const { error } = await fn();
    setBusy(null);
    if (error) setErr(error.message);
    else reload();
    return !error;
  };

  return (
    <div className="grid xl:grid-cols-2 gap-6">
      <div className="space-y-5">
        <SectionTitle title="Your supervisor" sub="Invite your project supervisor to follow your progress, comment on chapters and approve them." />
        <div className={card}>
          {people?.supervisors.length ? (
            <ul className="space-y-2 mb-4">
              {people.supervisors.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center"><UserRound className="w-4 h-4" /></span>
                  <span className="flex-1"><b>{s.name}</b><span className="block text-xs text-on-surface-variant">{s.institution}</span></span>
                  {(isOwner || s.id === me) && (
                    <button
                      onClick={() => confirm(isOwner ? `Remove ${s.name} from this project?` : "Leave this project?") && run("rm" + s.id, () => db().from("sv_project_supervisors").delete().eq("project_id", project.id).eq("supervisor_id", s.id))}
                      className="p-2 text-on-surface-variant hover:text-red-600"
                      title={isOwner ? "Remove supervisor" : "Leave project"}
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-on-surface-variant mb-4">No supervisor linked yet.</p>
          )}
          {isOwner && (
            <>
              <p className="text-sm font-bold mb-1.5">Invite link</p>
              <div className="flex gap-2">
                <input readOnly value={link} className={`${input} text-xs`} onFocus={(e) => e.target.select()} />
                <button onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })} className={btnGhost}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Good day, I'd like you to follow my project "${project.title}" on Legal Mouse, where you can read my chapters, comment and approve them: ${link}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-600 text-white font-bold text-sm"
              >
                <MessageCircle className="w-4 h-4" /> Send on WhatsApp
              </a>
              <p className="text-xs text-on-surface-variant mt-3">Only lecturers verified by Legal Mouse can join with this link, and they only see this project.</p>
            </>
          )}
        </div>

        <div className={card}>
          <p className="font-bold mb-3">Milestones</p>
          <ul className="space-y-2 mb-3">
            {milestones.length === 0 && <li className="text-sm text-on-surface-variant">No milestones yet.</li>}
            {milestones.map((x) => (
              <li key={x.id} className="flex items-center gap-3">
                <input type="checkbox" checked={x.done} onChange={() => run("t" + x.id, () => db().from("sv_milestones").update({ done: !x.done }).eq("id", x.id))} className="w-4 h-4 accent-[var(--primary)]" />
                <span className={`flex-1 text-sm ${x.done ? "line-through text-on-surface-variant" : ""}`}>{x.title}</span>
                {x.due_date && <span className="text-xs text-on-surface-variant">{new Date(x.due_date).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>}
                <button onClick={() => run("d" + x.id, () => db().from("sv_milestones").delete().eq("id", x.id))} className="p-1 text-on-surface-variant hover:text-red-600" aria-label="Delete milestone"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} className={`${input} flex-1 min-w-[10rem]`} placeholder="e.g. Submit Chapter Two" />
            <input type="date" value={m.due} onChange={(e) => setM({ ...m, due: e.target.value })} className={`${input} w-auto`} />
            <button
              disabled={!m.title.trim() || busy === "m"}
              onClick={async () => (await run("m", () => db().from("sv_milestones").insert({ project_id: project.id, title: m.title.trim(), due_date: m.due || null, created_by: me }))) && setM({ title: "", due: "" })}
              className={btn}
            >
              {busy === "m" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add
            </button>
          </div>
        </div>
      </div>

      <div>
        <SectionTitle title="Project discussion" sub="General messages between you and your supervisor. Chapter comments live under each review." />
        <div className={card}>
          <div className="space-y-3 mb-3 max-h-[28rem] overflow-y-auto">
            {general.length === 0 && <p className="text-sm text-on-surface-variant">No messages yet.</p>}
            {general.map((c) => (
              <div key={c.id} className={`rounded-xl p-3 border border-outline-variant/15 ${c.author_id === me ? "bg-primary/5" : "bg-surface"}`}>
                <p className="text-xs text-on-surface-variant mb-1"><b className="text-on-surface">{nameOf(c.author_id)}</b> · {new Date(c.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} className={input} placeholder="Write a message" onKeyDown={async (e) => { if (e.key === "Enter" && text.trim() && (await run("c", () => db().from("sv_comments").insert({ project_id: project.id, body: text.trim(), author_id: me })))) setText(""); }} />
            <button disabled={!text.trim() || busy === "c"} onClick={async () => (await run("c", () => db().from("sv_comments").insert({ project_id: project.id, body: text.trim(), author_id: me }))) && setText("")} className={btn} aria-label="Send"><Send className="w-4 h-4" /></button>
          </div>
          {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
        </div>
      </div>
    </div>
  );
}
