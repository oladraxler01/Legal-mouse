import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

// Public pages are open to search engines; the signed-in app, admin and API are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/", "/admin", "/ambassador/", "/ambassadors/welcome", "/race", "/r/", "/auth/", "/dashboard", "/assistant", "/authorities", "/coach", "/community",
        "/contribute", "/groups", "/insights", "/mock-trials", "/notes", "/pro", "/profile", "/supervisor", "/templates",
        "/videos", "/login", "/register", "/forgot-password", "/reset-password",
      ],
    },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
