"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getVoicePref } from "@/lib/voices";
import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from "@google/genai";
import { bumpUsage, handleLimit } from "@/lib/proClient";
import { LIVE_PAGES } from "./livePages";

/*
 * Call mode with Gemini Live: the student just talks, the mouse answers in one steady voice,
 * and talking over it interrupts it, like a phone call. Audio streams both ways; Gemini hears
 * the student's voice directly (no browser speech-to-text), which copes far better with accents.
 */

// Once the server says call mode isn't available, stop asking for this page visit.
let liveUnavailable = false;

export type CallState = "idle" | "connecting" | "listening" | "speaking" | "error";

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export function liveCallSupported() {
  return (
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof AudioWorkletNode !== "undefined" &&
    typeof WebSocket !== "undefined"
  );
}

export function useLiveCall({ onNavigate }: { onNavigate?: (path: string) => void } = {}) {
  const [state, setState] = useState<CallState>("idle");
  const [heard, setHeard] = useState(""); // what the student just said
  const [reply, setReply] = useState(""); // what the mouse is saying
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<Session | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const outCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const playheadRef = useRef(0);
  const speakTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRef = useRef(false);
  const navRef = useRef(onNavigate);
  useEffect(() => {
    navRef.current = onNavigate;
  }, [onNavigate]);

  const stopPlayback = useCallback(() => {
    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    sourcesRef.current.clear();
    playheadRef.current = 0;
  }, []);

  const end = useCallback(() => {
    activeRef.current = false;
    try {
      sessionRef.current?.close();
    } catch {}
    sessionRef.current = null;
    stopPlayback();
    if (speakTimerRef.current) clearInterval(speakTimerRef.current);
    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    tickTimerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    micCtxRef.current?.close().catch(() => {});
    micCtxRef.current = null;
    outCtxRef.current?.close().catch(() => {});
    outCtxRef.current = null;
    setState((s) => (s === "error" ? s : "idle"));
  }, [stopPlayback]);

  const play = useCallback((b64: string) => {
    const ctx = outCtxRef.current;
    if (!ctx) return;
    const pcm = new Int16Array(fromBase64(b64));
    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    const at = Math.max(ctx.currentTime + 0.02, playheadRef.current);
    src.start(at);
    playheadRef.current = at + buffer.duration;
    sourcesRef.current.add(src);
    src.onended = () => sourcesRef.current.delete(src);
  }, []);

  const handleMessage = useCallback(
    (msg: LiveServerMessage) => {
      const sc = msg.serverContent;
      if (sc?.interrupted) {
        // The student started talking: stop the mouse at once.
        stopPlayback();
        setReply("");
      }
      for (const part of sc?.modelTurn?.parts ?? []) {
        if (part.inlineData?.data) play(part.inlineData.data);
      }
      if (sc?.inputTranscription?.text) {
        const t = sc.inputTranscription.text;
        setReply("");
        setHeard((h) => (h.endsWith(t) ? h : (h + t).slice(-300)));
      }
      if (sc?.outputTranscription?.text) {
        const t = sc.outputTranscription.text;
        setReply((r) => (r + t).slice(-400));
      }
      if (sc?.turnComplete) setHeard("");

      const calls = msg.toolCall?.functionCalls ?? [];
      if (calls.length && sessionRef.current) {
        for (const call of calls) {
          const page = String((call.args as { page?: string } | undefined)?.page || "");
          const path = LIVE_PAGES[page as keyof typeof LIVE_PAGES];
          if (call.name === "open_page" && path) setTimeout(() => navRef.current?.(path), 900);
        }
        sessionRef.current.sendToolResponse({
          functionResponses: calls.map((c) => ({ id: c.id, name: c.name, response: { result: "opened" } })),
        });
      }
    },
    [play, stopPlayback]
  );

  /** Starts a call. Resolves false if call mode isn't available, so the caller can fall back. */
  const start = useCallback(async (): Promise<boolean> => {
    if (activeRef.current) return true;
    if (liveUnavailable || !liveCallSupported()) return false;
    setError(null);
    setHeard("");
    setReply("");
    setState("connecting");
    activeRef.current = true;

    try {
      // Ask for the microphone first, while we still have the user's tap.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const outCtx = new AudioContext();
      outCtxRef.current = outCtx;
      const micCtx = new AudioContext();
      micCtxRef.current = micCtx;
      await Promise.all([outCtx.resume(), micCtx.resume()]);

      const res = await fetch("/api/live/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voice: getVoicePref("call") }) });
      if (res.status === 402) {
        handleLimit(res, await res.json().catch(() => ({})));
        throw Object.assign(new Error("limit"), { limit: true });
      }
      if (!res.ok) throw Object.assign(new Error("unavailable"), { fallback: true });
      const { token, model } = await res.json();
      if (!activeRef.current) return true;

      const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } });
      const session = await ai.live.connect({
        model,
        config: { responseModalities: [Modality.AUDIO] },
        callbacks: {
          onopen: () => {},
          onmessage: handleMessage,
          onerror: () => {
            if (!activeRef.current) return;
            setError("The call dropped. Tap the mic to call again.");
            setState("error");
            end();
          },
          onclose: (e: CloseEvent) => {
            if (!activeRef.current) return; // we hung up ourselves
            console.warn("Live call closed:", e.code, e.reason);
            const reason = (e.reason || "").toLowerCase();
            // Not allowed / no quota on this key: stop offering call mode this visit.
            if (/quota|exceed|permission|api key|not found|unsupported|invalid/.test(reason)) liveUnavailable = true;
            setError(liveUnavailable ? "Call mode isn't available right now. Tap the mic to talk instead." : "The call ended. Tap the mic to call again.");
            setState("error");
            end();
          },
        },
      });
      sessionRef.current = session;

      // Stream the microphone as 16 kHz PCM.
      await micCtx.audioWorklet.addModule("/audio/pcm-recorder.js");
      const node = new AudioWorkletNode(micCtx, "pcm-recorder");
      node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        if (!sessionRef.current) return;
        sessionRef.current.sendRealtimeInput({ audio: { data: toBase64(e.data), mimeType: "audio/pcm;rate=16000" } });
      };
      micCtx.createMediaStreamSource(stream).connect(node);

      // Show "speaking" while the mouse's audio is playing, "listening" otherwise.
      speakTimerRef.current = setInterval(() => {
        const ctx = outCtxRef.current;
        if (!ctx || !activeRef.current) return;
        setState((s) => (s === "error" ? s : ctx.currentTime < playheadRef.current ? "speaking" : "listening"));
      }, 150);
      setState("listening");

      // Each minute of the call uses a minute of today's call time (the first was used to start it).
      bumpUsage("voice", 60);
      tickTimerRef.current = setInterval(async () => {
        if (!activeRef.current) return;
        const r = await fetch("/api/live/tick", { method: "POST" }).catch(() => null);
        if (!r || !activeRef.current) return;
        if (r.status === 402) {
          handleLimit(r, await r.json().catch(() => ({})));
          setError("You've used today's call time.");
          setState("error");
          end();
        } else if (r.status === 503) {
          // This month's voice minutes for the whole app are used up.
          setError("Voice calls are paused until the 1st of next month. You can still type.");
          setState("error");
          end();
        } else if (r.ok) bumpUsage("voice", 60);
      }, 60_000);
      return true;
    } catch (e) {
      const fallback = (e as { fallback?: boolean })?.fallback;
      if ((e as { limit?: boolean })?.limit) {
        end();
        setError("You've used today's call time.");
        setState("error");
        return true;
      }
      const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
      end();
      if (fallback) {
        liveUnavailable = true;
        setState("idle");
        return false;
      }
      setError(denied ? "Microphone access was blocked. Allow it in your browser settings." : "Couldn't start the call. Tap the mic to try again.");
      setState("error");
      return true;
    }
  }, [end, handleMessage]);

  useEffect(() => () => end(), [end]);

  return { state, heard, reply, error, start, end, active: state !== "idle" && state !== "error" };
}
