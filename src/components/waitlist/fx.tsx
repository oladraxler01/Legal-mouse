"use client";

// Small motion building blocks for the waitlist page.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, motion, useInView, useMotionTemplate, useMotionValue } from "framer-motion";

/** Deterministic pseudo-random in [0,1) so renders stay pure. */
export const rand = (i: number) => {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

/** Fades and lifts children into view as they scroll on screen. */
export function Reveal({ children, delay = 0, y = 24, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `to` once it's on screen. */
export function CountUp({ to, duration = 1.4, className }: { to: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, to, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = Math.round(v).toLocaleString()) });
    return () => c.stop();
  }, [inView, to, duration]);
  return <span ref={ref} className={className}>0</span>;
}

/** Cycles through words with a vertical slide. */
export function WordRotator({ words, className, interval = 2400 }: { words: string[]; className?: string; interval?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className="relative inline-grid overflow-hidden -mb-[0.14em] align-baseline">
      {/* Reserve the width of the longest word so the line doesn't jump */}
      <span className="invisible col-start-1 row-start-1">{words.reduce((a, b) => (b.length > a.length ? b : a))}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={words[i]}
          className={`col-start-1 row-start-1 ${className || ""}`}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Types text out character by character (pure CSS-free, replays on remount). */
export function Typewriter({ text, delay = 0, speed = 0.018, className }: { text: string; delay?: number; speed?: number; className?: string }) {
  return (
    <span className={className} aria-label={text}>
      {text.split("").map((ch, i) => (
        <motion.span key={i} aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + i * speed, duration: 0.01 }}>
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

/** Card with a soft light that follows the cursor. */
export function SpotlightCard({ children, className }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const bg = useMotionTemplate`radial-gradient(420px circle at ${x}px ${y}px, rgba(127,34,206,0.12), transparent 70%)`;
  return (
    <motion.div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set(e.clientX - r.left);
        y.set(e.clientY - r.top);
      }}
      onMouseLeave={() => {
        x.set(-400);
        y.set(-400);
      }}
      whileHover={{ y: -6 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={`relative overflow-hidden ${className || ""}`}
    >
      <motion.div className="pointer-events-none absolute inset-0" style={{ background: bg }} />
      {children}
    </motion.div>
  );
}

/** One-off confetti burst from the centre of its parent. */
export function Confetti({ count = 46 }: { count?: number }) {
  const colors = ["#7f22ce", "#c084fc", "#f0abfc", "#22c55e", "#facc15", "#60a5fa"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const angle = rand(i) * Math.PI * 2;
        const dist = 110 + rand(i + 99) * 190;
        const size = 6 + rand(i + 7) * 6;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-24 block"
            style={{ width: size, height: size * (rand(i + 3) > 0.5 ? 0.45 : 1), background: colors[i % colors.length], borderRadius: rand(i + 5) > 0.6 ? 99 : 2 }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.75 + 140, opacity: 0, rotate: (rand(i + 11) - 0.5) * 720, scale: 1 }}
            transition={{ duration: 1.4 + rand(i + 13) * 0.8, ease: [0.16, 1, 0.3, 1] }}
          />
        );
      })}
    </div>
  );
}

/** Infinite horizontal ticker. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = [...items, ...items];
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "100px" }); // only animate while on screen
  return (
    <div ref={ref} className={`relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)] ${className || ""}`}>
      <motion.div className="flex w-max gap-3" animate={inView ? { x: ["0%", "-50%"] } : undefined} transition={{ duration: 38, ease: "linear", repeat: Infinity }}>
        {row.map((t, i) => (
          <span key={i} className="whitespace-nowrap rounded-full border border-outline-variant/30 bg-surface-container-lowest px-4 py-2 text-sm font-semibold text-on-surface-variant">
            {t}
          </span>
        ))}
      </motion.div>
    </div>
  );
}
