"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Counts one app open each time someone opens Legal Mouse (once per visit, not per page). */
export default function ActivityPing() {
  useEffect(() => {
    if (sessionStorage.getItem("lm-opened")) return;
    createClient()
      .rpc("log_app_open")
      .then(({ error }) => {
        if (!error) sessionStorage.setItem("lm-opened", "1");
      });
  }, []);
  return null;
}
