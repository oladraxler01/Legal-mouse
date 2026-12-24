"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function Faq({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(0);
  return (
    <div style={{ marginTop: 20 }}>
      {items.map(([q, a], i) => (
        // The reveal class lives on a wrapper: changing "open" must not wipe the "in" class the scroll observer added.
        <div key={q} className="rv" style={{ transitionDelay: `${i * 0.06}s` }}>
        <div className={`qa ${open === i ? "open" : ""}`}>
          <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            {q}
            <ChevronDown />
          </button>
          <div className="a"><div><p>{a}</p></div></div>
        </div>
        </div>
      ))}
    </div>
  );
}
