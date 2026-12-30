"use client";

import { useEffect, useRef } from "react";

const SEGMENT_MS = 6000;

function pickType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

/**
 * While `enabled`, records this person's microphone in short pieces and sends each piece that had speech
 * in it to /api/mock-trials/transcribe. Every finished line goes to `onText`. Uses the same microphone the
 * courtroom already has open, so it works on phones too.
 */
export function useCourtTranscriber({
  enabled,
  speaking,
  getTrack,
  onText,
}: {
  enabled: boolean;
  speaking: boolean;
  getTrack: () => MediaStreamTrack | null;
  onText: (text: string) => void;
}) {
  const spokeRef = useRef(false);
  const onTextRef = useRef(onText);
  const getTrackRef = useRef(getTrack);
  useEffect(() => {
    onTextRef.current = onText;
    getTrackRef.current = getTrack;
  }, [onText, getTrack]);
  useEffect(() => {
    if (speaking) spokeRef.current = true;
  }, [speaking]);

  useEffect(() => {
    if (!enabled) return;
    const type = pickType();
    if (type === null) return;
    let stopped = false;
    let recorder: MediaRecorder | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const upload = async (blob: Blob) => {
      const form = new FormData();
      form.append("audio", blob, "speech");
      const res = await fetch("/api/mock-trials/transcribe", { method: "POST", body: form }).catch(() => null);
      const body = res?.ok ? await res.json().catch(() => ({})) : {};
      if (body.text) onTextRef.current(body.text);
    };

    const startSegment = () => {
      if (stopped) return;
      const track = getTrackRef.current();
      if (!track || track.readyState !== "live") {
        timer = setTimeout(startSegment, 1000); // the mic may still be starting
        return;
      }
      const chunks: Blob[] = [];
      spokeRef.current = false;
      try {
        recorder = new MediaRecorder(new MediaStream([track]), type ? { mimeType: type } : undefined);
      } catch {
        return;
      }
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const hadSpeech = spokeRef.current;
        if (hadSpeech && chunks.length) void upload(new Blob(chunks, { type: recorder?.mimeType || type || "audio/webm" }));
        startSegment();
      };
      recorder.start();
      timer = setTimeout(() => recorder?.state === "recording" && recorder.stop(), SEGMENT_MS);
    };
    startSegment();

    return () => {
      stopped = true;
      clearTimeout(timer);
      if (recorder?.state === "recording") recorder.stop(); // the last piece is still sent
    };
  }, [enabled]);
}
