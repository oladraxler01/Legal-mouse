"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Scroll motion for the marketing pages: reveals (.rv, .tl, .rv-in) and counting numbers ([data-count]). */
export default function SiteMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.classList.add("in");
          io.unobserve(el);
          const to = el.dataset.count;
          if (to !== undefined) {
            const target = Number(to);
            if (reduce) {
              el.textContent = String(target);
              continue;
            }
            const t0 = performance.now();
            const step = (n: number) => {
              const q = Math.min(1, (n - t0) / 1400);
              el.textContent = String(Math.round(target * (1 - Math.pow(1 - q, 3))));
              if (q < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -5% 0px" },
    );
    const scan = () =>
      document.querySelectorAll(".lms .rv:not(.in), .lms .tl:not(.in), .lms [data-count], .lms .rv-in:not(.in)").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
  return null;
}
