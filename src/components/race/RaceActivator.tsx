"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Once per student and device: tells the server they've opened the app, so their ambassador gets the credit. */
export default function RaceActivator() {
  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        const uid = data.session?.user.id;
        if (!uid) return;
        const done = `lm-race-on-${uid}`;
        if (localStorage.getItem(done)) return;
        let device = localStorage.getItem("lm-device");
        if (!device) {
          device = crypto.randomUUID();
          localStorage.setItem("lm-device", device);
        }
        fetch("/api/race/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device }) })
          .then((r) => r.json())
          .then((r) => r.ok && localStorage.setItem(done, "1"))
          .catch(() => {});
      });
  }, []);
  return null;
}
