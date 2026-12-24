"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { SIGNUP_HREF, WAITLIST_MODE } from "@/lib/waitlistMode";
import { pad, useLaunch } from "./launch";

const links = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

function Strip() {
  const p = useLaunch();
  if (p?.live) {
    return (
      <div className="lms-strip">
        <span className="dot" />
        Legal Mouse is live · <Link href={SIGNUP_HREF}>Get started</Link>
      </div>
    );
  }
  return (
    <div className="lms-strip">
      <span className="dot" />
      <span className="long">Legal Mouse launches</span> <b>1 January 2027</b> ·{" "}
      <b>{p ? `${pad(p.d)}d ${pad(p.h)}h ${pad(p.m)}m ${pad(p.s)}s` : "--"}</b> <span className="long">to go</span> ·{" "}
      <Link href="/waitlist">{WAITLIST_MODE ? "Join the waitlist" : "Get started"}</Link>
    </div>
  );
}

export default function SiteHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(true);
  const overPhoto = pathname === "/";

  useEffect(() => {
    const onScroll = () => setTop(window.scrollY < 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Close the menu when the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  return (
    <>
      <header className="lms-head">
        <Strip />
        <div className={`lms-nav ${overPhoto && top ? "over" : ""}`}>
          <Link href="/" className="lms-logo" aria-label="Legal Mouse home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.png" alt="" />
            Legal Mouse
          </Link>
          <nav className="lms-links" aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={pathname === l.href ? "on" : ""}>
                {l.label}
              </Link>
            ))}
            <Link href="/waitlist" className="lms-pill">
              <i />
              {WAITLIST_MODE ? "Join waitlist" : "Sign up"}
            </Link>
          </nav>
          <div className="lms-right">
            <button className="lms-icon theme" onClick={toggleTheme} aria-label="Switch light or dark">
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
            <Link href="/login" className="lms-login">
              Login
            </Link>
            <Link href={SIGNUP_HREF} className="btn">
              Get started
            </Link>
          </div>
          <button className="lms-icon lms-burger" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu />
          </button>
        </div>
      </header>

      <div className={`lms-menu ${open ? "open" : ""}`} aria-hidden={!open}>
        <div className="top">
          <Link href="/" className="lms-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.png" alt="" />
            Legal Mouse
          </Link>
          <div style={{ display: "flex", gap: 4 }}>
            <button className="lms-icon" onClick={toggleTheme} aria-label="Switch light or dark" style={{ color: "#fff" }}>
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
            <button className="lms-icon" onClick={() => setOpen(false)} aria-label="Close menu" style={{ color: "#fff", opacity: 1 }}>
              <X />
            </button>
          </div>
        </div>
        <nav>
          {[{ href: "/", label: "Home" }, ...links, { href: "/waitlist", label: WAITLIST_MODE ? "Join the waitlist" : "Sign up" }].map((l, i) => (
            <Link key={l.href} href={l.href} className={l.href === "/waitlist" ? "hl" : ""} style={{ transitionDelay: open ? `${0.08 + i * 0.07}s` : "0s" }}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="bottom">
          <Link href={SIGNUP_HREF} className="btn w">
            Get started
          </Link>
          <Link href="/login" className="btn g">
            Login
          </Link>
        </div>
      </div>
    </>
  );
}
