import type { Metadata, Viewport } from "next";
import React from "react";
import { Manrope, Inter, Crimson_Pro } from "next/font/google";
import ThemeProvider from "@/components/ThemeProvider";
import LaunchIntro from "@/components/pwa/LaunchIntro";
import ServiceWorker from "@/components/pwa/ServiceWorker";
import AuthLinkCatcher from "@/components/AuthLinkCatcher";
import { SPLASH_SCREENS } from "@/lib/splashScreens";
import { OG_IMAGE, SITE } from "@/lib/seo";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const crimsonPro = Crimson_Pro({
  variable: "--font-crimson",
  subsets: ["latin"],
  display: "swap",
});

// viewport-fit=cover lets the layout use the iPhone safe areas (notch and home bar).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#6e00c1",
};

const DESCRIPTION =
  "The study app for Nigerian law students: summary notes for every LL.B. course, Nigerian cases and statutes, an AI legal assistant, moot court practice and a final-year project supervisor.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Legal Mouse · The study app for Nigerian law students",
  description: DESCRIPTION,
  applicationName: "Legal Mouse",
  keywords: ["Nigerian law students", "LL.B. notes Nigeria", "Nigerian Law School", "moot court", "Nigerian case law", "law study app", "Bar Finals", "NALT citation"],
  openGraph: { siteName: "Legal Mouse", type: "website", locale: "en_NG", title: "Legal Mouse · The study app for Nigerian law students", description: DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: "Legal Mouse · The study app for Nigerian law students", description: DESCRIPTION, images: [OG_IMAGE.url] },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  appleWebApp: {
    capable: true,
    title: "Legal Mouse",
    statusBarStyle: "default",
    startupImage: SPLASH_SCREENS,
  },
  formatDetection: { telephone: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${inter.variable} ${crimsonPro.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('legal-mouse-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
        {/* Installed app only: play the launch intro once per launch (skipped with "reduce motion"). */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{var m=window.matchMedia;if((m('(display-mode: standalone)').matches||navigator.standalone)&&!m('(prefers-reduced-motion: reduce)').matches&&!sessionStorage.getItem('lm-intro')){sessionStorage.setItem('lm-intro','1');document.documentElement.classList.add('lm-intro')}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full font-body antialiased bg-surface-container-lowest text-on-surface">
        <ThemeProvider>{children}</ThemeProvider>
        <LaunchIntro />
        <ServiceWorker />
        <AuthLinkCatcher />
      </body>
    </html>
  );
}
