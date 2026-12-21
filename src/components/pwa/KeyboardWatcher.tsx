"use client";

import { useEffect } from "react";

/**
 * Phones: tells the page when the on-screen keyboard is open, and how tall it is.
 * Sets <html data-keyboard="open|closed"> and the CSS variable --kb-inset, so the bottom menu
 * can hide and chat boxes can sit right on top of the keyboard (see globals.css).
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
        const open = inset > 120;
        root.style.setProperty("--kb-inset", `${open ? Math.round(inset) : 0}px`);
        root.dataset.keyboard = open ? "open" : "closed";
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
