import type { Metadata } from "next";

/** The site's public address. Set NEXT_PUBLIC_SITE_URL in Vercel (e.g. https://legal-mouse.app). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://legal-mouse.vercel.app").replace(/\/$/, "");

/** Title, description, link preview and canonical address for one public page. */
export function pageMeta(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Legal Mouse", type: "website", locale: "en_NG" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Public pages Google should list. */
export const PUBLIC_PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/features", priority: 0.9 },
  { path: "/pricing", priority: 0.9 },
  { path: "/waitlist", priority: 0.8 },
  { path: "/about", priority: 0.7 },
  { path: "/install", priority: 0.5 },
];
