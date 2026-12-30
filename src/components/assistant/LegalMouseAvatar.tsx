"use client";
import { bumpUsage, handleLimit } from "@/lib/proClient";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence, useMotionValue } from "framer-motion";
import { X, Mic, MicOff, PhoneOff, AudioLines } from "lucide-react";
import VoicePicker from "@/components/voice/VoicePicker";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { useVoice } from "@/lib/useVoice";
import { useLiveCall } from "@/lib/useLiveCall";

/* ── Voice State Machine ────────────────────────────────────── */
type VoiceState = "idle" | "listening" | "processing" | "speaking";

/* ── Navigation map ─────────────────────────────────────────── */
const NAV_ROUTES: { patterns: string[]; path: string }[] = [
  { patterns: ["take me to templates", "open templates", "go to templates"], path: "/templates" },
  { patterns: ["take me to cases", "open cases", "go to cases"], path: "/cases" },
  { patterns: ["take me to statutes", "open statutes", "go to statutes"], path: "/authorities/statutes" },
  { patterns: ["take me to dictionary", "open dictionary", "black law", "black's law"], path: "/authorities/dictionary" },
  { patterns: ["take me to notes", "open notes", "go to notes"], path: "/notes" },
  { patterns: ["take me to videos", "open videos", "go to videos"], path: "/videos" },
  { patterns: ["take me to community", "open community", "go to community"], path: "/community" },
  { patterns: ["take me to dashboard", "open dashboard", "go to dashboard"], path: "/dashboard" },
  { patterns: ["go back home", "go home", "take me home"], path: "/dashboard" },
];

function matchNavigation(transcript: string): string | null {
  const lower = transcript.toLowerCase().trim();
  for (const route of NAV_ROUTES) {
    for (const pattern of route.patterns) {
      if (lower.includes(pattern)) return route.path;
    }
  }
  return null;
}

/* ── SpeechRecognition type augment ─────────────────────────── */
interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

