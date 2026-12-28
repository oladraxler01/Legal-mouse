import webpush from "web-push";
import { getAdminSupabase } from "@/lib/supabaseAdmin";

/** Server-only helpers for phone (web push) notifications. */

export function pushConfigured() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let ready = false;
function setup() {
  if (ready) return true;
  if (!pushConfigured()) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "https://legal-mouse.vercel.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  ready = true;
  return true;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export type PrefKey = "answers" | "groups" | "join_requests" | "daily";

export interface Prefs {
  answers: boolean;
  groups: boolean;
  join_requests: boolean;
  daily: boolean;
  reminder_hour: number;
  skip_if_studied: boolean;
  last_reminder_on: string | null;
}

export const DEFAULT_PREFS: Prefs = {
  answers: true,
  groups: true,
  join_requests: true,
  daily: true,
  reminder_hour: 19,
  skip_if_studied: false,
  last_reminder_on: null,
};

export async function getPrefs(userId: string): Promise<Prefs> {
  const { data } = await getAdminSupabase().from("notification_prefs").select("*").eq("user_id", userId).maybeSingle();
  return { ...DEFAULT_PREFS, ...(data || {}) };
}

/** Sends to every phone the student has turned on. Removes phones that no longer accept pushes. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  if (!setup()) return 0;
  const db = getAdminSupabase();
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  await Promise.all(
    (subs || []).map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12, urgency: "normal" }
        );
        sent++;
      } catch (e: unknown) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
        else console.error("Push failed:", code, e instanceof Error ? e.message : e);
      }
    })
  );
  return sent;
}

/** Nigerian time (WAT, UTC+1, no daylight saving). */
export function lagosNow() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  return { hour: d.getUTCHours(), date: d.toISOString().slice(0, 10) };
}

/** Turns an in-app notification row into the text shown on the phone. */
export function payloadFor(n: { type: string; body: string; actor_name: string | null; link: string | null; id: string }): { pref: PrefKey | null; payload: PushPayload } {
  const actor = n.actor_name || "Someone";
  const url = n.link || "/dashboard";
  const quoteAt = n.body.indexOf(" “");
  switch (n.type) {
    case "group_message": {
      const m = n.body.match(/^in (.+?): “?([\s\S]*?)”?$/);
      return {
        pref: "groups",
        payload: { title: m ? m[1] : "Study group", body: `${actor}: ${m ? m[2] : n.body}`, url, tag: url },
      };
    }
    case "join_request":
      return { pref: "join_requests", payload: { title: `${actor} ${n.body}`, body: "Tap to let them in.", url, tag: `join-${n.id}` } };
    case "race": {
      // Sent once, when someone becomes an ambassador, so it ignores the alert settings (pref null).
      const code = n.body.match(/code is ([A-Z0-9-]+)/)?.[1];
      return {
        pref: null,
        payload: {
          title: "You're a Campus Ambassador",
          body: code ? `Your code is ${code}. Tap to see your rank and share your link.` : "Tap to see your code and your rank.",
          url: "/race",
          tag: "race",
        },
      };
    }
    case "join_accepted":
      return { pref: "join_requests", payload: { title: `${actor} ${n.body}`, body: "Tap to open the group chat.", url, tag: url } };
    default: {
      const title = quoteAt > 0 ? `${actor} ${n.body.slice(0, quoteAt)}` : `${actor} ${n.body}`;
      const body = quoteAt > 0 ? n.body.slice(quoteAt + 1) : "Tap to read it.";
      return { pref: "answers", payload: { title, body, url, tag: url } };
    }
  }
}
