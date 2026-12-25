"use client";

import { useEffect } from "react";

/**
 * If Supabase doesn't accept the return address in an email link, it sends people to the
 * Site URL (the home page) with the login code attached. Catch that on any page and hand
 * it to /auth/callback, which signs them in and opens the right page (e.g. set a new password).
 */
export default function AuthLinkCatcher() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (pathname.startsWith("/auth/callback")) return;
    const q = new URLSearchParams(search);
    const h = new URLSearchParams(hash.replace(/^#/, ""));
    if (q.get("code") || q.get("token_hash")) {
      window.location.replace(`/auth/callback${search}`);
    } else if (h.get("error_description")) {
      // Expired or already-used link.
      window.location.replace(h.get("type") === "recovery" || /recover|reset/i.test(h.get("error_description") || "") ? "/forgot-password?link=expired" : "/login?link=expired");
    }
  }, []);
  return null;
}
