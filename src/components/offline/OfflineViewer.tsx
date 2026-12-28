"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { fileKindOf, getOfflineBlob, type OfflineFile } from "@/lib/offlineFiles";

/** Opens a saved file straight from this device: works with no internet and doesn't use the daily reads. */
export default function OfflineViewer({ file, onClose }: { file: OfflineFile; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let alive = true;
    const el = box.current;
    (async () => {
      const blob = await getOfflineBlob(file.key);
      if (!blob || !el) throw new Error("missing");
      const kind = fileKindOf(file.url, file.type);
      if (kind === "docx") {
        const mammoth = await import("mammoth");
        const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
        if (!alive) return;
        const tpl = document.createElement("template");
        tpl.innerHTML = value;
        tpl.content.querySelectorAll("script,iframe,object,embed").forEach((n) => n.remove());
        tpl.content.querySelectorAll("a").forEach((a) => {
          if (!/^https?:/i.test(a.getAttribute("href") || "")) a.removeAttribute("href");
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        });
        el.replaceChildren(tpl.content);
      } else if (kind === "pdf") {
        const { definePDFJSModule, getDocumentProxy } = await import("unpdf");
        await definePDFJSModule(() => import("unpdf/pdfjs"));
        const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
        el.replaceChildren();
        const width = Math.min(el.clientWidth || 800, 900);
        for (let i = 1; i <= pdf.numPages && alive; i++) {
          const page = await pdf.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const scale = width / base.width;
          const vp = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
          const canvas = document.createElement("canvas");
          canvas.width = vp.width;
          canvas.height = vp.height;
          canvas.style.width = "100%";
          canvas.className = "block mx-auto mb-3 shadow-sm bg-white";
          el.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp, canvas } as Parameters<typeof page.render>[0]).promise;
          if (i === 1 && alive) setState("ready");
        }
      } else {
        throw new Error("type");
      }
      if (alive) setState("ready");
    })().catch((e) => {
      console.error("Offline file could not open", e);
      if (alive) setState("error");
    });
    return () => {
      alive = false;
    };
  }, [file]);

  return (
    <div className="fixed inset-0 z-[10002] bg-surface flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] border-b border-outline-variant/15 bg-surface-container-low">
        <button onClick={onClose} aria-label="Back" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center cursor-pointer">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <p className="font-bold text-sm text-on-surface truncate">{file.title}</p>
          {file.detail && <p className="text-xs text-on-surface-variant truncate">{file.detail}</p>}
        </div>
      </div>
      <div className="flex-1 overflow-auto overscroll-contain bg-surface-container p-3 md:p-8">
        {state === "loading" && (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-on-surface-variant">
            <Loader2 className="w-5 h-5 animate-spin" /> Opening…
          </div>
        )}
        {state === "error" && <p className="text-center py-20 text-sm text-on-surface-variant">This file couldn&apos;t be opened. Remove it and save it again.</p>}
        <div
          ref={box}
          onContextMenu={(e) => e.preventDefault()}
          className={`max-w-3xl mx-auto ${fileKindOf(file.url, file.type) === "docx" ? "bg-white text-[#1b1b1b] rounded-2xl p-6 md:p-10 shadow-sm leading-relaxed [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:font-bold [&_h3]:mt-4 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:w-full [&_td]:border [&_td]:p-1.5 [&_a]:text-primary [&_a]:underline select-text" : ""}`}
        />
      </div>
    </div>
  );
}
