"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Counts one app open each time someone opens Legal Mouse (once per visit, not per page). */
export default function ActivityPing() {
  useEffect(() => {
    if (sessionStorage.getItem("lm-opened")) return;
    const db = createClient();
    db.rpc("log_app_open").then(({ error }) => {
      if (!error) sessionStorage.setItem("lm-opened", "1");
    });
    // The name from sign-up lives on the login; copy it to the profile so the Campus Race board and admin show it.
    db.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user;
      const name = String(u?.user_metadata?.full_name || "").trim().slice(0, 120);
      if (!u || !name) return;
      const { data: p } = await db.from("profiles").select("full_name").eq("id", u.id).maybeSingle();
      if (p?.full_name?.trim()) return;
      if (p) await db.from("profiles").update({ full_name: name }).eq("id", u.id);
      else await db.from("profiles").insert({ id: u.id, full_name: name });
    });
  }, []);
  return null;
}
