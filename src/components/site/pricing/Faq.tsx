"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function Faq({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(0);
  return (
    <div style={{ marginTop: 20 }}>
      {items.map(([q, a], i) => (
        <div key={q} className={`qa rv ${open === i ? "open" : ""}`} style={{ transitionDelay: `${i * 0.06}s` }}>
          <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            {q}
            <ChevronDown />
          </button>
          <div className="a"><div><p>{a}</p></div></div>
        </div>
      ))}
    </div>
  );
}
