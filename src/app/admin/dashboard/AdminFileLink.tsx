"use client";

import { adminFileLinkAction } from "@/app/actions/admin";

/** Opens a private library file for the admin in a new tab. */
export default function AdminFileLink({ url, className, title, children }: { url: string; className?: string; title?: string; children: React.ReactNode }) {
  const open = async () => {
    const tab = window.open("", "_blank");
    const r = await adminFileLinkAction(url);
    if (!r.url) {
      tab?.close();
      alert(r.error || "Couldn't open the file.");
      return;
    }
    if (tab) tab.location.href = r.url;
    else window.location.href = r.url;
  };
  return (
    <button type="button" onClick={open} className={`${className ?? ""} cursor-pointer`} title={title}>
      {children}
    </button>
  );
}
