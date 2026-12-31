import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="lms-foot">
      <Link href="/" className="lms-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" />
        Legal Mouse
      </Link>
      <nav aria-label="Footer">
        <Link href="/features">Features</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/about">About</Link>
        <Link href="/waitlist">Waitlist</Link>
        <Link href="/install">Install the app</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </nav>
      <div className="copy">© {new Date().getFullYear()} Legal Mouse. Built for Nigerian law students.</div>
    </footer>
  );
}
