"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase";

interface Preview {
  id: string;
  title: string;
  institution: string | null;
  level: string | null;
  student: string;
  already_joined: boolean;
}

export default function JoinProjectPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null | undefined>(undefined);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const [{ data: p }, { data: s }] = await Promise.all([
        supabase.rpc("preview_project_invite", { p_code: code }),
        supabase.from("supervisors").select("status").eq("user_id", user?.id || "").maybeSingle(),
      ]);
      setPreview((p as Preview) || null);
      setStatus(s?.status || "none");
    })();
  }, [code]);

  async function join() {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("join_project_as_supervisor", { p_code: code });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/supervisor/${data}`);
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 flex items-start justify-center">
      <div className="max-w-xl w-full rounded-3xl border border-outline-variant/20 bg-surface-container-low p-8 mt-8">
        <GraduationCap className="w-10 h-10 text-primary mb-4" />
        {preview === undefined ? (
          <p className="flex items-center gap-2 text-on-surface-variant"><Loader2 className="w-4 h-4 animate-spin" /> Loading invite…</p>
        ) : preview === null ? (
          <>
            <h1 className="font-headline text-2xl font-bold mb-2">Invite link not found</h1>
            <p className="text-on-surface-variant">Ask the student to send their project link again.</p>
          </>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">Supervision invite</p>
            <h1 className="font-headline text-2xl font-bold mb-2">{preview.student} has invited you to supervise their project</h1>
            <p className="font-medium mb-1">&ldquo;{preview.title}&rdquo;</p>
            <p className="text-sm text-on-surface-variant mb-6">{[preview.institution, preview.level].filter(Boolean).join(" · ")}</p>
            {preview.already_joined ? (
              <Link href={`/supervisor/${preview.id}`} className="inline-flex bg-primary text-on-primary px-6 py-3 rounded-xl font-bold">Open project</Link>
            ) : status === "approved" ? (
              <button onClick={join} disabled={busy} className="inline-flex items-center gap-2 bg-primary text-on-primary px-6 py-3 rounded-xl font-bold disabled:opacity-50">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Accept and open project
              </button>
            ) : status === "pending" ? (
              <p className="text-sm rounded-xl bg-amber-500/10 text-amber-700 p-4">Your supervisor request is still being verified. Open this link again once you&apos;re approved.</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-on-surface-variant">Only verified lecturers can supervise projects. Request supervisor access first. It only takes a minute.</p>
                <Link href="/supervisor/lecturer" className="inline-flex bg-primary text-on-primary px-6 py-3 rounded-xl font-bold">Request supervisor access</Link>
              </div>
            )}
            {error && (
              <p className="text-sm text-red-600 mt-3">
                {error}
                {/subscription/i.test(error) && (
                  <>
                    {" "}
                    <Link href="/supervisor/lecturer" className="font-bold underline">Activate your subscription</Link>, then open this link again.
                  </>
                )}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
