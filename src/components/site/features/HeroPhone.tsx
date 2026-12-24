"use client";

import { useEffect, useRef, useState } from "react";
import Phone, { type ScreenId } from "./Phone";

/** The hero phone: spins in, sways, and taps through the app by itself. */
const SEQ: [number, ScreenId][] = [
  [0, "assistant"],
  [3, "coach"],
  [5, "trials"],
  [7, "supervisor"],
  [1, "notes"],
  [6, "groups"],
];

export default function HeroPhone({ children }: { children?: React.ReactNode }) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const tapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<ScreenId>("home");
  const [pressed, setPressed] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    let i = 0;
    const moveTap = (k: number) => {
      const phone = phoneRef.current, tap = tapRef.current;
      if (!phone || !tap) return;
      const scr = phone.querySelector(".scr") as HTMLElement;
      const ic = phone.querySelector(`.screen[data-s=home] .pic[data-k="${k}"] span`) as HTMLElement | null;
      if (!ic) return;
      const a = scr.getBoundingClientRect(), r = ic.getBoundingClientRect();
      const scale = a.width / scr.offsetWidth || 1;
      tap.style.opacity = "1";
      tap.style.left = `${(r.left - a.left) / scale + 4}px`;
      tap.style.top = `${(r.top - a.top) / scale + 4}px`;
    };
    const run = () => {
      const [k, name] = SEQ[i];
      setScreen("home");
      const tap = tapRef.current;
      if (tap) {
        tap.style.opacity = "0";
        tap.style.left = "120px";
        tap.style.top = "480px";
      }
      later(() => moveTap(k), 700);
      later(() => {
        tap?.classList.add("click");
        setPressed(k);
      }, 1500);
      later(() => {
        tap?.classList.remove("click");
        if (tap) tap.style.opacity = "0";
        setPressed(null);
        setScreen(name);
      }, 1850);
      i = (i + 1) % SEQ.length;
      later(run, 6200);
    };
    later(run, 1800);
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !window.matchMedia("(hover: hover)").matches) return;
    const hero = stage.closest(".hero") as HTMLElement | null;
    const onMove = (e: MouseEvent) => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      stage.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
    };
    hero?.addEventListener("mousemove", onMove);
    return () => hero?.removeEventListener("mousemove", onMove);
  }, []);

  return (
    <div className="stage" ref={stageRef}>
      <Phone ref={phoneRef} className="spin" screen={screen} pressed={pressed} tap={<div className="tap" ref={tapRef} />} />
      {children}
    </div>
  );
}
