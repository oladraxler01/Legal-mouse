"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ExternalLink, EllipsisVertical } from "lucide-react";
import { useInstall } from "@/components/pwa/useInstall";
import IOSInstallSheet from "@/components/pwa/IOSInstallSheet";

// Browsers inside other apps (WhatsApp, Instagram, Facebook, Gmail's viewer…) can't install apps.
const IN_APP = /; wv\)|WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|Twitter|GSA\//i;

const noop = () => () => {};

export default function InstallActions() {
  const { mode, install } = useInstall();
  const [iosOpen, setIosOpen] = useState(false);
  const [help, setHelp] = useState(false);
  // The browser's own details, read only on the phone (empty while the page is built on the server).
  const ua = useSyncExternalStore(noop, () => navigator.userAgent, () => "");
  const href = useSyncExternalStore(noop, () => window.location.href, () => "");
  const android = /Android/i.test(ua);
  const inApp = android && IN_APP.test(ua);
  const chromeLink = href ? `intent://${href.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end` : "";

  if (mode === "installed") {
    return (
      <Link href="/dashboard" className="mt-8 inline-block w-full rounded-2xl bg-primary py-4 text-white font-bold">
        Open Legal Mouse
      </Link>
    );
  }

  const showHelp = help || inApp || (android && mode === "unsupported");

  return (
    <>
      <button
        onClick={() => (mode === "prompt" ? install() : mode === "ios" ? setIosOpen(true) : setHelp(true))}
        className="mt-8 w-full rounded-2xl bg-primary py-4 text-white font-bold shadow-lg shadow-primary/25"
      >
        Install Legal Mouse
      </button>

      {android && !showHelp && (
        <button onClick={() => setHelp(true)} className="mt-3 text-xs font-semibold text-primary underline">
          Install not working?
        </button>
      )}
      {showHelp && (
        <div className="mt-4 rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4 text-left">
          <p className="text-sm font-bold text-on-surface">
            {inApp ? "Open this page in Chrome to install" : "Install not working? Do it from the menu"}
          </p>
          {inApp && (
            <p className="mt-1 text-xs text-on-surface-variant">
              You opened this link inside another app (like WhatsApp or Gmail). Those can&apos;t install apps.
            </p>
          )}
          <ol className="mt-3 space-y-2 text-sm text-on-surface">
            {android && (
              <li className="flex gap-2"><b className="text-primary">1.</b><span>Tap <b>Open in Chrome</b> below.</span></li>
            )}
            <li className="flex gap-2">
              <b className="text-primary">{android ? "2." : "1."}</b>
              <span>In Chrome, tap the <EllipsisVertical className="inline h-4 w-4 align-[-3px]" aria-label="menu" /> menu (top right, or bottom right on some phones), then scroll down the menu.</span>
            </li>
            <li className="flex gap-2">
              <b className="text-primary">{android ? "3." : "2."}</b>
              <span>Tap <b>Add to Home screen</b> or <b>Install app</b>, then <b>Install</b>.</span>
            </li>
          </ol>
          {android && (
            <p className="mt-3 rounded-xl bg-surface-container p-3 text-xs text-on-surface-variant">
              <b className="text-on-surface">Tapped Install but no icon appeared?</b> On Redmi, Xiaomi, Tecno, Infinix, itel and some other
              phones, open <b>Settings → Apps → Chrome → Permissions</b> (on Redmi/Xiaomi: <b>Other permissions</b>) and allow <b>Home screen shortcuts</b>{" "}(or
              &quot;Create desktop shortcuts&quot;). Then try again.
            </p>
          )}
          {android && chromeLink && (
            <a href={chromeLink} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-primary py-3 text-sm font-bold text-primary">
              <ExternalLink className="h-4 w-4" /> Open in Chrome
            </a>
          )}
        </div>
      )}
      <IOSInstallSheet open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}
