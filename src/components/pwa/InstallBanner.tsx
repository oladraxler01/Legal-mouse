"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useInstall } from "./useInstall";
import IOSInstallSheet from "./IOSInstallSheet";

const KEY = "lm-install-dismissed";
const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

// Phone-only banner inside the app until it's installed. × hides it for 2 weeks.
export default function InstallBanner() {
  const { mode, install } = useInstall();
  const [hidden, setHidden] = useState(true);
  const [iosOpen, setIosOpen] = useState(false);
  // Chat pages have their own box at the bottom; the banner would cover it.
  const path = usePathname() || "";
  const chatPage = path.startsWith("/assistant") || /^\/groups\/(?!join)[^/]+/.test(path);

  useEffect(() => {
    let dismissedAt = 0;
    try {
      dismissedAt = Number(localStorage.getItem(KEY) || 0);
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(Date.now() - dismissedAt < TWO_WEEKS);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {}
    setHidden(true);
  };

  if (hidden || chatPage || (mode !== "prompt" && mode !== "ios")) return <IOSInstallSheet open={iosOpen} onClose={() => setIosOpen(false)} />;

  return (
    <>
      <div className="lm-hide-on-kb md:hidden fixed left-3 right-[5.25rem] z-40 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] flex items-center gap-3 rounded-2xl bg-surface-container-low border border-outline-variant/20 shadow-xl px-3 py-2.5">
        <Image src="/icons/icon-192-v2.png" alt="" width={40} height={40} className="rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-on-surface leading-tight">Get the app</p>
          <p className="text-xs text-on-surface-variant truncate">Legal Mouse on your home screen</p>
        </div>
        <button
          onClick={() => (mode === "ios" ? setIosOpen(true) : install())}
          className="shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white"
        >
          Install
        </button>
        <button onClick={dismiss} aria-label="Hide for 2 weeks" className="shrink-0 p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-high">
          <X className="w-4 h-4" />
        </button>
      </div>
      <IOSInstallSheet open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}
