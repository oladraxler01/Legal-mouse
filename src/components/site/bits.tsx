"use client";

import { useEffect, useState } from "react";

/** Headline words that rise in one by one. */
export function Words({ text, start = 0.15, step = 0.08, className = "" }: { text: string; start?: number; step?: number; className?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i}>
          <span className={`wd ${className}`} style={{ animationDelay: `${start + i * step}s` }}>
            {w}
          </span>{" "}
        </span>
      ))}
    </>
  );
}

/** A word that swaps every few seconds. */
export function WordRotator({ words, every = 2400 }: { words: string[]; every?: number }) {
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => {
      setI((cur) => {
        setPrev(cur);
        return (cur + 1) % words.length;
      });
    }, every);
    return () => clearInterval(id);
  }, [words.length, every]);
  return (
    <span className="rot" aria-live="off">
      {words.map((w, k) => (
        <span key={w} className={k === i ? "on" : k === prev ? "out" : ""}>
          {w}
        </span>
      ))}
    </span>
  );
}
