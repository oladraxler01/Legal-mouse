"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { HOME_TOUR, PAGE_TOURS, TOUR_EVENT, findTarget, markTourSeen, setVoicePref, tourSeen, voicePref, type Tour } from "@/lib/tours";
import { useMyCourses } from "@/lib/coursesClient";
import { createClient } from "@/lib/supabase";
import { prefetchSpeech, useVoice } from "@/lib/useVoice";

const ALL = [HOME_TOUR, ...PAGE_TOURS];
const tourFor = (path: string) => ALL.find((t) => t.path(path));
const setMore = (open: boolean) => window.dispatchEvent(new CustomEvent("lm-more-menu", { detail: open }));
const isPhone = () => window.matchMedia("(max-width: 767px)").matches;

const say = (t: { title: string; text: string }) => `${t.title}. ${t.text}`;

type Rect = { x: number; y: number; w: number; h: number };

/** Runs the app tours: a ring around one thing at a time, a short explanation, read out loud if the student wants. */
export default function TourHost() {
  const pathname = usePathname();
  const router = useRouter();
  const { speak: voiceSpeak, stop: hush } = useVoice();
  const speak = useCallback((text: string) => void voiceSpeak(text, "mouse"), [voiceSpeak]);
  const courses = useMyCourses();
  const [tour, setTour] = useState<Tour | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [welcome, setWelcome] = useState<"start" | "done" | null>(null);
  const [voice, setVoice] = useState(false);
  const [name, setName] = useState("");
  const [helpFor, setHelpFor] = useState<Tour | null>(null);
  const dir = useRef(1);
  const moreOpen = useRef(false);

  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => setName(((data.session?.user.user_metadata?.full_name as string) || "").trim().split(/\s+/)[0] || ""));
  }, []);

  const close = useCallback((t: Tour | null, finished: boolean) => {
    hush();
    if (moreOpen.current) setMore(false);
    moreOpen.current = false;
    if (t) markTourSeen(t.id);
    setTour(null);
    setRect(null);
    if (t?.id === "home" && finished) setWelcome("done");
  }, [hush]);

  const begin = useCallback((t: Tour) => {
    setVoice(!!voicePref());
    dir.current = 1;
    setIndex(0);
    setTour(t);
  }, []);

  // Start tours on their own the first time, and when asked (Profile, the ? button).
  useEffect(() => {
    const t = tourFor(pathname);
    const wait = setTimeout(() => {
      setHelpFor(t && t.help ? t : null);
      if (!t || tour || welcome) return;
      // Wait until we know whether they still have to pick courses, and never start on the course pages.
      if (!courses || (courses.enabled && courses.needsPick) || pathname.startsWith("/courses")) return;
      if (t.id === "home") {
        if (!tourSeen("home")) {
          setVoice(voicePref() ?? true);
          setWelcome("start");
        }
      } else if (tourSeen("home") && !tourSeen(t.id)) {
        begin(t);
      }
    }, 1200);
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, courses]);

  // If the course picker opens while the welcome card is up, hide the card; it comes back on the dashboard.
  useEffect(() => {
    if (welcome !== "start") return;
    if (pathname !== "/dashboard" || (courses?.enabled && courses.needsPick)) setWelcome(null); // eslint-disable-line react-hooks/set-state-in-effect -- follows navigation
  }, [pathname, courses, welcome]);

  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id === "home") {
        if (pathname !== "/dashboard") router.push("/dashboard");
        setVoice(voicePref() ?? true);
        setTimeout(() => setWelcome("start"), pathname === "/dashboard" ? 0 : 1400);
        return;
      }
      const t = ALL.find((x) => x.id === id);
      if (t) begin(t);
    };
    window.addEventListener(TOUR_EVENT, on);
    return () => window.removeEventListener(TOUR_EVENT, on);
  }, [pathname, router, begin]);

  // Leaving the page ends its tour.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname && tour && !tour.path(pathname)) close(tour, false);
    lastPath.current = pathname;
  }, [pathname, tour, close]);

  // Show the current step: open/close the More menu, find the target, skip it if it isn't there.
  useEffect(() => {
    if (!tour) return;
    const step = tour.steps[index];
    if (!step) {
      const end = setTimeout(() => close(tour, true), 0);
      return () => clearTimeout(end);
    }
    let alive = true;
    const wantMore = !!step.more && isPhone();
    if (wantMore !== moreOpen.current) {
      setMore(wantMore);
      moreOpen.current = wantMore;
    }
    const t = setTimeout(() => {
      if (!alive) return;
      const el = findTarget(step.target);
      if (!el) {
        const next = index + dir.current;
        if (next < 0) setIndex(0);
        else setIndex(next);
        return;
      }
      const r0 = el.getBoundingClientRect();
      if (r0.top < 60 || r0.bottom > window.innerHeight - 90) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
      const measure = () => {
        const r = el.getBoundingClientRect();
        setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
      };
      measure();
      if (voice) {
        speak(say(step));
        const next = tour.steps[index + 1];
        if (next) prefetchSpeech(say(next));
      }
    }, wantMore || step.more ? 420 : 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [tour, index, voice, close, speak]);

  // Keep the ring on its target while the page moves.
  useEffect(() => {
    if (!tour) return;
    const step = tour.steps[index];
    const update = () => {
      const el = findTarget(step?.target);
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect((o) => (o && Math.abs(o.x - r.left) < 1 && Math.abs(o.y - r.top) < 1 && Math.abs(o.w - r.width) < 1 ? o : { x: r.left, y: r.top, w: r.width, h: r.height }));
    };
    const id = setInterval(update, 400);
    window.addEventListener("resize", update);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", update);
    };
  }, [tour, index]);

  const go = (d: number) => {
    hush();
    dir.current = d;
    setRect(null);
    setIndex((i) => Math.max(0, i + d));
  };

  const toggleVoice = () => {
    const v = !voice;
    setVoice(v);
    setVoicePref(v);
    if (!v) hush();
    else if (tour?.steps[index]) speak(say(tour.steps[index]));
  };

  /* ── Welcome and finish cards (main tour) ── */
  if (welcome) {
    const start = welcome === "start";
    return (
      <div className="fixed inset-0 z-[10060] flex items-center justify-center p-5">
        <div className="absolute inset-0 bg-[#12081e]/60 backdrop-blur-sm" />
        <div className="relative w-full max-w-sm bg-surface-container-lowest rounded-[28px] px-5 pb-5 pt-12 text-center shadow-2xl mt-10">
          {start ? (
            <Image src="/images/mouse-avatar.png" alt="" width={84} height={84} className="absolute left-1/2 -translate-x-1/2 -top-10 rounded-full border-4 border-primary/15 bg-white" />
          ) : (
            <span className="absolute left-1/2 -translate-x-1/2 -top-8 w-16 h-16 rounded-full bg-green-700 text-white flex items-center justify-center shadow-lg">
              <Check className="w-8 h-8" />
            </span>
          )}
          <h2 className="font-headline font-extrabold text-xl text-on-surface">
            {start ? `Hi${name ? ` ${name}` : ""}, I'm Legal Mouse` : `You're all set${name ? `, ${name}` : ""}`}
          </h2>
          <p className="text-sm text-on-surface-variant mt-1.5 mb-4">
            {start ? "Want a quick look around? It takes about a minute." : "Start with your notes, or ask the Assistant anything."}
          </p>
          {start && (
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { v: true, icon: Volume2, label: "Listen", sub: "I'll read each step out loud" },
                { v: false, icon: BookOpen, label: "Read", sub: "Just show the text" },
              ].map((o) => (
                <button
                  key={o.label}
                  onClick={() => {
                    setVoice(o.v);
                    if (o.v) prefetchSpeech(say(HOME_TOUR.steps[0]));
                  }}
                  aria-pressed={voice === o.v}
                  className={`rounded-2xl border-[1.5px] px-2 py-3 flex flex-col items-center gap-1 cursor-pointer ${voice === o.v ? "border-primary bg-primary/5 text-primary" : "border-outline-variant/40 text-on-surface"}`}
                >
                  <o.icon className="w-5 h-5" />
                  <b className="text-sm">{o.label}</b>
                  <small className="text-[10.5px] text-on-surface-variant leading-tight">{o.sub}</small>
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => {
              if (start) {
                setVoicePref(voice);
                setWelcome(null);
                begin(HOME_TOUR);
              } else {
                setWelcome(null);
                router.push("/notes");
              }
            }}
            className="mt-4 w-full h-12 rounded-2xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            {start ? "Start the tour" : "Go to my notes"}
          </button>
          <button
            onClick={() => {
              if (start) markTourSeen("home");
              setWelcome(null);
            }}
            className="mt-3 text-xs font-semibold text-on-surface-variant flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
          >
            {start ? "Not now" : (<><RotateCcw className="w-3.5 h-3.5" /> Replay the tour anytime from Profile</>)}
          </button>
        </div>
      </div>
    );
  }

  /* ── The ? button: replay this page's tour ── */
  if (!tour) {
    if (!helpFor) return null;
    return (
      <button
        onClick={() => begin(helpFor)}
        aria-label="How this page works"
        title="How this page works"
        className="fixed z-40 right-4 md:right-8 top-[calc(env(safe-area-inset-top)+0.9rem)] md:top-6 w-10 h-10 rounded-full bg-surface-container-lowest/90 backdrop-blur border border-outline-variant/30 text-primary shadow-sm flex items-center justify-center cursor-pointer"
      >
        <CircleHelp className="w-5 h-5" />
      </button>
    );
  }

  /* ── A step ── */
  const step = tour.steps[index];
  if (!step) return null;
  const total = tour.steps.length;
  const pad = 6;
  const vw = typeof window === "undefined" ? 390 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const hole = rect && { x: Math.max(4, rect.x - pad), y: Math.max(4, rect.y - pad), w: Math.min(vw - 8, rect.w + pad * 2), h: rect.h + pad * 2 };
  const cardW = Math.min(360, vw - 24);
  const below = hole ? hole.y + hole.h + 230 < vh || hole.y < 230 : true;
  const cardTop = hole ? (below ? Math.min(hole.y + hole.h + 14, vh - 240) : undefined) : vh / 2 - 110;
  const cardBottom = hole && !below ? vh - hole.y + 14 : undefined;
  const cardLeft = hole ? Math.min(Math.max(12, hole.x + hole.w / 2 - cardW / 2), vw - cardW - 12) : (vw - cardW) / 2;
  const arrowLeft = hole ? Math.min(Math.max(20, hole.x + hole.w / 2 - cardLeft - 8), cardW - 36) : 0;

  return (
    <div className="fixed inset-0 z-[10060]" role="dialog" aria-modal="true" aria-label={`${step.title}, step ${index + 1} of ${total}`}>
      <svg className="absolute inset-0 w-full h-full" aria-hidden>
        <defs>
          <mask id="lm-tour-hole">
            <rect width="100%" height="100%" fill="white" />
            {hole && <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={16} fill="black" />}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(18,8,30,.72)" mask="url(#lm-tour-hole)" />
        {hole && <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={16} fill="none" stroke="#c99bff" strokeWidth={2.5} />}
      </svg>
      {(hole || !step.target) && (
        <div
          className="absolute bg-white text-[#1b1b1b] rounded-[20px] p-3.5 shadow-2xl"
          style={{ width: cardW, left: cardLeft, top: cardTop, bottom: cardBottom }}
        >
          {hole && <span className={`absolute w-4 h-4 bg-white rotate-45 ${below ? "-top-[7px]" : "-bottom-[7px]"}`} style={{ left: arrowLeft }} />}
          <div className="flex items-center gap-2.5">
            <Image src="/images/mouse-avatar.png" alt="" width={36} height={36} className="rounded-full bg-[#f3e8fc]" />
            <div className="flex-1 min-w-0">
              <b className="block font-headline text-[15.5px] font-extrabold leading-tight">{step.title}</b>
              <span className="text-[10.5px] font-semibold text-[#8a8296]">{index + 1} of {total}</span>
            </div>
            <button
              onClick={toggleVoice}
              aria-label={voice ? "Stop reading aloud" : "Read aloud"}
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${voice ? "bg-[#f3e8fc] text-[#6e00c1]" : "bg-[#f0edf3] text-[#5b5466]"}`}
            >
              {voice ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[13px] leading-relaxed text-[#3d3646] my-2.5">{step.text}</p>
          <div className="flex items-center gap-2">
            <button onClick={() => close(tour, false)} className="text-xs font-semibold text-[#8a8296] cursor-pointer">Skip</button>
            <div className="flex-1 flex justify-center gap-1">
              {total <= 12 &&
                tour.steps.map((_, i) => <i key={i} className={`h-1.5 rounded-full ${i === index ? "w-4 bg-[#6e00c1]" : "w-1.5 bg-[#e3dbe9]"}`} />)}
            </div>
            {index > 0 && (
              <button onClick={() => go(-1)} aria-label="Back" className="w-9 h-9 rounded-xl bg-[#f0edf3] text-[#3d3646] flex items-center justify-center cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => (index + 1 >= total ? close(tour, true) : go(1))}
              className="h-9 px-3.5 rounded-xl bg-[#6e00c1] text-white text-[13px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {index + 1 >= total ? "Got it" : <>Next <ArrowRight className="w-4 h-4" /></>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
