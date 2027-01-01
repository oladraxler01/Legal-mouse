"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Once per student: when they are signed in and open Legal Mouse (browser or installed app), their ambassador gets the credit. */
export default function RaceActivator() {
  useEffect(() => {
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        const uid = data.session?.user.id;
        if (!uid) return;
        const done = `lm-race-on3-${uid}`; // v3: browser visits count too, so everyone checks again
        if (localStorage.getItem(done)) return;
        let device = localStorage.getItem("lm-device");
        if (!device) {
          device = crypto.randomUUID();
          localStorage.setItem("lm-device", device);
        }
        fetch("/api/race/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device }) })
          .then((r) => r.json())
          .then((r) => r.ok && r.counted && localStorage.setItem(done, "1")) // not matched yet: check again next time
          .catch(() => {});
      });
  }, []);
  return null;
}
