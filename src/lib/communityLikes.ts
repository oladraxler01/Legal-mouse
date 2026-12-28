"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

export type LikeType = "question" | "answer" | "reply";
const key = (t: LikeType, id: string) => `${t}:${id}`;

/**
 * Which posts I've liked, plus a like button handler that updates at once and saves in the
 * background. The database keeps the real counts; `bump` gives the change to show until reload.
 */
export function useLikes(type: LikeType | LikeType[], ids: string[]) {
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [bump, setBump] = useState<Record<string, number>>({});
  const types = Array.isArray(type) ? type : [type];
  const idsKey = ids.join(",");
  const typesKey = types.join(",");

  useEffect(() => {
    if (!ids.length) return;
    let alive = true;
    createClient()
      .from("community_likes")
      .select("target_type, target_id")
      .in("target_type", types)
      .in("target_id", ids)
      .then(({ data }) => {
        if (!alive || !data) return;
        setLiked(new Set(data.map((r) => key(r.target_type as LikeType, r.target_id as string))));
        setBump({});
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, typesKey]);

  const toggle = useCallback(
    async (t: LikeType, id: string) => {
      const k = key(t, id);
      const was = liked.has(k);
      const flip = (on: boolean) => {
        setLiked((s) => {
          const n = new Set(s);
          if (on) n.add(k);
          else n.delete(k);
          return n;
        });
        setBump((b) => ({ ...b, [k]: (b[k] || 0) + (on ? 1 : -1) }));
      };
      flip(!was);
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) return flip(was);
      const { error } = was
        ? await supabase.from("community_likes").delete().eq("user_id", data.user.id).eq("target_type", t).eq("target_id", id)
        : await supabase.from("community_likes").insert({ user_id: data.user.id, target_type: t, target_id: id });
      if (error && error.code !== "23505") {
        console.error("Like failed:", error.message);
        flip(was);
      }
    },
    [liked]
  );

  const isLiked = (t: LikeType, id: string) => liked.has(key(t, id));
  const count = (t: LikeType, id: string, base: number) => Math.max(0, base + (bump[key(t, id)] || 0));
  return { isLiked, count, toggle };
}
