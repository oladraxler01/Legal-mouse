"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioPresets,
  ConnectionState,
  Participant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";

export interface CourtPerson {
  identity: string;
  name: string;
  seat: string;
  seatLabel: string;
  moderator: boolean;
  isLocal: boolean;
  speaking: boolean;
  micOn: boolean;
  canSpeak: boolean;
  hand: boolean;
}

/** What the AI Judge heard one person say. */
export interface CourtLine {
  id: string;
  from: string;
  seat: string;
  text: string;
  at: number;
}

export type CourtMessage =
  | { type: "announce"; text: string; from: string }
  | { type: "ruling"; text: string; from: string; voice?: string }
  | ({ type: "line" } & CourtLine)
  | { type: "judgment"; from: string; judgment: unknown };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toPerson(p: Participant, isLocal: boolean): CourtPerson {
  const a = p.attributes || {};
  return {
    identity: p.identity,
    name: p.name || "Participant",
    seat: a.seat || "audience",
    seatLabel: a.seatLabel || "Audience",
    moderator: a.moderator === "1",
    isLocal,
    speaking: p.isSpeaking,
    micOn: p.isMicrophoneEnabled,
    canSpeak: !!p.permissions?.canPublish,
    hand: a.hand === "1",
  };
}

/** Connects to a mock trial's LiveKit room and exposes the courtroom state. */
export function useCourtRoom(trialId: string, onMessage: (m: CourtMessage) => void) {
  const roomRef = useRef<Room | null>(null);
  const audioHostRef = useRef<HTMLDivElement | null>(null);
  const onMessageRef = useRef(onMessage);
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<CourtPerson[]>([]);
  const [isModerator, setIsModerator] = useState(false);

  const refresh = useCallback(() => {
    const room = roomRef.current;
    if (!room) return setPeople([]);
    setPeople([toPerson(room.localParticipant, true), ...Array.from(room.remoteParticipants.values()).map((p) => toPerson(p, false))]);
  }, []);

  const connect = useCallback(async () => {
    if (roomRef.current) return;
    setStatus("connecting");
    setError(null);
    const res = await fetch("/api/livekit/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trialId }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatus("error");
      setError(body.error || "Couldn't enter the courtroom.");
      return;
    }
    setIsModerator(!!body.moderator);

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      // Clear speech: echo cancellation, noise suppression and level control on every mic.
      audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      publishDefaults: { audioPreset: AudioPresets.speech, dtx: true, red: true },
    });
    roomRef.current = room;

    const attach = (track: RemoteTrack) => {
      if (track.kind !== Track.Kind.Audio) return;
      const el = track.attach();
      el.setAttribute("data-court-audio", "");
      audioHostRef.current?.appendChild(el);
    };
    room
      .on(RoomEvent.TrackSubscribed, (track) => {
        attach(track);
        refresh();
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
        refresh();
      })
      .on(RoomEvent.ParticipantConnected, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.ActiveSpeakersChanged, refresh)
      .on(RoomEvent.ParticipantAttributesChanged, refresh)
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.LocalTrackPublished, refresh)
      .on(RoomEvent.LocalTrackUnpublished, refresh)
      .on(RoomEvent.ParticipantPermissionsChanged, (_prev, participant) => {
        // If the judge takes the floor back, switch our mic off.
        if (participant.isLocal && !participant.permissions?.canPublish) {
          room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
        }
        refresh();
      })
      .on(RoomEvent.DataReceived, (payload) => {
        try {
          onMessageRef.current(JSON.parse(decoder.decode(payload)) as CourtMessage);
        } catch {
          /* ignore malformed messages */
        }
      })
      .on(RoomEvent.ConnectionStateChanged, (state) => {
        if (state === ConnectionState.Disconnected) setStatus("idle");
      });

    try {
      await room.connect(body.url, body.token);
      await room.startAudio();
      setStatus("connected");
      refresh();
    } catch (err) {
      console.error("Courtroom connection failed:", err);
      roomRef.current = null;
      setStatus("error");
      setError("Couldn't connect to the courtroom audio. Check your internet connection and try again.");
    }
  }, [trialId, refresh]);

  const leave = useCallback(async () => {
    await roomRef.current?.disconnect();
    roomRef.current = null;
    audioHostRef.current?.replaceChildren();
    setPeople([]);
    setStatus("idle");
  }, []);

  useEffect(() => () => void roomRef.current?.disconnect(), []);

  const setMic = useCallback(
    async (on: boolean) => {
      const room = roomRef.current;
      if (!room) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(on);
      } catch {
        setError("Microphone access was blocked. Allow the microphone in your browser settings.");
      }
      refresh();
    },
    [refresh]
  );

  const setHand = useCallback(
    async (up: boolean) => {
      await roomRef.current?.localParticipant.setAttributes({ hand: up ? "1" : "" }).catch(() => {});
      refresh();
    },
    [refresh]
  );

  const send = useCallback(async (msg: CourtMessage) => {
    await roomRef.current?.localParticipant.publishData(encoder.encode(JSON.stringify(msg)), { reliable: true });
    onMessageRef.current(msg); // show it locally too
  }, []);

  const moderate = useCallback(
    async (action: "grant" | "revoke" | "revoke_all" | "lower_hand", identity?: string) => {
      const res = await fetch("/api/livekit/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trialId, action, identity }),
      });
      if (!res.ok) setError((await res.json().catch(() => ({}))).error || "That didn't work.");
      setTimeout(refresh, 400);
    },
    [trialId, refresh]
  );

  /** Attach to a hidden element: other participants' audio plays from there. */
  const audioHost = useCallback((el: HTMLDivElement | null) => {
    audioHostRef.current = el;
  }, []);

  /** This person's own microphone, for the AI Judge's transcript. */
  const micTrack = useCallback(
    () => roomRef.current?.localParticipant.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack || null,
    []
  );

  return { status, error, setError, people, isModerator, connect, leave, setMic, setHand, send, moderate, audioHost, micTrack };
}
