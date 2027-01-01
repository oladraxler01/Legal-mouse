"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Clock, Copy, Download, Megaphone, PauseCircle, Share2, Target, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { LAW_SCHOOLS, schoolOption, RACE_ENDS_LABEL, RACE_LEVELS, RACE_PRIZES, naira, raceEnded, refLink, schoolLabel } from "@/lib/race";

type Me = {
  status: "pending" | "approved" | "declined" | "paused";
  code: string | null;
  school: string;
  rank: number | null;
  total_ambassadors: number | null;
  joined: number | null;
  waiting: number | null;
  today: number | null;
  next_name: string | null;
  next_joined: number | null;
  next_waiting: number | null;
};
type Row = { rank: number; name: string; school: string; joined: number; waiting: number; is_me: boolean | null };

function Rank({ n }: { n: number }) {
  const tone = n === 1 ? "bg-[#fdf3d8] text-[#a36f00]" : n === 2 ? "bg-[#eef1f4] text-[#5f6872]" : n === 3 ? "bg-[#f8ebdf] text-[#97571f]" : "bg-surface-container-high text-on-surface-variant";
  return <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold ${tone}`}>{n}</span>;
}

/** Everyone on the race, in order. */
function Board({ rows }: { rows: Row[] }) {
  return (
    <section className="px-4 mt-5">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="font-headline font-extrabold text-base">Everyone on the race</h2>
        <span className="text-xs font-semibold text-on-surface-variant">Updates every minute</span>
      </div>
      <div className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl overflow-hidden divide-y divide-outline-variant/10">
        {rows.length === 0 && <p className="px-4 py-6 text-center text-sm text-on-surface-variant">No ambassadors on the race yet.</p>}
        {rows.map((r) => {
          const prize = r.rank <= 3 ? RACE_PRIZES[r.rank - 1] : null;
          return (
            <div key={r.rank} className={`flex items-center gap-3 px-3 py-2.5 ${r.is_me ? "bg-primary/5" : ""}`}>
              <Rank n={r.rank} />
              <div className="flex-1 min-w-0">
                <b className="flex items-center gap-1.5 text-sm min-w-0">
                  <span className="truncate">{r.is_me ? "You" : r.name}</span>
                  {prize && <span className="shrink-0 text-[10px] font-extrabold text-[#a36f00] bg-[#fdf3d8] rounded-md px-1.5 py-px">{naira(prize)}</span>}
                </b>
                <span className="text-[11px] text-on-surface-variant">{schoolLabel(r.school)}</span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-headline font-extrabold text-primary block leading-tight">{Number(r.joined)}</span>
                <span className="text-[10px] text-on-surface-variant block">joined</span>
                {Number(r.waiting) > 0 && <span className="text-[10.5px] font-bold text-amber-600 block">{Number(r.waiting)} waiting</span>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function RacePage() {
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [board, setBoard] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data: u }, mine, lb] = await Promise.all([
      supabase.auth.getUser(),
      supabase.rpc("race_me"),
      supabase.rpc("race_leaderboard", { p_limit: 300 }),
    ]);
    if (mine.error && /race_me|function|schema cache/i.test(mine.error.message)) setMissing(true);
    setMe(((mine.data as Me[] | null) || [])[0] || null);
    setBoard((lb.data as Row[] | null) || []);
    const uid = u.user?.id;
    if (uid) {
      const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
      setName((p?.full_name as string) || (u.user?.user_metadata?.full_name as string) || "");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  if (loading) return <div className="min-h-screen bg-surface p-10 text-center text-on-surface-variant">Loading the Campus Race...</div>;

  if (missing) {
    return (
      <div className="min-h-screen bg-surface px-5 py-10 text-center">
        <Trophy className="w-10 h-10 text-primary mx-auto" />
        <h1 className="font-headline text-2xl font-extrabold mt-3">The Campus Race starts soon</h1>
        <p className="text-sm text-on-surface-variant mt-2">Check back in a little while.</p>
      </div>
    );
  }

  const approved = me && (me.status === "approved" || me.status === "paused") && me.code;
  if (!approved) {
    if (applying && me?.status !== "pending") return <Apply me={me} name={name} onBack={() => setApplying(false)} onDone={() => { setApplying(false); load(); }} />;
    return (
      <div className="min-h-screen bg-surface text-on-surface pb-32 max-w-2xl">
        <section className="bg-gradient-to-br from-[#6e00c1] to-[#4a0086] text-white px-5 pt-6 pb-6 md:rounded-b-3xl">
          <div className="text-[11px] font-extrabold tracking-[0.14em] opacity-80">CAMPUS RACE</div>
          <h1 className="font-headline text-2xl font-extrabold mt-2">Who&apos;s leading right now</h1>
          <div className="text-sm opacity-90 mt-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {board.length} ambassador{board.length === 1 ? "" : "s"} · ends {RACE_ENDS_LABEL}</div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {RACE_PRIZES.map((p, i) => <span key={p} className="bg-white/15 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold">{ordinal(i + 1)} {naira(p)}</span>)}
          </div>
        </section>
        {me?.status === "pending" && (
          <div className="mx-4 mt-4 rounded-2xl border border-green-200 bg-green-50 text-green-900 px-4 py-3 text-sm flex gap-2">
            <Check className="w-5 h-5 shrink-0" /> Application sent for {schoolLabel(me.school)}. You&apos;ll get a notification when you&apos;re approved.
          </div>
        )}
        <Board rows={board} />
        {me?.status !== "pending" && !raceEnded() && (
          <div className="px-4 mt-5">
            <button onClick={() => setApplying(true)} className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-2 cursor-pointer">
              <Megaphone className="w-4 h-4" /> Become an ambassador for your school
            </button>
          </div>
        )}
      </div>
    );
  }

  const link = refLink(me.code!);
  const joined = me.joined ?? 0;
  const rank = me.rank ?? 0;
  const ended = raceEnded();
  const prizeAbove = rank > 1 && rank - 1 <= 3 ? RACE_PRIZES[rank - 2] : null;
  // Before launch everyone has 0 joined, so the gap is in Waiting.
  const byJoined = me.next_joined != null && me.next_joined > joined;
  const gap = me.next_joined == null ? 0 : byJoined ? me.next_joined - joined + 1 : Math.max(1, (me.next_waiting ?? 0) - (me.waiting ?? 0) + 1);
  const share = async () => {
    const text = `Study law smarter with Legal Mouse: notes for your courses, cases, statutes and an AI legal assistant. Join with my code ${me.code}:`;
    if (navigator.share) {
      await navigator.share({ title: "Legal Mouse", text, url: link }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, "_blank");
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface pb-32 max-w-2xl">
      <section className="bg-gradient-to-br from-[#6e00c1] to-[#4a0086] text-white px-5 pt-6 pb-6 md:rounded-b-3xl">
        <div className="text-[11px] font-extrabold tracking-[0.14em] opacity-80">YOUR CAMPUS RACE</div>
        <div className="flex items-end justify-between mt-2">
          <div>
            <div className="font-headline text-5xl font-extrabold leading-none">#{rank || "–"}</div>
            <div className="text-sm opacity-90 mt-1">of {me.total_ambassadors ?? 0} ambassadors</div>
          </div>
          <div className="text-right">
            <div className="font-headline text-3xl font-extrabold leading-none">{joined}</div>
            <div className="text-xs opacity-90 mt-1">{joined === 1 ? "student joined" : "students joined"}</div>
          </div>
        </div>
        <div className="bg-white/15 rounded-xl px-3 py-2.5 mt-4 text-[13px] flex gap-2 items-center">
          {ended ? (
            <><Trophy className="w-4 h-4 shrink-0" /> The race has ended. We&apos;ll contact the winners on WhatsApp.</>
          ) : rank === 1 ? (
            <><Trophy className="w-4 h-4 shrink-0" /> You&apos;re in 1st place. Keep going to stay ahead.</>
          ) : me.next_name ? (
            <><Target className="w-4 h-4 shrink-0" /><span><b>{gap} more{byJoined ? "" : " sign-ups"}</b> to pass {me.next_name} for {ordinal(rank - 1)} place{prizeAbove ? ` and ${naira(prizeAbove)}` : ""}</span></>
          ) : (
            <><Target className="w-4 h-4 shrink-0" /> Share your code to get your first students.</>
          )}
        </div>
        <div className="flex justify-between text-[11.5px] font-semibold mt-3 opacity-90">
          <span>Top 3 win {RACE_PRIZES.map(naira).join(", ")}</span>
          <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Ends {RACE_ENDS_LABEL}</span>
        </div>
      </section>

      {me.status === "paused" && (
        <div className="mx-4 mt-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm flex gap-2">
          <PauseCircle className="w-5 h-5 shrink-0" /> Your code is paused while we check some sign-ups. Message the Legal Mouse team if you have questions.
        </div>
      )}

      <section className="px-4 mt-4">
        <div className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-4">
          <div className="text-sm font-extrabold">Your invite code</div>
          <div className="flex items-center gap-3 bg-primary/5 border-[1.5px] border-dashed border-primary/40 rounded-xl px-3 py-2.5 mt-2.5">
            <div className="flex-1 min-w-0">
              <div className="font-headline text-xl font-extrabold tracking-wider text-primary">{me.code}</div>
              <div className="text-[11.5px] text-on-surface-variant truncate">{link.replace("https://", "")}</div>
            </div>
            <button onClick={copy} aria-label="Copy link" className="w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-primary flex items-center justify-center cursor-pointer">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <button onClick={share} className="h-11 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center justify-center gap-2 cursor-pointer">
              <Share2 className="w-4 h-4" /> Share link
            </button>
            <a href="/api/race/flyer" download={`Legal-Mouse-${me.code}.png`} className="h-11 rounded-xl border-[1.5px] border-primary/20 text-primary font-bold text-sm flex items-center justify-center gap-2">
              <Download className="w-4 h-4" /> Get my flyer
            </a>
          </div>
        </div>
      </section>

      <section className="px-4 mt-4">
        <div className="grid grid-cols-3 gap-2">
          {[
            { n: joined, l: "Joined", d: "Count for the prize", c: "" },
            { n: me.waiting ?? 0, l: "Waiting", d: "Signed up, app not opened yet", c: "text-amber-600" },
            { n: `+${me.today ?? 0}`, l: "Today", d: "Joined since midnight", c: "text-green-700" },
          ].map((s) => (
            <div key={s.l} className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl px-2 py-3 text-center">
              <b className={`font-headline text-2xl font-extrabold block ${s.c}`}>{s.n}</b>
              <span className="text-[12px] font-bold text-on-surface block">{s.l}</span>
              <span className="text-[10.5px] text-on-surface-variant leading-tight block mt-0.5">{s.d}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-2xl bg-surface-container-low px-4 py-3 text-[12.5px] text-on-surface-variant leading-relaxed">
          <b className="text-on-surface">How a student counts for you</b>
          <ol className="mt-1.5 space-y-1 list-decimal pl-4">
            <li>They sign up with your link or code. They show under <b className="text-amber-600">Waiting</b>.</li>
            <li>They open the Legal Mouse app for the first time. They move to <b className="text-on-surface">Joined</b>.</li>
            <li>Only <b className="text-on-surface">Joined</b> counts for your rank and the prize. Remind your Waiting friends to open the app.</li>
          </ol>
        </div>
      </section>

      <Board rows={board} />
    </div>
  );
}

function ordinal(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

function Apply({ me, name, onBack, onDone }: { me: Me | null; name: string; onBack: () => void; onDone: () => void }) {
  const [school, setSchool] = useState(me?.school || "");
  const [other, setOther] = useState("");
  const [level, setLevel] = useState("");
  const [phone, setPhone] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const ended = raceEnded();
  const finalSchool = school === "Other" ? other.trim() : school;
  const submit = async () => {
    setErr(null);
    if (!finalSchool) return setErr("Please choose your school.");
    if (phone.replace(/\D/g, "").length < 10) return setErr("Please enter your WhatsApp number.");
    if (!level) return setErr("Please choose your level.");
    if (!agree) return setErr("Please tick the box to continue.");
    setBusy(true);
    const { error } = await createClient().rpc("race_apply", { p_school: finalSchool, p_level: level, p_whatsapp: phone.trim() });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface px-4 py-5 pb-32 max-w-lg">
      <button onClick={onBack} className="inline-flex items-center gap-2 font-bold text-sm mb-4 cursor-pointer"><ArrowLeft className="w-5 h-5" /> Campus Race</button>
      <h1 className="font-headline text-2xl font-extrabold leading-tight">Become your campus ambassador</h1>
      <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
        Invite law students from your school. The top 3 ambassadors on {RACE_ENDS_LABEL} win {RACE_PRIZES.map(naira).join(", ")}.
      </p>
      {me?.status === "declined" && (
        <p className="mt-3 text-sm rounded-xl bg-amber-50 text-amber-900 border border-amber-200 px-3 py-2">Your last application wasn&apos;t approved. You can apply again.</p>
      )}
      {ended ? (
        <p className="mt-6 text-sm font-semibold">The Campus Race has ended. Thank you for your interest.</p>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-4 mt-5 space-y-4">
          <div>
            <div className="text-xs font-bold text-on-surface-variant mb-1.5">Your name</div>
            <div className="h-11 rounded-xl bg-surface-container-high flex items-center px-3 text-sm">
              {name || "Your profile name"}
              <span className="ml-auto text-[11px] text-on-surface-variant">from your profile</span>
            </div>
          </div>
          <label className="block">
            <div className="text-xs font-bold text-on-surface-variant mb-1.5">Your school</div>
            <select value={school} onChange={(e) => setSchool(e.target.value)} className="w-full h-11 rounded-xl border-[1.5px] border-outline-variant/40 focus:border-primary bg-surface-container-lowest px-3 text-sm outline-none">
              <option value="">Choose your school</option>
              {LAW_SCHOOLS.map((s) => <option key={s.name} value={s.name}>{schoolOption(s)}</option>)}
              <option value="Other">Other</option>
            </select>
            {school === "Other" && (
              <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={120} placeholder="Type your school's name" className="mt-2 w-full h-11 rounded-xl border-[1.5px] border-outline-variant/40 focus:border-primary bg-surface-container-lowest px-3 text-sm outline-none" />
            )}
          </label>
          <label className="block">
            <div className="text-xs font-bold text-on-surface-variant mb-1.5">WhatsApp number <span className="font-medium">(so we can reach you and pay you)</span></div>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={20} placeholder="0803 123 4567" className="w-full h-11 rounded-xl border-[1.5px] border-outline-variant/40 focus:border-primary bg-surface-container-lowest px-3 text-sm outline-none" />
          </label>
          <div>
            <div className="text-xs font-bold text-on-surface-variant mb-1.5">Your level</div>
            <div className="flex flex-wrap gap-1.5">
              {RACE_LEVELS.map((l) => (
                <button key={l} type="button" onClick={() => setLevel(l)} className={`px-3 h-9 rounded-xl text-[13px] font-bold cursor-pointer ${level === l ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <label className="flex gap-2.5 items-start text-xs leading-relaxed text-on-surface-variant cursor-pointer">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#6e00c1]" />
            I&apos;ll only invite real law students. Fake sign-ups are removed and can cost me my place.
          </label>
          {err && <p className="text-sm text-red-600 font-medium">{err}</p>}
          <button onClick={submit} disabled={busy} className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer">
            <Megaphone className="w-4 h-4" /> {busy ? "Sending..." : "Send application"}
          </button>
        </div>
      )}
    </div>
  );
}
