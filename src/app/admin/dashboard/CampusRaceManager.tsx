"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { CircleCheck, Download, Flag, PauseCircle, PlayCircle, RotateCcw, Search, Trash2, UserPlus, X } from "lucide-react";
import {
  addByEmailAction, addToRaceAction, approveApplicationAction, approveFormApplicationAction, declineApplicationAction, declineFormApplicationAction, listFormApplicationsAction, listRaceAction, listReferralsAction,
  removeFromRaceAction, setPausedAction, setReferralRemovedAction, listSchoolSignupsAction, giveSchoolSignupsAction,
  type SchoolSignups, type FormApplication, type PassPerson, type RaceAmbassador, type RaceReferral,
} from "@/app/actions/race";
import { LAW_SCHOOLS, schoolOption, RACE_ENDS_AT, RACE_ENDS_LABEL, RACE_GOAL, schoolLabel } from "@/lib/race";

/** Many students from one phone usually means fake sign-ups. */
const FLAG_AT = 3;
const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};
const waLink = (n: string | null) => {
  const d = (n || "").replace(/\D/g, "");
  return d ? `https://wa.me/${d.startsWith("0") ? "234" + d.slice(1) : d}` : null;
};

function SchoolSelect({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  const known = LAW_SCHOOLS.some((s) => s.name === value);
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 rounded-lg border px-2 text-sm bg-surface-container-lowest outline-none ${value ? "border-outline-variant/40" : "border-amber-500 text-amber-700"} ${className}`}
    >
      <option value="">Pick school</option>
      {!known && value && <option value={value}>{value}</option>}
      {LAW_SCHOOLS.map((s) => <option key={s.name} value={s.name}>{schoolOption(s)}</option>)}
    </select>
  );
}

export default function CampusRaceManager() {
  const [race, setRace] = useState<RaceAmbassador[]>([]);
  const [passPeople, setPassPeople] = useState<PassPerson[]>([]);
  const [forms, setForms] = useState<FormApplication[]>([]);
  const [formsSql, setFormsSql] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [refs, setRefs] = useState<RaceReferral[]>([]);
  const [picked, setPicked] = useState<Record<string, string>>({}); // user_id → school
  const [busy, setBusy] = useState(false);
  const [byEmail, setByEmail] = useState({ show: false, target: "", school: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [schools, setSchools] = useState<SchoolSignups[]>([]);
  const [give, setGive] = useState<Record<string, string>>({}); // school → ambassador

  const load = useCallback(async () => {
    const [r, fa, ss] = await Promise.all([listRaceAction(), listFormApplicationsAction(), listSchoolSignupsAction()]);
    setSchools(ss.rows);
    setForms(fa.rows);
    setFormsSql(!!fa.missingSql);
    setRace(r.race);
    setPassPeople(r.passPeople);
    setErr(r.error || null);
    setNow(Date.now());
    setLoading(false);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const openRefs = async (id: string) => {
    if (open === id) return setOpen(null);
    setOpen(id);
    setRefs([]);
    const r = await listReferralsAction(id);
    setRefs(r.rows);
    if (r.error) setErr(r.error);
  };

  const run = async (fn: () => Promise<{ error?: string }>, done?: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (r.error) setErr(r.error);
    else {
      setErr(null);
      if (done) setMsg(done);
    }
    await load();
    return r;
  };

  const pending = race.filter((r) => r.status === "pending");
  const board = useMemo(
    () =>
      race
        .filter((r) => r.status === "approved" || r.status === "paused")
        .sort((a, b) => b.joined - a.joined || b.waiting - a.waiting || Date.parse(a.approved_at || a.applied_at) - Date.parse(b.approved_at || b.applied_at)),
    [race]
  );
  const shown = board.filter((r) => {
    const t = q.trim().toLowerCase();
    return !t || [r.full_name, r.school, r.code || "", r.email, r.student_id || ""].some((v) => v.toLowerCase().includes(t));
  });
  const total = board.reduce((n, r) => n + r.joined, 0);
  const today = board.reduce((n, r) => n + r.today, 0);
  const daysLeft = Math.max(0, Math.ceil((Date.parse(RACE_ENDS_AT) - now) / 86400000));
  const pickedIds = Object.keys(picked);

  const exportCsv = () => {
    const head = ["Rank", "Name", "Email", "Student ID", "School", "Level", "WhatsApp", "Code", "Joined", "Waiting", "Status"];
    const lines = board.map((r, i) => [i + 1, r.full_name, r.email, r.student_id || "", r.school, r.level || "", r.whatsapp || "", r.code || "", r.joined, r.waiting, r.status]);
    const csv = [head, ...lines].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `campus-race-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  if (loading) return <p className="text-on-surface-variant">Loading the Campus Race...</p>;

  return (
    <div className="space-y-6 max-w-5xl">
      {err && <p className="rounded-xl bg-red-50 text-red-700 border border-red-200 px-4 py-3 text-sm">{err}</p>}
      {msg && <p className="rounded-xl bg-green-50 text-green-800 border border-green-200 px-4 py-3 text-sm">{msg}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { n: total.toLocaleString("en-NG"), l: `Students from codes · goal ${RACE_GOAL.toLocaleString("en-NG")}` },
          { n: board.length, l: "Ambassadors" },
          { n: `+${today}`, l: "Joined today" },
          { n: `${daysLeft} days`, l: `Left · ends ${RACE_ENDS_LABEL}` },
        ].map((k) => (
          <div key={k.l} className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest px-4 py-3">
            <b className="font-headline text-2xl font-extrabold block">{k.n}</b>
            <span className="text-xs font-semibold text-on-surface-variant">{k.l}</span>
          </div>
        ))}
      </div>

      {formsSql && (
        <p className="rounded-xl bg-amber-50 text-amber-900 border border-amber-200 px-4 py-3 text-sm">
          To receive applications from the public form, run <b>20270101_race_applications.sql</b> in Supabase.
        </p>
      )}

      {pending.length + forms.length > 0 && (
        <section className="rounded-2xl border-[1.5px] border-amber-300 bg-amber-50/60 p-4">
          <h3 className="font-bold text-sm flex items-center gap-2 text-amber-900"><UserPlus className="w-4 h-4" /> {pending.length + forms.length} application{pending.length + forms.length > 1 ? "s" : ""} waiting</h3>
          <div className="divide-y divide-amber-200/70 mt-2">
            {forms.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <div className="flex-1 min-w-[220px]">
                  <b>{p.full_name}</b> <span className="text-on-surface-variant text-xs">{p.email}</span>
                  <div className="text-on-surface-variant text-xs mt-0.5">
                    {schoolLabel(p.school)} · {p.level || "level not given"} · applied {ago(p.created_at)} ·{" "}
                    {waLink(p.whatsapp) ? <a href={waLink(p.whatsapp)!} target="_blank" rel="noreferrer" className="text-primary underline">{p.whatsapp}</a> : p.whatsapp}
                    {" · "}
                    {p.has_account ? <span className="text-green-700 font-semibold">Has an account</span> : <span className="font-semibold">No account yet: approving makes one</span>}
                  </div>
                </div>
                <button disabled={busy} onClick={() => run(() => approveFormApplicationAction(p.id), `Approved ${p.full_name}. Their welcome email is on its way.`)} className="h-9 px-4 rounded-lg bg-primary text-on-primary font-bold text-xs cursor-pointer disabled:opacity-50">Approve</button>
                <button disabled={busy} onClick={() => run(() => declineFormApplicationAction(p.id))} className="h-9 px-4 rounded-lg border border-primary/30 text-primary font-bold text-xs cursor-pointer disabled:opacity-50">Decline</button>
              </div>
            ))}
            {pending.map((p) => (
              <div key={p.user_id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <div className="flex-1 min-w-[220px]">
                  <b>{p.full_name || p.email}</b>{" "}
                  <span className="text-on-surface-variant text-xs">
                    · {schoolLabel(p.school)} · {p.level || "level not given"} · applied {ago(p.applied_at)}
                    {p.whatsapp && <> · {waLink(p.whatsapp) ? <a href={waLink(p.whatsapp)!} target="_blank" rel="noreferrer" className="text-primary underline">{p.whatsapp}</a> : p.whatsapp}</>}
                  </span>
                </div>
                <button disabled={busy} onClick={() => run(() => approveApplicationAction(p.user_id), `Approved ${p.full_name || p.email}.`)} className="h-9 px-4 rounded-lg bg-primary text-on-primary font-bold text-xs cursor-pointer disabled:opacity-50">Approve</button>
                <button disabled={busy} onClick={() => run(() => declineApplicationAction(p.user_id))} className="h-9 px-4 rounded-lg border border-primary/30 text-primary font-bold text-xs cursor-pointer disabled:opacity-50">Decline</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4">
        <div className="flex flex-wrap gap-2 mb-3">
          <div className="flex-1 min-w-[220px] h-10 rounded-xl border border-outline-variant/30 flex items-center gap-2 px-3 text-sm">
            <Search className="w-4 h-4 text-on-surface-variant" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, school or code" className="flex-1 bg-transparent outline-none" />
          </div>
          <button onClick={() => setByEmail((b) => ({ ...b, show: !b.show }))} className="h-10 px-4 rounded-xl border border-primary/30 text-primary font-bold text-sm flex items-center gap-2 cursor-pointer"><UserPlus className="w-4 h-4" /> Add by email or LM ID</button>
          <button onClick={exportCsv} className="h-10 px-4 rounded-xl border border-primary/30 text-primary font-bold text-sm flex items-center gap-2 cursor-pointer"><Download className="w-4 h-4" /> Export</button>
        </div>

        {byEmail.show && (
          <div className="flex flex-wrap gap-2 items-center mb-3 rounded-xl bg-surface-container-low p-3">
            <input value={byEmail.target} onChange={(e) => setByEmail({ ...byEmail, target: e.target.value })} placeholder="Email or LM00001" className="h-9 flex-1 min-w-[200px] rounded-lg border border-outline-variant/40 px-3 text-sm bg-surface-container-lowest outline-none" />
            <SchoolSelect value={byEmail.school} onChange={(v) => setByEmail({ ...byEmail, school: v })} />
            <button
              disabled={busy || !byEmail.target.trim() || !byEmail.school}
              onClick={async () => {
                const r = await run(() => addByEmailAction(byEmail.target, byEmail.school));
                if (!r.error) {
                  setMsg(`Added. Their code is ${(r as { code?: string }).code}.`);
                  setByEmail({ show: false, target: "", school: "" });
                }
              }}
              className="h-9 px-4 rounded-lg bg-primary text-on-primary font-bold text-xs cursor-pointer disabled:opacity-40"
            >
              Add to the race
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10.5px] uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/20">
                <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Ambassador</th><th className="py-2 pr-2">School</th><th className="py-2 pr-2">Code</th>
                <th className="py-2 pr-2">Joined</th><th className="py-2 pr-2">Waiting</th><th className="py-2 pr-2" title="Sign-ups from before the race, inside Waiting">Before race</th><th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={8} className="py-6 text-center text-on-surface-variant">{board.length ? "No match." : "No ambassadors yet. Approve an application or add people below."}</td></tr>
              )}
              {shown.map((r) => {
                const rank = board.indexOf(r) + 1;
                const flagged = r.top_device_count >= FLAG_AT;
                return (
                  <Fragment key={r.user_id}>
                    <tr onClick={() => openRefs(r.user_id)} className="border-b border-outline-variant/10 cursor-pointer hover:bg-surface-container-low">
                      <td className="py-2.5 pr-2 font-bold">{rank}</td>
                      <td className="py-2.5 pr-2"><b>{r.full_name || r.email}</b><div className="text-[11px] text-on-surface-variant">{r.student_id || r.email}</div></td>
                      <td className="py-2.5 pr-2">{schoolLabel(r.school)}</td>
                      <td className="py-2.5 pr-2"><span className="font-mono text-xs font-bold bg-surface-container-high px-2 py-1 rounded">{r.code}</span></td>
                      <td className="py-2.5 pr-2 font-headline font-extrabold text-primary">{r.joined}</td>
                      <td className="py-2.5 pr-2 font-bold">{r.waiting}</td>
                      <td className="py-2.5 pr-2 text-on-surface-variant">{r.pre_race || 0}</td>
                      <td className="py-2.5">
                        {r.status === "paused" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg bg-surface-container-high text-on-surface-variant"><PauseCircle className="w-3.5 h-3.5" /> Paused</span>
                        ) : flagged ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg bg-red-50 text-red-700"><Flag className="w-3.5 h-3.5" /> Check: {r.top_device_count} from one phone</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg bg-green-50 text-green-700"><CircleCheck className="w-3.5 h-3.5" /> OK</span>
                        )}
                      </td>
                    </tr>
                    {open === r.user_id && (
                      <tr className="bg-surface-container-low">
                        <td colSpan={8} className="p-3">
                          <div className="flex flex-wrap gap-2 mb-3 text-xs">
                            {waLink(r.whatsapp) && <a href={waLink(r.whatsapp)!} target="_blank" rel="noreferrer" className="h-8 px-3 rounded-lg bg-green-600 text-white font-bold flex items-center">WhatsApp {r.whatsapp}</a>}
                            <button disabled={busy} onClick={() => run(() => setPausedAction(r.user_id, r.status !== "paused"))} className="h-8 px-3 rounded-lg border border-outline-variant/40 font-bold flex items-center gap-1 cursor-pointer">
                              {r.status === "paused" ? <><PlayCircle className="w-3.5 h-3.5" /> Resume code</> : <><PauseCircle className="w-3.5 h-3.5" /> Pause code</>}
                            </button>
                            <button disabled={busy} onClick={() => confirm(`Take ${r.full_name} out of the race? Their sign-ups will no longer count.`) && run(() => removeFromRaceAction(r.user_id))} className="h-8 px-3 rounded-lg border border-red-300 text-red-700 font-bold flex items-center gap-1 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" /> Remove from race
                            </button>
                          </div>
                          {refs.length === 0 ? (
                            <p className="text-xs text-on-surface-variant">No one has signed up with this code yet.</p>
                          ) : (
                            <table className="w-full text-xs">
                              <thead><tr className="text-left text-on-surface-variant"><th className="py-1">Student</th><th>Signed up</th><th>Opened app</th><th>Phone</th><th></th></tr></thead>
                              <tbody>
                                {refs.map((f) => (
                                  <tr key={f.user_id} className={`border-t border-outline-variant/10 ${f.removed_at ? "opacity-50 line-through" : ""}`}>
                                    <td className="py-1.5">{f.full_name || "—"} <span className="text-on-surface-variant">{f.email}</span></td>
                                    <td>{ago(f.created_at)}</td>
                                    <td>{f.on_waitlist ? <span className="font-semibold text-amber-700">On waitlist, no account yet</span> : f.activated_at ? ago(f.activated_at) : "Not yet"}</td>
                                    <td>{f.device_count >= FLAG_AT ? <span className="text-red-700 font-bold">Shared with {f.device_count - 1} others</span> : f.device_id ? "Own phone" : "—"}</td>
                                    <td className="text-right">
                                      {!f.on_waitlist && <button
                                        disabled={busy}
                                        onClick={async () => {
                                          await run(() => setReferralRemovedAction(f.user_id, !f.removed_at));
                                          setRefs((await listReferralsAction(r.user_id)).rows);
                                        }}
                                        className="inline-flex items-center gap-1 font-bold text-primary no-underline cursor-pointer"
                                      >
                                        {f.removed_at ? <><RotateCcw className="w-3 h-3" /> Put back</> : <><X className="w-3 h-3" /> Remove</>}
                                      </button>}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11.5px] text-on-surface-variant mt-2">Tap an ambassador to see who joined with their code, remove fake sign-ups, or pause their code.</p>
      </section>

      {schools.length > 0 && (
        <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4">
          <h3 className="font-headline font-extrabold">Schools whose ambassador isn&apos;t on the race yet</h3>
          <p className="text-xs text-on-surface-variant mt-1 mb-3">
            Before race: sign-ups from before the race. Waiting: on the waitlist, no account yet. Joined: opened the app on their phone. When the school&apos;s ambassador is on the race, pick them and press Give: Before race goes into their Waiting, and everyone who joined counts as Joined for them.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/20"><th className="py-2 pr-2">#</th><th className="py-2 pr-2">School</th><th className="py-2 pr-2">Before race</th><th className="py-2 pr-2">Waiting</th><th className="py-2 pr-2">Joined</th><th className="py-2">Give to ambassador</th></tr></thead>
              <tbody>
                {schools.map((s, i) => {
                  const owner = s.given_to ? board.find((b) => b.user_id === s.given_to) : null;
                  return (
                    <tr key={s.school} className="border-b border-outline-variant/10">
                      <td className="py-2.5 pr-2 font-bold">{i + 1}</td>
                      <td className="py-2.5 pr-2">{s.school}</td>
                      <td className="py-2.5 pr-2 font-headline font-extrabold text-primary">{s.signups}</td>
                      <td className="py-2.5 pr-2 font-bold">{s.given_to ? "-" : s.waiting}</td>
                      <td className="py-2.5 pr-2 font-bold text-green-700">{s.given_to ? "-" : s.joined}</td>
                      <td className="py-2.5">
                        {s.given_to ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg bg-green-50 text-green-700"><CircleCheck className="w-3.5 h-3.5" /> Given to {owner ? owner.full_name || owner.email : "an ambassador"}</span>
                        ) : (
                          <div className="flex gap-2 items-center">
                            <select value={give[s.school] || ""} onChange={(e) => setGive((g) => ({ ...g, [s.school]: e.target.value }))} className="h-9 rounded-lg border border-outline-variant/40 px-2 text-sm bg-surface-container-lowest outline-none max-w-[16rem]">
                              <option value="">Pick an ambassador</option>
                              {board.map((b) => <option key={b.user_id} value={b.user_id}>{(b.full_name || b.email) + " · " + schoolLabel(b.school)}</option>)}
                            </select>
                            <button
                              disabled={busy || !give[s.school]}
                              onClick={() => {
                                const who = board.find((b) => b.user_id === give[s.school]);
                                const name = who?.full_name || who?.email;
                                if (!confirm(`Give ${s.school} to ${name}? ${s.signups} go into their Waiting${s.joined ? ` and ${s.joined} count as Joined` : ""}.`)) return;
                                run(() => giveSchoolSignupsAction(s.school, give[s.school]), `${s.school} given to ${name}.`);
                              }}
                              className="h-9 px-4 rounded-lg bg-primary text-on-primary font-bold text-xs cursor-pointer disabled:opacity-40"
                            >
                              Give
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {passPeople.length > 0 && (
        <section className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4">
          <h3 className="font-headline font-extrabold">Add from my ambassadors</h3>
          <p className="text-xs text-on-surface-variant mt-1 mb-3">People from your ambassador passes. They already have accounts. Adding them gives them a code and normal app access.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/20"><th className="py-2 w-8"></th><th>Name</th><th>School</th><th>Pass</th></tr></thead>
              <tbody>
                {passPeople.map((p) => {
                  const on = p.user_id in picked;
                  return (
                    <tr key={p.user_id} className="border-b border-outline-variant/10">
                      <td className="py-2">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setPicked((s) => {
                            const n = { ...s };
                            if (on) delete n[p.user_id];
                            else n[p.user_id] = p.school;
                            return n;
                          })}
                          className="w-4 h-4 accent-[#6e00c1]"
                          aria-label={`Add ${p.full_name}`}
                        />
                      </td>
                      <td><b>{p.full_name || p.email}</b><div className="text-[11px] text-on-surface-variant">{p.email}</div></td>
                      <td className="py-2 pr-2">
                        <SchoolSelect value={on ? picked[p.user_id] : p.school} onChange={(v) => setPicked((s) => ({ ...s, [p.user_id]: v }))} className="w-full max-w-[260px]" />
                      </td>
                      <td><span className={`text-xs font-bold px-2 py-1 rounded-lg ${p.pass === "Approved" ? "bg-green-50 text-green-700" : "bg-surface-container-high text-on-surface-variant"}`}>{p.pass}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end mt-3">
            <button
              disabled={busy || pickedIds.length === 0}
              onClick={async () => {
                const list = pickedIds.map((id) => ({ userId: id, school: picked[id] || "" }));
                if (list.some((x) => !x.school)) return setErr("Pick a school for everyone you ticked.");
                const r = await run(() => addToRaceAction(list));
                if (!r.error) {
                  setMsg(`Added ${list.length} to the race. They'll see their code next time they open the app.`);
                  setPicked({});
                }
              }}
              className="h-10 px-5 rounded-xl bg-primary text-on-primary font-bold text-sm cursor-pointer disabled:opacity-40"
            >
              Add {pickedIds.length || ""} to the race
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
