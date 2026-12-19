"use client";

import { useEffect, useRef } from "react";
import { markSvg } from "./mark";

/*
 * Launch intro for the installed app: a blank page, a mouse runs in, takes the page corner
 * in its mouth and turns the page like a book, revealing the purple Legal Mouse screen.
 * A script in the root layout adds the `lm-intro` class to <html> before first paint (installed
 * app only, once per launch, never with "reduce motion"), so the overlay shows instantly.
 */

const END = 3.0; // seconds until the overlay fades away
const FADE = 0.35;

type Pt = [number, number];
const cl = (x: number) => Math.max(0, Math.min(1, x));
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const eb = (x: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Keep the part of a polygon where n·p <= c.
function clip(poly: Pt[], n: Pt, c: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = n[0] * a[0] + n[1] * a[1] - c, db = n[0] * b[0] + n[1] * b[1] - c;
    if (da <= 0) out.push(a);
    if (da <= 0 !== db <= 0) {
      const k = da / (da - db);
      out.push([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]);
    }
  }
  return out;
}
const pts = (p: Pt[]) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ");

// Side-view mouse facing right, mouth at (0,0). `ph` drives the running legs and tail.
function mouse(ph: number, s: number) {
  const leg = (hx: number, hy: number, a: number, len: number, w: number) =>
    `<g transform="translate(${hx},${hy}) rotate(${a.toFixed(1)})"><rect x="${-w / 2}" y="0" width="${w}" height="${len}" rx="${w / 2}" fill="url(#lmLegs)"/><ellipse cx="${w * 0.55}" cy="${len}" rx="${w * 0.95}" ry="${w * 0.5}" fill="#e7a7a9"/></g>`;
  const A = Math.sin(ph) * 38, B = Math.sin(ph + Math.PI) * 38, bob = Math.abs(Math.sin(ph)) * 2.2;
  const tail = `M-92 -14 C -122 ${(-20 + Math.sin(ph * 0.5) * 10).toFixed(1)}, -140 ${(-2 + Math.sin(ph * 0.5 + 1) * 12).toFixed(1)}, -172 ${(-16 + Math.sin(ph * 0.5 + 2) * 14).toFixed(1)}`;
  return `<g transform="scale(${s})"><g transform="translate(0,${(-bob).toFixed(1)})">
  <path d="${tail}" fill="none" stroke="#d99a9d" stroke-width="4.5" stroke-linecap="round"/>
  ${leg(-74, -6, B * 0.9, 22, 7)}${leg(-30, -4, A * 0.9, 20, 6.5)}
  <ellipse cx="-58" cy="-20" rx="42" ry="22" fill="url(#lmBody)"/>
  <ellipse cx="-56" cy="-9" rx="32" ry="10" fill="#cfc6bf" opacity=".55"/>
  <path d="M-30 -32 C -14 -36, -4 -26, 2 -12 C 3 -8, 0 -5, -4 -5 C -16 -4, -26 -6, -32 -10 Z" fill="url(#lmHead)"/>
  <ellipse cx="-28" cy="-36" rx="10" ry="12" fill="#a59d97" transform="rotate(-18 -28 -36)"/><ellipse cx="-28" cy="-35.5" rx="6.5" ry="8.5" fill="#eab0b2" transform="rotate(-18 -28 -36)"/>
  <circle cx="-13" cy="-22" r="3.3" fill="#141016"/><circle cx="-12" cy="-23.2" r="1" fill="#fff"/>
  <circle cx="2.2" cy="-12" r="2.6" fill="#e48c95"/>
  <g stroke="#5d5560" stroke-width=".7" opacity=".7"><path d="M-2 -12 L 16 -18"/><path d="M-2 -11 L 17 -11"/><path d="M-3 -10 L 15 -4"/></g>
  ${leg(-80, -4, A, 24, 7.5)}${leg(-34, -2, B, 22, 7)}
  </g></g>`;
}

// Page + mouse layer at time t for a W×H screen.
function scene(t: number, W: number, H: number) {
  const run = cl((t - 0.58) / 1.3), k = eio(run);
  const px = 2 + (2 * W + 900 - 2) * k, py = Math.min(px * 0.62, 122) + 14 * k;
  const P: Pt = [Math.max(px, 0.01), py];
  const app = eo(cl((t - 0.1) / 0.38));
  const mx = run > 0 ? P[0] : -130 + 132 * app, my = run > 0 ? P[1] : -70 + 71 * app;
  const ang = run > 0 ? (px * 0.62 < 122 ? 30 : Math.max(0, 30 - (px - 197) * 0.5)) : 32;
  const ph = t > 0.48 && t < 0.58 ? 0 : t * 2 * Math.PI * 7.5;
  const page: Pt[] = [[0, 0], [W, 0], [W, H], [0, H]];
  let svg: string;
  if (run <= 0) svg = `<polygon points="${pts(page)}" fill="#fbfaf7"/>`;
  else {
    const len = Math.hypot(P[0], P[1]), u: Pt = [P[0] / len, P[1] / len], c = len / 2;
    const lifted = clip(page, u, c);
    const rest = clip(page, [-u[0], -u[1]], -c);
    const flap = lifted.map(([x, y]): Pt => {
      const d = u[0] * x + u[1] * y - c;
      return [x - 2 * d * u[0], y - 2 * d * u[1]];
    });
    const fx = c * u[0], fy = c * u[1];
    svg = `<polygon points="${pts(rest)}" fill="#fbfaf7"/>
     <linearGradient id="lmFold" gradientUnits="userSpaceOnUse" x1="${fx}" y1="${fy}" x2="${fx + u[0] * 120}" y2="${fy + u[1] * 120}"><stop offset="0" stop-color="#cfc8d6"/><stop offset=".25" stop-color="#f3f0f6"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
     <linearGradient id="lmCast" gradientUnits="userSpaceOnUse" x1="${fx}" y1="${fy}" x2="${fx - u[0] * 40}" y2="${fy - u[1] * 40}"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
     <polygon points="${pts(lifted)}" fill="url(#lmCast)"/>
     <polygon points="${pts(flap)}" fill="url(#lmFold)" filter="url(#lmSh)"/>`;
  }
  if (mx < W + 200) svg += `<g transform="translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${ang.toFixed(1)})" filter="url(#lmMs)">${mouse(ph, 1.3)}</g>`;
  return svg;
}

