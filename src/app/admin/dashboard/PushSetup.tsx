"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Circle, Copy, KeyRound } from "lucide-react";
import { pushSetupStatusAction } from "@/app/actions/admin";

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const Item = ({ ok, children }: { ok?: boolean; children: React.ReactNode }) => (
  <li className="flex items-start gap-2 text-sm">
    {ok ? <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 shrink-0" /> : <Circle className="w-4 h-4 text-on-surface-variant/40 mt-0.5 shrink-0" />}
    <span>{children}</span>
  </li>
);

/**
 * Setup for phone notifications. The two keys are made here, in the admin's own browser,
 * and go straight into Vercel. They are never sent to Legal Mouse's server or stored anywhere else.
 */
export default function PushSetup() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof pushSetupStatusAction>> | null>(null);
  const [keys, setKeys] = useState<{ publicKey: string; privateKey: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    pushSetupStatusAction().then(setStatus);
  }, []);

  async function makeKeys() {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = await crypto.subtle.exportKey("raw", pair.publicKey);
    const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    setKeys({ publicKey: b64url(pub), privateKey: jwk.d || "" });
  }

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }

  const done = status?.publicKey && status?.privateKey;
  return (
    <div className="max-w-3xl bg-surface-container-lowest border border-outline-variant/10 rounded-3xl p-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center"><Bell className="w-5 h-5 text-primary" /></div>
        <div>
          <h2 className="font-headline text-2xl font-bold text-on-surface">Phone notifications</h2>
          <p className="text-sm text-on-surface-variant">
            {done ? "Set up and working." : "Two keys need to be added in Vercel before phones can get notifications."}
          </p>
        </div>
      </div>

      {status && (
        <ul className="space-y-2">
          <Item ok={status.publicKey}>NEXT_PUBLIC_VAPID_PUBLIC_KEY added in Vercel</Item>
          <Item ok={status.privateKey}>VAPID_PRIVATE_KEY added in Vercel</Item>
          <Item ok={status.phones !== null}>
            Database step run (20261223_phone_notifications.sql)
            {status.phones !== null && <span className="text-on-surface-variant">: {status.phones} phone{status.phones === 1 ? "" : "s"} signed up</span>}
          </Item>
        </ul>
      )}

      {!done && (
        <div className="space-y-4">
          {!keys ? (
            <button onClick={makeKeys} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-white font-bold text-sm">
              <KeyRound className="w-4 h-4" /> Make the two keys
            </button>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-on-surface-variant">
                These were made in your browser just now. Copy each one into Vercel, then make the keys again only if you lose them.
                Don&apos;t share the private key with anyone.
              </p>
              {[
                { name: "NEXT_PUBLIC_VAPID_PUBLIC_KEY", value: keys.publicKey },
                { name: "VAPID_PRIVATE_KEY", value: keys.privateKey },
              ].map((k) => (
                <div key={k.name} className="bg-surface-container border border-outline-variant/20 rounded-xl p-4">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <code className="text-xs font-bold text-on-surface">{k.name}</code>
                    <div className="flex gap-2">
                      <button onClick={() => copy(`${k.name}-n`, k.name)} className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                        <Copy className="w-3.5 h-3.5" /> {copied === `${k.name}-n` ? "Copied" : "Copy name"}
                      </button>
                      <button onClick={() => copy(k.name, k.value)} className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                        <Copy className="w-3.5 h-3.5" /> {copied === k.name ? "Copied" : "Copy value"}
                      </button>
                    </div>
                  </div>
                  <code className="block text-xs break-all text-on-surface-variant select-all">{k.value}</code>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
