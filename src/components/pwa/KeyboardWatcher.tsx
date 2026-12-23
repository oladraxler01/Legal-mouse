"use client";

import { useEffect } from "react";

/**
 * Phones: keeps the app inside the part of the screen you can actually see.
 * When the on-screen keyboard opens, phones either slide the page up behind the keyboard or
 * shrink the whole window. This sets <html data-keyboard="open|closed"> plus --vvh (visible height)
 * and --vv-top (how far the browser slid the view), and globals.css pins the app frame to that
 * visible area, hides the bottom menu, and keeps the header in view.
 *
 * The keyboard counts as open when a text box has focus and the visible height is well below the
 * tallest height seen for this orientation. That works whether or not the window itself shrinks.
 */
export default function KeyboardWatcher() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    let tallest = 0;
    let landscape = window.innerWidth > window.innerHeight;

    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === "TEXTAREA") return true;
      if (el.tagName !== "INPUT") return false;
      const t = (el as HTMLInputElement).type;
      return !["button", "checkbox", "radio", "range", "file", "submit", "reset", "color", "image"].includes(t);
    };

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const nowLandscape = window.innerWidth > window.innerHeight;
        if (nowLandscape !== landscape) {
          landscape = nowLandscape;
          tallest = 0;
        }
        const visible = vv ? vv.height : window.innerHeight;
        const top = vv ? vv.offsetTop : 0;
        const focused = typing();
        // Learn the full height only while no keyboard can be up.
        if (!focused) tallest = Math.max(window.innerHeight, visible);
        else if (!tallest) tallest = window.innerHeight;
        const open = focused && tallest - visible > 120;
        root.style.setProperty("--vvh", `${Math.round(visible)}px`);
        root.style.setProperty("--vv-top", `${open ? Math.round(top) : 0}px`);
        root.style.setProperty("--kb-inset", `${open ? Math.round(Math.max(0, tallest - visible - top)) : 0}px`);
        if (root.dataset.keyboard !== (open ? "open" : "closed")) {
          root.dataset.keyboard = open ? "open" : "closed";
          window.dispatchEvent(new Event("lm-keyboard"));
        }
        // The page itself never needs to scroll; undo the browser's own nudge.
        if (open && (window.scrollY !== 0 || document.scrollingElement?.scrollTop)) window.scrollTo(0, 0);
      });
    };

    update();
    // Keyboards animate in; check again as they settle.
    const settle = () => {
      update();
      setTimeout(update, 120);
      setTimeout(update, 350);
    };
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    document.addEventListener("focusin", settle);
    document.addEventListener("focusout", settle);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
      document.removeEventListener("focusin", settle);
      document.removeEventListener("focusout", settle);
    };
  }, []);
  return null;
}
