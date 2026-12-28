import type { Metadata } from "next";
import { KeyRound } from "lucide-react";

export const metadata: Metadata = { title: "Set up your account · Legal Mouse", robots: { index: false } };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ t?: string; e?: string }> }) {
  const { t = "", e } = await searchParams;
  return (
    <main className="bg-[#f9f9f9] text-[#1b1b1b] min-h-screen pt-28 md:pt-36 pb-16 px-5">
      <div className="max-w-md mx-auto bg-white border border-[#eee] rounded-3xl p-7 md:p-9 text-center">
        <span className="w-14 h-14 rounded-2xl bg-[#f3e8fc] text-[#6e00c1] flex items-center justify-center mx-auto"><KeyRound className="w-7 h-7" /></span>
        <h1 className="font-headline text-2xl md:text-3xl font-extrabold mt-5">Welcome, ambassador</h1>
        <p className="text-[15px] text-[#5b5466] mt-3 leading-relaxed">Your Legal Mouse account is ready. Choose a password to open your ambassador page.</p>
        {e === "used" && <p className="mt-4 text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">You&apos;ve already set up your account. Sign in instead.</p>}
        {e === "bad" && <p className="mt-4 text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">This link isn&apos;t valid. Use the button in your latest email, or reset your password from the sign-in page.</p>}
        {e ? (
          <a href="/login" style={{ color: "#fff" }} className="mt-7 h-12 rounded-2xl bg-[#6e00c1] font-extrabold flex items-center justify-center">Sign in</a>
        ) : (
          <form method="post" action="/api/race/welcome" className="mt-7">
            <input type="hidden" name="t" value={t} />
            <button type="submit" className="w-full h-12 rounded-2xl bg-[#6e00c1] text-white font-extrabold cursor-pointer">Set my password</button>
          </form>
        )}
      </div>
    </main>
  );
}