export default function LaunchIntro() {
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<SVGGElement>(null);
  const logo = useRef<SVGSVGElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const shine = useRef<HTMLElement>(null);
  const foot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("lm-intro")) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const W = window.innerWidth, H = window.innerHeight;
      if (layer.current) layer.current.innerHTML = scene(t, W, H);
      const lg = cl((t - 1.55) / 0.7), wd = cl((t - 1.85) / 0.6);
      const tilt = t > 2.4 ? 7 * Math.sin((t - 2.4) * Math.PI * 1.25) * cl((t - 2.4) / 0.5) : 0;
      if (logo.current) {
        logo.current.innerHTML = markSvg("#fff", tilt);
        logo.current.style.opacity = String(lg);
        logo.current.style.transform = `scale(${0.6 + 0.4 * eb(lg)})`;
      }
      if (glow.current) {
        glow.current.style.opacity = String(lg);
        glow.current.style.transform = `translate(-50%,-62%) scale(${0.7 + 0.3 * eo(lg)})`;
      }
      if (word.current) {
        word.current.style.opacity = String(wd);
        word.current.style.transform = `translateY(${(1 - eo(wd)) * 16}px)`;
      }
      if (tag.current) tag.current.style.opacity = String(cl((t - 2.05) / 0.6));
      if (bar.current) bar.current.style.opacity = String(cl((t - 2.3) / 0.4));
      if (shine.current) shine.current.style.left = `${-40 + ((t * 0.7) % 1) * 140}%`;
      if (foot.current) foot.current.style.opacity = String(cl((t - 2.2) / 0.5));
      if (root.current) root.current.style.opacity = String(1 - cl((t - END) / FADE));
      if (t < END + FADE) raf = requestAnimationFrame(tick);
      else html.classList.remove("lm-intro");
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={root} id="lm-intro" aria-hidden="true" className="fixed inset-0 z-[20000] overflow-hidden font-body">
      <div className="absolute inset-0" style={{ background: "radial-gradient(120vw 60vh at 50% 36%,#8b2ff0 0%,#6e00c1 34%,#3b0a74 68%,#14052b 100%)" }} />
      <div
        ref={glow}
        className="absolute left-1/2 top-[40%] w-[394px] h-[394px] rounded-full"
        style={{ opacity: 0, background: "radial-gradient(circle,#c084fc55 0%,#a855f71f 42%,transparent 70%)" }}
      />
      <div className="absolute inset-x-0 top-[40%] -translate-y-1/2 flex flex-col items-center">
        <svg ref={logo} viewBox="0 0 100 100" width="164" height="164" style={{ opacity: 0 }} />
        <div ref={word} className="mt-4 text-white text-[37px] font-extrabold tracking-[-1px]" style={{ opacity: 0 }}>
          Legal Mouse
        </div>
        <div ref={tag} className="mt-1.5 text-[16px] font-medium text-[#e9d5ff]" style={{ opacity: 0 }}>
          Master the law. Master the court.
        </div>
      </div>
      <div ref={bar} className="absolute left-1/2 bottom-[110px] w-[132px] h-1 -translate-x-1/2 rounded-full bg-white/15 overflow-hidden" style={{ opacity: 0 }}>
        <i ref={shine} className="absolute top-0 h-full w-[40%] rounded-full" style={{ background: "linear-gradient(90deg,transparent,#fff,transparent)" }} />
      </div>
      <div ref={foot} className="absolute inset-x-0 bottom-[46px] text-center text-xs font-semibold tracking-[2px] text-[#d8b4fecc]" style={{ opacity: 0 }}>
        FOR NIGERIAN LAW STUDENTS
      </div>
      <svg className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <linearGradient id="lmBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a39b95" /><stop offset=".6" stopColor="#857d78" /><stop offset="1" stopColor="#6d6661" /></linearGradient>
          <linearGradient id="lmHead" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a8a09a" /><stop offset="1" stopColor="#7c746f" /></linearGradient>
          <linearGradient id="lmLegs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d7570" /><stop offset="1" stopColor="#d8a1a3" /></linearGradient>
          <filter id="lmSh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="9" floodColor="#14052b" floodOpacity=".45" /></filter>
          <filter id="lmMs"><feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity=".25" /></filter>
        </defs>
        <g ref={layer}>
          <rect width="100%" height="100%" fill="#fbfaf7" />
        </g>
      </svg>
    </div>
  );
}
