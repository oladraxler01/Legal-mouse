"use client";

import { useEffect } from "react";

/**
 * Phones: keeps the app inside the part of the screen you can actually see.
 * When the on-screen keyboard opens, iPhones slide the page up and leave the bottom of the app
 * behind the keyboard. This sets <html data-keyboard="open|closed"> plus --vvh (visible height)
 * and --vv-top (how far the browser slid the view), and globals.css pins the app frame to that
 * visible area, so chat boxes sit right on top of the keyboard and the header stays in view.
 */
export default function KeyboardWatcher() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        const open = inset > 120 || (window.innerHeight - vv.height > 120 && vv.offsetTop > 0);
        root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
        root.style.setProperty("--vv-top", `${open ? Math.round(vv.offsetTop) : 0}px`);
        root.style.setProperty("--kb-inset", `${open ? Math.round(inset) : 0}px`);
        if (root.dataset.keyboard !== (open ? "open" : "closed")) {
          root.dataset.keyboard = open ? "open" : "closed";
          window.dispatchEvent(new Event("lm-keyboard"));
        }
        // The page itself never needs to scroll; undo the browser's own nudge.
        if (open && window.scrollY !== 0) window.scrollTo(0, 0);
      });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return null;
}
