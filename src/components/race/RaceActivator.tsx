"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase";

/** Once per student and device: when they open the installed app (on their phone), their ambassador gets the credit. */
export default function RaceActivator() {
  useEffect(() => {
    // Only the installed app counts, not a browser tab.
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!installed) return;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        const uid = data.session?.user.id;
        if (!uid) return;
        const done = `lm-race-on2-${uid}`; // v2: phones that opened the app before the school matching check again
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
