"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Share, SquarePlus, X } from "lucide-react";

// Apple has no install button, so this sheet walks through Safari's 3 steps.
export default function IOSInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="ios-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[10010] bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            key="ios-sheet"
            role="dialog"
            aria-label="Install on your iPhone"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-[10011] rounded-t-3xl bg-surface-container-low border-t border-outline-variant/20 shadow-2xl px-6 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-headline font-bold text-on-surface">Install on your iPhone</h2>
                <p className="text-sm text-on-surface-variant mt-0.5">3 quick steps in Safari</p>
              </div>
              <button onClick={onClose} aria-label="Close" className="p-2 rounded-full bg-surface-container-high text-on-surface-variant">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="mt-5 space-y-3">
              {[
                { n: 1, text: <>Tap the <b>Share</b> button</>, icon: <Share className="w-5 h-5 text-primary" /> },
                { n: 2, text: <>Scroll and tap <b>Add to Home Screen</b></>, icon: <SquarePlus className="w-5 h-5 text-primary" /> },
                { n: 3, text: <>Tap <b>Add</b> in the top corner</>, icon: <span className="text-sm font-bold text-primary">Add</span> },
              ].map((s) => (
                <li key={s.n} className="flex items-center gap-4 rounded-2xl bg-surface-container px-4 py-3.5">
                  <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">{s.n}</span>
                  <span className="flex-1 text-[15px] text-on-surface [&_b]:font-bold">{s.text}</span>
                  {s.icon}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-on-surface-variant">These steps are for Safari, the iPhoneUsing Chrome on iPhone? Open legal-mouse.vercel.app in Safari first.apos;s built-in browser.</p>
            <button onClick={onClose} className="mt-4 w-full rounded-2xl bg-primary py-3.5 text-white font-bold">
              Got it
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
