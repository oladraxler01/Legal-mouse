import type { Metadata } from "next";

/** The site's public address. Set NEXT_PUBLIC_SITE_URL in Vercel (e.g. https://legal-mouse.app). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://legal-mouse.vercel.app").replace(/\/$/, "");

/** The link preview picture (1200 x 630). */
export const OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: "Legal Mouse: the study app for Nigerian law students" };

/** Title, description, link preview and canonical address for one public page. */
export function pageMeta(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Legal Mouse", type: "website", locale: "en_NG", images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/** Public pages Google should list. */
export const PUBLIC_PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/features", priority: 0.9 },
  { path: "/pricing", priority: 0.9 },
  { path: "/waitlist", priority: 0.8 },
  { path: "/about", priority: 0.7 },
  { path: "/ambassadors", priority: 0.7 },
  { path: "/install", priority: 0.5 },
];
