import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Image from "next/image";
import InstallActions from "./InstallActions";

export const metadata: Metadata = pageMeta(
  "Get the Legal Mouse app",
  "Install Legal Mouse on your phone. Free, no app store needed, opens full screen like any app.",
  "/install",
);

export default function InstallPage() {
  return (
    <main className="min-h-[80vh] bg-surface px-6 pt-12 pb-20 flex justify-center">
      <div className="w-full max-w-md text-center">
        <Image src="/icons/icon-512-v2.png" alt="Legal Mouse app icon" width={112} height={112} priority className="mx-auto rounded-[28px] shadow-xl shadow-primary/25" />
        <h1 className="mt-7 text-3xl font-headline font-extrabold tracking-tight text-on-surface">Get the Legal Mouse app</h1>
        <p className="mt-3 text-on-surface-variant">Free. No app store needed. Opens full screen like any app.</p>
        <InstallActions />
        <div className="mt-10 space-y-3 text-left">
          <div className="rounded-2xl bg-surface-container px-5 py-4">
            <p className="font-bold text-on-surface">Android</p>
            <p className="mt-1 text-sm text-on-surface-variant">Tap Install above, then Install again.</p>
          </div>
          <div className="rounded-2xl bg-surface-container px-5 py-4">
            <p className="font-bold text-on-surface">iPhone</p>
            <p className="mt-1 text-sm text-on-surface-variant">Open this page in Safari → Share → Add to Home Screen → Add.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
