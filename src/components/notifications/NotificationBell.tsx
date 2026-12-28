"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Check, MessageSquare, Trophy, UserPlus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { timeAgo } from "@/lib/community";

interface Notification {
  id: string;
  type: string;
  body: string;
  link: string | null;
  actor_name: string | null;
  read_at: string | null;
  created_at: string;
}

const ICONS: Record<string, { Icon: typeof Bell; className: string }> = {
  answer: { Icon: MessageSquare, className: "bg-primary/15 text-primary" },
  reply: { Icon: MessageSquare, className: "bg-primary/15 text-primary" },
  race: { Icon: Trophy, className: "bg-amber-500/15 text-amber-600" },
  accepted: { Icon: Check, className: "bg-green-500/15 text-green-500" },
  join_request: { Icon: UserPlus, className: "bg-primary/15 text-primary" },
  join_accepted: { Icon: Users, className: "bg-green-500/15 text-green-500" },
  group_message: { Icon: Users, className: "bg-primary/15 text-primary" },
};

/** Bell with unread count and a dropdown list. Updates live as notifications arrive. */
export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase
        .from("notifications")
        .select("id, type, body, link, actor_name, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (!cancelled) setItems((data as Notification[]) || []);

      channel = supabase
        .channel(`notifications:${user.id}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
          (payload) => setItems((prev) => [payload.new as Notification, ...prev.filter((n) => n.id !== (payload.new as Notification).id)].slice(0, 30))
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter((n) => !n.read_at).length;

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n)));
    await createClient().from("notifications").update({ read_at: now }).in("id", ids);
  }

  function openItem(n: Notification) {
    void markRead(n.read_at ? [] : [n.id]);
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant/10 flex items-center justify-center hover:border-primary/40 transition-colors"
      >
        <Bell className="h-5 w-5 text-on-surface" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center border-2 border-surface">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-14 z-50 w-[min(380px,calc(100vw-2rem))] bg-surface-container-low border border-outline-variant/20 rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/10">
            <span className="font-headline font-bold text-on-surface">Notifications</span>
            {unread > 0 && (
              <button
                onClick={() => markRead(items.filter((n) => !n.read_at).map((n) => n.id))}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {items.length === 0 && (
              <p className="px-5 py-10 text-center text-sm text-on-surface-variant/70">
                Nothing yet. You&apos;ll hear here when someone answers your question or asks to join your group.
              </p>
            )}
            {items.map((n) => {
              const { Icon, className } = ICONS[n.type] || ICONS.answer;
              return (
                <button
                  key={n.id}
                  onClick={() => openItem(n)}
                  className={`w-full text-left flex gap-3 px-5 py-4 border-b border-outline-variant/10 last:border-0 hover:bg-surface-container transition-colors ${n.read_at ? "" : "bg-primary/[0.07]"}`}
                >
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${className}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm leading-snug text-on-surface/90">
                      {n.actor_name && <b className="font-bold text-on-surface">{n.actor_name} </b>}
                      {n.body}
                    </span>
                    <span className="block text-xs text-on-surface-variant/60 mt-1">{timeAgo(n.created_at)}</span>
                  </span>
                  {!n.read_at && <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" aria-label="Unread" />}
                </button>
              );
            })}
          </div>
          <Link
            href="/profile/notifications"
            onClick={() => setOpen(false)}
            className="block text-center text-xs font-semibold text-primary py-3 border-t border-outline-variant/10 hover:bg-surface-container"
          >
            Notification settings
          </Link>
        </div>
      )}
    </div>
  );
}
