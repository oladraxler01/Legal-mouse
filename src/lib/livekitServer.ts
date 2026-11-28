import { AccessToken, RoomServiceClient } from "livekit-server-sdk";

/* Server-only LiveKit helpers for the mock trial courtroom. */

export function livekitConfig() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret, httpUrl: url.replace(/^wss:/, "https:").replace(/^ws:/, "http:") };
}

export const trialRoomName = (trialId: string) => `mock-trial-${trialId}`;

/** Seats that may always speak: the bench and the court officers. Everyone else needs the floor. */
export function alwaysSpeaks(seat: string, moderator: boolean) {
  return moderator || seat === "judge" || seat === "clerk" || seat === "registrar";
}

export function speakingPermission(canSpeak: boolean) {
  return {
    canSubscribe: true,
    canPublish: canSpeak,
    canPublishData: true,
    canUpdateMetadata: true,
  };
}

export async function createCourtToken(opts: {
  trialId: string;
  userId: string;
  name: string;
  seat: string;
  seatLabel: string;
  moderator: boolean;
}) {
  const cfg = livekitConfig();
  if (!cfg) return null;
  const at = new AccessToken(cfg.apiKey, cfg.apiSecret, {
    identity: opts.userId,
    name: opts.name,
    ttl: "4h",
    attributes: { seat: opts.seat, seatLabel: opts.seatLabel, moderator: opts.moderator ? "1" : "" },
  });
  const speaks = opts.seat !== "audience" && alwaysSpeaks(opts.seat, opts.moderator);
  at.addGrant({
    room: trialRoomName(opts.trialId),
    roomJoin: true,
    canSubscribe: true,
    canPublish: speaks,
    canPublishData: opts.seat !== "audience",
    canUpdateOwnMetadata: opts.seat !== "audience",
    roomAdmin: false,
  });
  return { url: cfg.url, token: await at.toJwt() };
}

export function roomService() {
  const cfg = livekitConfig();
  return cfg ? new RoomServiceClient(cfg.httpUrl, cfg.apiKey, cfg.apiSecret) : null;
}
