import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Legal Mouse",
    short_name: "Legal Mouse",
    description: "Master the law. Master the court. Study tools for Nigerian law students.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbfaf7",
    theme_color: "#6e00c1",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192-v2.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512-v2.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512-v2.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Dashboard", url: "/dashboard", icons: [{ src: "/icons/icon-192-v2.png", sizes: "192x192" }] },
      { name: "Mock trials", url: "/mock-trials", icons: [{ src: "/icons/icon-192-v2.png", sizes: "192x192" }] },
    ],
  };
}