/* ── Component ──────────────────────────────────────────────── */
export default function LegalMouseAvatar() {
  const router = useRouter();
  // The assistant page has its own full-width chat box, so the floating mouse hides there on phones.
  const onAssistantPage = (usePathname() || "").startsWith("/assistant");
  const [isOpen, setIsOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [statusText, setStatusText] = useState("Tap the mic to speak");

  const recognitionRef = useRef<any>(null);
  const voice = useVoice();
  // Call mode (Gemini Live): a real two-way voice call. Falls back to tap-to-talk if unavailable.
  const [voiceSheet, setVoiceSheet] = useState(false);
  const call = useLiveCall({ onNavigate: (path) => router.push(path) });
  const endCall = call.end;

  /* ── Draggable launcher: remembers where the user leaves it ── */
  const dragAreaRef = useRef<HTMLDivElement>(null);
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const wasDraggedRef = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("legalmouse-avatar-pos") || "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        // Offsets are relative to the default bottom-right spot; keep them on screen.
        dragX.set(Math.max(-(window.innerWidth - 90), Math.min(0, saved.x)));
        dragY.set(Math.max(-(window.innerHeight - 200), Math.min(0, saved.y)));
      }
    } catch {
      /* ignore bad saved data */
    }
  }, [dragX, dragY]);
  const stopVoice = voice.stop;

  /* ── Cleanup on unmount ───────────────────────────────────── */
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      stopVoice();
    };
  }, [stopVoice]);

  /* ── Stop speaking when drawer closes ─────────────────────── */
  useEffect(() => {
    if (!isOpen) {
      recognitionRef.current?.abort?.();
      endCall();
      stopVoice();
      setVoiceState("idle");
      setStatusText("Tap the mic to speak");
    }
  }, [isOpen, stopVoice, endCall]);

  /* ── Speak a reply in the mouse's natural voice ───────────── */
  const speakReply = useCallback(
    async (rawText: string) => {
      // Strip markdown symbols so they are never spoken aloud
      const text = rawText
        .replace(/[*#_~`>]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\n{2,}/g, ". ")
        .replace(/\n/g, " ")
        .trim();

      setVoiceState("speaking");
      setStatusText("Speaking... tap the mic to interrupt");
      await voice.speak(text, "mouse");
      setVoiceState((state) => (state === "speaking" ? "idle" : state));
      setStatusText((t) => (t.startsWith("Speaking") ? "Tap the mic to speak" : t));
    },
    [voice]
  );

  /* ── Send transcript to backend ───────────────────────────── */
  const sendToBackend = useCallback(
    async (transcript: string) => {
      setVoiceState("processing");
      setStatusText("Thinking...");

      // 1. Check for navigation intent first
      const navPath = matchNavigation(transcript);
      if (navPath) {
        const pageName = navPath.split("/").pop() || "page";
        speakReply(`Taking you to ${pageName} now.`);
        // Short delay so the voice starts before navigation
        setTimeout(() => router.push(navPath), 600);
        return;
      }

      // 2. Fetch Gemini response
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript }),
        });

        if (res.status === 401) {
          speakReply("Please log in again so I can help you.");
          return;
        }
        if (res.status === 402) {
          const body = await res.json().catch(() => ({}));
          handleLimit(res, body);
          speakReply("You've used today's free questions. You can go Pro to keep going.");
          return;
        }
        if (!res.ok) throw new Error("API error");
        bumpUsage("assistant");

        const data = await res.json();
        speakReply(data.reply || "Sorry, I didn't get a response.");
      } catch {
        speakReply("Sorry, something went wrong. Please try again.");
      }
    },
    [speakReply, router]
  );

  /* ── Start listening ──────────────────────────────────────── */
  // Keeps listening through short pauses and only sends once you've stopped talking for a
  // moment, so long questions aren't cut off halfway.
  const heardRef = useRef("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const SILENCE_MS = 1600;

  const startListening = useCallback(() => {
    // Cancel any ongoing speech first
    stopVoice();

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setStatusText("Voice needs Chrome, Edge or Safari");
      return;
    }

    recognitionRef.current?.abort?.();
    heardRef.current = "";
    let finished = false;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-NG";
    recognition.maxAlternatives = 1;

    const finish = () => {
      if (finished) return;
      finished = true;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      try {
        recognition.stop();
      } catch {}
      const transcript = heardRef.current.trim();
      if (transcript) {
        setStatusText(`"${transcript}"`);
        sendToBackend(transcript);
      } else {
        setVoiceState("idle");
        setStatusText("Didn't catch that. Tap the mic and try again.");
      }
    };

    recognition.onstart = () => {
      setVoiceState("listening");
      setStatusText("Listening...");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = "";
      let liveText = "";
      for (let i = 0; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript + " ";
        else liveText += r[0].transcript;
      }
      heardRef.current = (finalText + liveText).replace(/\s+/g, " ").trim();
      if (heardRef.current) setStatusText(`"${heardRef.current}"`);
      // Every new word resets the timer; a pause of SILENCE_MS means you've finished.
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(finish, SILENCE_MS);
    };

    recognition.onerror = (event: any) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      console.error("Speech recognition error:", event.error);
      finished = true;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      setStatusText(event.error === "not-allowed" ? "Microphone access denied" : "Didn't catch that. Try again.");
      setVoiceState("idle");
    };

    // Some browsers stop on their own after a while; send whatever was heard.
    recognition.onend = () => finish();

    recognitionRef.current = recognition;
    recognition.start();
  }, [sendToBackend, stopVoice]);

  /* ── Call mode: mirror the call's state on screen ─────────── */
  useEffect(() => {
    if (call.state === "idle") return;
    /* eslint-disable react-hooks/set-state-in-effect */
    if (call.state === "error") {
      setVoiceState("idle");
      setStatusText(call.error || "The call ended. Tap the mic to call again.");
      return;
    }
    setVoiceState(call.state === "connecting" ? "processing" : call.state);
    setStatusText(
      call.state === "connecting"
        ? "Connecting..."
        : call.state === "speaking"
          ? call.reply || "Speaking... just talk to interrupt"
          : call.heard
            ? `"${call.heard}"`
            : "On a call. Just talk; tap the red button to hang up."
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [call.state, call.heard, call.reply, call.error]);

  /* ── Toggle mic ───────────────────────────────────────────── */
  const toggleMic = useCallback(async () => {
    if (call.active) {
      call.end();
      setVoiceState("idle");
      setStatusText("Call ended. Tap the mic to talk again.");
      return;
    }
    if (voiceState === "idle" || voiceState === "speaking") {
      stopVoice();
      // Try a live call first; if it isn't available, use tap-to-talk.
      const started = await call.start();
      if (started) return;
      setVoiceState("idle");
      setStatusText("Tap the mic to speak");
    }
    if (voiceState === "listening") {
      // Tapping while listening means "I'm done": send what was heard straight away.
      recognitionRef.current?.stop();
    } else if (voiceState === "idle" || voiceState === "speaking") {
      // Tapping while the mouse is talking interrupts it, like a real conversation.
      startListening();
    }
    // While processing, ignore taps
  }, [voiceState, startListening, call, stopVoice]);

  /* ── Avatar animation class based on voice state ──────────── */
  const avatarAnimationClass = (() => {
    switch (voiceState) {
      case "listening":
        return "ring-4 ring-primary/60 animate-[ping_1.5s_ease-in-out_infinite]";
      case "processing":
        return "animate-pulse opacity-80";
      case "speaking":
        return "";
      case "idle":
      default:
        return "animate-pulse";
    }
  })();

  /* ── Mouth animation for speaking state ───────────────────── */
  const mouthAnimation = voiceState === "speaking"
    ? {
        animate: {
          scaleY: [1, 1.08, 0.95, 1.05, 1],
          scaleX: [1, 0.97, 1.02, 0.98, 1],
        },
        transition: {
          duration: 0.35,
          repeat: Infinity,
          ease: "easeInOut" as const,
        },
      }
    : {
        animate: { scaleY: 1, scaleX: 1 },
        transition: { duration: 0.3 },
      };

  return (
    <>
      {/* Area the launcher can be dragged within (clear of the mobile bottom bar) */}
      <div ref={dragAreaRef} aria-hidden className="fixed left-2 right-2 top-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-2 pointer-events-none" />

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95, transition: { duration: 0.2 } }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed z-[9999] right-3 left-3 sm:left-auto bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 sm:w-96 h-[450px] max-h-[calc(100dvh-7rem)] bg-surface-container-low border border-outline-variant/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* ── Header ─────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/10 bg-surface-container">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                  <Image
                    src="/images/mouse-avatar.png"
                    alt="LegalMouse"
                    width={32}
                    height={32}
                    className="object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-on-surface">LegalMouse</h3>
                  <p className="text-xs text-on-surface-variant flex items-center gap-1">
                    <span
                      className={`w-2 h-2 rounded-full inline-block ${
                        voiceState === "idle"
                          ? "bg-green-500"
                          : voiceState === "listening"
                          ? "bg-red-500 animate-pulse"
                          : voiceState === "processing"
                          ? "bg-yellow-500 animate-pulse"
                          : "bg-blue-500 animate-pulse"
                      }`}
                    />
                    {voiceState === "idle" && "Ready"}
                    {voiceState === "listening" && "Listening"}
                    {voiceState === "processing" && "Processing"}
                    {voiceState === "speaking" && "Speaking"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-surface-container-high rounded-lg transition-colors text-on-surface-variant"
              >
                <X size={16} />
              </button>
            </div>

            {/* ── Voice Canvas (Center Avatar) ───────────────── */}
            <div className="flex-1 flex flex-col items-center justify-center gap-6 p-6">
              {/* Avatar container with state-based ring animations */}
              <div className="relative">
                {/* Glow ring for listening state */}
                {voiceState === "listening" && (
                  <motion.div
                    className="absolute -inset-4 rounded-full bg-primary/20"
                    animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
                {voiceState === "listening" && (
                  <motion.div
                    className="absolute -inset-2 rounded-full bg-primary/30"
                    animate={{ scale: [1, 1.15, 1], opacity: [0.7, 0.2, 0.7] }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                  />
                )}

                {/* Speaking glow */}
                {voiceState === "speaking" && (
                  <motion.div
                    className="absolute -inset-3 rounded-full bg-blue-500/20"
                    animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.1, 0.4] }}
                    transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}

                {/* Mouse avatar image with mouth animation */}
                <motion.div
                  className={`w-36 h-36 md:w-44 md:h-44 rounded-full overflow-hidden border-4 ${
                    voiceState === "listening"
                      ? "border-primary shadow-[0_0_30px_rgba(var(--primary-rgb,99,102,241),0.4)]"
                      : voiceState === "speaking"
                      ? "border-blue-500/60 shadow-[0_0_20px_rgba(59,130,246,0.3)]"
                      : "border-outline-variant/20"
                  } ${voiceState === "idle" || voiceState === "processing" ? "animate-pulse" : ""}`}
                  {...mouthAnimation}
                >
                  <Image
                    src="/images/mouse-avatar.png"
                    alt="LegalMouse Assistant"
                    width={176}
                    height={176}
                    className="w-full h-full object-cover"
                    priority
                  />
                </motion.div>
              </div>

              {/* Status text */}
              <p className="text-sm text-on-surface-variant text-center max-w-[260px] min-h-[40px] flex items-center justify-center">
                {statusText}
              </p>
            </div>

            {/* ── Mic Button (Bottom) ────────────────────────── */}
            <div className="relative p-4 border-t border-outline-variant/10 bg-surface-container flex items-center justify-center">
              {!call.active && (
                <button
                  onClick={() => setVoiceSheet(true)}
                  className="absolute left-4 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-2 text-xs font-bold text-on-surface cursor-pointer"
                >
                  <AudioLines size={14} /> Voice
                </button>
              )}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                onClick={toggleMic}
                disabled={voiceState === "processing" && !call.active}
                aria-label={call.active ? "Hang up" : voiceState === "listening" ? "Stop listening" : "Talk to LegalMouse"}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-all shadow-lg ${
                  call.active
                    ? "bg-red-500 text-white shadow-red-500/30"
                    : voiceState === "listening"
                    ? "bg-red-500 text-white shadow-red-500/30"
                    : voiceState === "processing"
                    ? "bg-surface-container-high text-on-surface-variant cursor-not-allowed opacity-60"
                    : "bg-primary text-on-primary hover:shadow-xl"
                }`}
              >
                {call.active ? (
                  <PhoneOff size={24} />
                ) : voiceState === "listening" ? (
                  <MicOff size={24} />
                ) : (
                  <Mic size={24} />
                )}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {voiceSheet && <VoicePicker title="Pick a voice" sub="For your calls with Legal Mouse. Tap play to hear it." slots={[{ slot: "call" }]} onClose={() => setVoiceSheet(false)} />}

      {/* ── Floating launcher: drag to move, tap to open ──────── */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            drag
            dragConstraints={dragAreaRef}
            dragMomentum={false}
            dragElastic={0.08}
            style={{ x: dragX, y: dragY }}
            onDragStart={() => {
              wasDraggedRef.current = true;
            }}
            onDragEnd={() => {
              localStorage.setItem("legalmouse-avatar-pos", JSON.stringify({ x: dragX.get(), y: dragY.get() }));
              // Let the click that ends a drag pass without opening the panel.
              setTimeout(() => (wasDraggedRef.current = false), 50);
            }}
            onClick={() => {
              if (!wasDraggedRef.current) setIsOpen(true);
            }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
            whileHover={{ scale: 1.05 }}
            whileDrag={{ scale: 1.12, cursor: "grabbing" }}
            aria-label="Open LegalMouse voice assistant (drag to move)"
            title="Tap to talk, drag to move"
            className={`lm-launcher ${onAssistantPage ? "max-md:hidden" : ""} fixed z-[9999] right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 w-14 h-14 md:w-16 md:h-16 rounded-full shadow-lg overflow-hidden border-2 border-primary/30 bg-surface-container touch-none cursor-grab`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mouse-avatar.png"
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover rounded-full pointer-events-none"
            />
            <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-surface z-20" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
