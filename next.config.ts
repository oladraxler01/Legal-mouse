import type { NextConfig } from "next";

// Standard browser security headers for every page.
const securityHeaders = [
  // Always use HTTPS (2 years), including subdomains.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Other websites can't show Legal Mouse inside a frame (stops click-tricking).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Microphone and camera only for Legal Mouse itself (voice calls, Coach, courtroom); no location.
  { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=(), payment=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Files the Campus Race flyer reads at request time.
  outputFileTracingIncludes: {
    "/api/race/flyer": ["./assets/**/*", "./public/icons/icon-192-v2.png"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
