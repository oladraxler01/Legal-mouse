import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { Check, EllipsisVertical, Share, SquarePlus, UserPlus } from "lucide-react";
import InstallActions from "./InstallActions";

export const metadata: Metadata = pageMeta(
  "Get the Legal Mouse app",
  "Install Legal Mouse on your phone. Free, no app store needed, opens full screen like any app.",
  "/install",
);

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function InstallPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const q = await searchParams;
  const invite = one(q.invite).replace(/[^a-f0-9]/gi, "").slice(0, 64);
  const ref = one(q.ref).replace(/[^A-Za-z0-9-]/g, "").slice(0, 40).toUpperCase();
  const ready = one(q.ready) === "1";
  const register = `/register?${new URLSearchParams({ ...(invite ? { invite } : {}), ...(ref ? { ref } : {}) }).toString()}`;
  return (
    <main className="min-h-[80vh] bg-surface px-6 pt-12 pb-20 flex justify-center">
      <div className="w-full max-w-md text-center">
        <Image src="/icons/icon-512-v2.png" alt="Legal Mouse app icon" width={112} height={112} priority className="mx-auto rounded-[28px] shadow-xl shadow-primary/25" />
        <h1 className="mt-7 text-3xl font-headline font-extrabold tracking-tight text-on-surface">Get the Legal Mouse app</h1>
        <p className="mt-3 text-on-surface-variant">Free. No app store needed. Opens full screen like any app.</p>
        {(
          <ol className="mt-8 space-y-3 text-left">
            <li className={`rounded-2xl px-5 py-4 flex gap-3 items-start ${ready ? "bg-green-50 text-green-900" : "bg-primary/5 border-[1.5px] border-primary/30"}`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-extrabold ${ready ? "bg-green-600 text-white" : "bg-primary text-white"}`}>{ready ? <Check className="w-4 h-4" /> : "1"}</span>
              <div className="flex-1">
                <p className="font-bold">{ready ? "Your account is ready" : "Create your account"}</p>
                {ready ? (
                  <p className="text-sm mt-0.5">Now add the app to your phone below.</p>
                ) : (
                  <>
                    <p className="text-sm text-on-surface-variant mt-0.5">
                      {invite ? "Your personal invite is in this link. Choose a password to finish." : "Do this first. It takes a minute: your name, email and a password."}
                    </p>
                    <Link href={register} style={{ color: "#fff" }} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
                      <UserPlus className="w-4 h-4" /> Create my account
                    </Link>
                    <p className="mt-2 text-xs text-on-surface-variant">
                      Already have an account? <Link href="/login" className="font-semibold text-primary underline">Log in</Link>, then come back here.
                    </p>
                  </>
                )}
              </div>
            </li>
            <li className="rounded-2xl bg-surface-container px-5 py-4 flex gap-3 items-start">
              <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-extrabold bg-surface-container-high text-on-surface">2</span>
              <div>
                <p className="font-bold text-on-surface">Add the app to your phone</p>
                <p className="text-sm text-on-surface-variant mt-0.5">{ready ? "Follow the steps for your phone below." : "After you create your account, you’ll come back here to do this."}</p>
              </div>
            </li>
          </ol>
        )}
        <InstallActions />
        <div className="mt-10 space-y-3 text-left">
          <div className="rounded-2xl bg-surface-container px-5 py-4">
            <p className="font-bold text-on-surface">Android (use Chrome)</p>
            <ol className="mt-2 space-y-1.5 text-sm text-on-surface-variant list-decimal pl-5">
              <li>Tap <b className="text-on-surface">Install Legal Mouse</b> above, then <b className="text-on-surface">Install</b>.</li>
              <li>No pop-up? Tap the <EllipsisVertical className="inline h-4 w-4 align-[-3px]" aria-label="menu" /> menu (top or bottom right), scroll down the menu, then <b className="text-on-surface">Add to Home screen</b> or <b className="text-on-surface">Install app</b>.</li>
              <li>Open Legal Mouse from your home screen.</li>
            </ol>
          </div>
          <div className="rounded-2xl bg-surface-container px-5 py-4">
            <p className="font-bold text-on-surface">iPhone (use Safari)</p>
            <ol className="mt-2 space-y-1.5 text-sm text-on-surface-variant list-decimal pl-5">
              <li>Open this page in <b className="text-on-surface">Safari</b>.</li>
              <li>Tap the <b className="text-on-surface">Share</b> button <Share className="inline h-4 w-4 align-[-3px]" aria-label="share" /> at the bottom.</li>
              <li>Scroll down and tap <b className="text-on-surface">Add to Home Screen</b> <SquarePlus className="inline h-4 w-4 align-[-3px]" aria-hidden />, then <b className="text-on-surface">Add</b>.</li>
              <li>Open Legal Mouse from your home screen.</li>
            </ol>
          </div>
        </div>
      </div>
    </main>
  );
}
