"use client";

import { useState } from "react";
import Link from "next/link";
import { useInstall } from "@/components/pwa/useInstall";
import IOSInstallSheet from "@/components/pwa/IOSInstallSheet";

export default function InstallActions() {
  const { mode, install } = useInstall();
  const [iosOpen, setIosOpen] = useState(false);
  const [hint, setHint] = useState(false);

  if (mode === "installed") {
    return (
      <Link href="/dashboard" className="mt-8 inline-block w-full rounded-2xl bg-primary py-4 text-white font-bold">
        Open Legal Mouse
      </Link>
    );
  }

  return (
    <>
      <button
        onClick={() => (mode === "prompt" ? install() : mode === "ios" ? setIosOpen(true) : setHint(true))}
        className="mt-8 w-full rounded-2xl bg-primary py-4 text-white font-bold shadow-lg shadow-primary/25"
      >
        Install Legal Mouse
      </button>
      {mode === "unsupported" && hint && (
        <p className="mt-3 text-xs text-on-surface-variant">
          Don&apos;t see the install window? Open your browser menu (⋮) and tap <b>Install app</b> or <b>Add to Home screen</b>.
        </p>
      )}
      <IOSInstallSheet open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}
