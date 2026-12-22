"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Sends an ambassador to the "pass ended" page the moment their test pass runs out or is closed. */
export default function AmbassadorGuard() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const supabase = createClient();

    async function check() {
      const { data, error } = await supabase.rpc("my_ambassador_status");
      if (stopped || error || !Array.isArray(data) || data.length === 0) return;
      const row = data[0] as { ends_at: string; ended: boolean };
      const ms = Date.parse(row.ends_at) - Date.now();
      if (row.ended || ms <= 0) {
        window.location.replace("/ambassador/ended");
        return;
      }
      // Check again when the pass ends, or in 5 minutes in case it was closed early.
      timer = setTimeout(check, Math.min(ms + 1000, 5 * 60_000));
    }

    check();
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
