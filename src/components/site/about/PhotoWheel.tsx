"use client";

import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

/** Photos glide past in an endless loop, curving like a wheel. Hover (or touch) pauses it. */
export default function PhotoWheel({ photos }: { photos: { src: string; alt: string }[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const items = photos.length ? photos : Array.from({ length: 8 }, (_, i) => ({ src: "", alt: `Photo ${i + 1}` }));
  // Repeat the photos until one pass is wide enough to fill the screen, then double it for a seamless loop.
  const base = Array.from({ length: Math.max(items.length, Math.ceil(8 / items.length) * items.length) }, (_, i) => items[i % items.length]);
  const loop = [...base, ...base];

  useEffect(() => {
    const w = wrap.current, t = track.current;
    if (!w || !t) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = 0, paused = false, last = performance.now(), raf = 0, visible = true;
    const pause = () => (paused = true), play = () => (paused = false);
    w.addEventListener("mouseenter", pause);
    w.addEventListener("mouseleave", play);
    w.addEventListener("touchstart", pause, { passive: true });
    w.addEventListener("touchend", play);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(w);
    const slides = Array.from(t.children) as HTMLElement[];
    const frame = (n: number) => {
      const dt = Math.min(64, n - last);
      last = n;
      if (visible) {
        if (!paused && !reduce) x -= dt * 0.06;
        const half = t.scrollWidth / 2;
        if (-x >= half) x += half;
        t.style.transform = `translateX(${x}px)`;
        const c = w.getBoundingClientRect(), mid = c.left + c.width / 2;
        for (const sl of slides) {
          const r = sl.getBoundingClientRect();
          const d = Math.max(-1.4, Math.min(1.4, (r.left + r.width / 2 - mid) / (c.width / 2)));
          sl.style.transform = `rotateY(${-d * 28}deg) translateZ(${-Math.abs(d) * 120}px) scale(${1 - Math.abs(d) * 0.08})`;
          sl.style.opacity = String(1 - Math.min(0.6, Math.abs(d) * 0.35));
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      w.removeEventListener("mouseenter", pause);
      w.removeEventListener("mouseleave", play);
      w.removeEventListener("touchstart", pause);
      w.removeEventListener("touchend", play);
    };
  }, []);

  return (
    <div className="wheel" ref={wrap}>
      <div className="track" ref={track}>
        {loop.map((p, i) => (
          <div className="slide" key={i} aria-hidden={i >= items.length}>
            {p.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.src} alt={i < items.length ? p.alt : ""} loading="lazy" />
            ) : (
              <div className="ph"><Users /><span>{p.alt}</span><span style={{ fontWeight: 500, fontSize: 11.5, opacity: 0.8 }}>Photo coming soon</span></div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
