"use client";

import { useState } from "react";
import { CheckCircle2, Link as LinkIcon, Play, X } from "lucide-react";

export const VIDEO_COURSES = [
  "Tort Law",
  "Contract Law",
  "Criminal Law",
  "Constitutional Law",
  "Land Law",
  "Equity & Trusts",
  "Law of Evidence",
  "Commercial Law",
  "Family Law",
  "Jurisprudence",
  "Legal Methods",
  "Civil Procedure",
  "Criminal Procedure",
  "General",
];

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  return m ? m[1] : null;
}

const field =
  "w-full bg-surface-container border border-outline-variant/20 rounded-xl py-3 px-4 text-sm font-label text-on-surface outline-none focus:border-primary/50";
const label = "block font-label text-xs uppercase tracking-wider font-bold text-on-surface-variant mb-2";

/** Video Vault fields: link with live thumbnail, course, length, description, cases covered. */
export default function VideoFields({
  useLink,
  onUseFile,
  onUseLink,
}: {
  useLink: boolean;
  onUseFile: () => void;
  onUseLink: () => void;
}) {
  const [url, setUrl] = useState("");
  const [cases, setCases] = useState<string[]>([]);
  const [caseInput, setCaseInput] = useState("");
  const [thumb, setThumb] = useState("");

  const yt = youtubeId(url);
  const isFileUrl = /^https?:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(url.trim());
  const previewSrc = thumb.trim() || (yt ? `https://img.youtube.com/vi/${yt}/hqdefault.jpg` : "");

  function addCase() {
    const c = caseInput.trim().replace(/,$/, "");
    if (c && !cases.some((x) => x.toLowerCase() === c.toLowerCase())) setCases((prev) => [...prev, c]);
    setCaseInput("");
  }

  return (
    <div className="p-6 bg-surface-container-low border border-outline-variant/15 rounded-2xl space-y-5 animate-in fade-in duration-300">
      {useLink ? (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={label.replace(" mb-2", "")}>YouTube or video link</label>
            <button type="button" onClick={onUseFile} className="text-xs font-bold text-primary hover:underline">
              Upload a video file instead
            </button>
          </div>
          <div className="relative">
            <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant/50" />
            <input
              name="external_url"
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className={`${field} pl-11`}
            />
          </div>
          {url.trim() && (
            <div className="mt-3 flex items-center gap-4 bg-surface-container border border-outline-variant/20 rounded-xl p-3">
              <div className="relative w-36 aspect-video rounded-lg overflow-hidden bg-surface-container-high shrink-0">
                {previewSrc && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewSrc} alt="" className="absolute inset-0 w-full h-full object-cover" />
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="w-8 h-8 rounded-full bg-black/55 flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-white fill-white" />
                  </span>
                </span>
              </div>
              {yt || isFileUrl ? (
                <div>
                  <p className="text-xs font-semibold text-green-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {yt ? "YouTube link found. Thumbnail added." : "Video file link found."}
                  </p>
                  <p className="text-xs text-on-surface-variant/70 mt-1">Students will see this picture on the card.</p>
                </div>
              ) : (
                <p className="text-xs font-semibold text-amber-600">
                  This doesn&apos;t look like a YouTube link or a .mp4 file. Check the link before publishing.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-on-surface-variant/80">
          Uploading a video file below.{" "}
          <button type="button" onClick={onUseLink} className="font-bold text-primary hover:underline">
            Use a YouTube link instead
          </button>
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className={label}>Course</label>
          <select name="tag" defaultValue="" required className={field}>
            <option value="" disabled>Choose a course…</option>
            {VIDEO_COURSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Length (optional)</label>
          <input name="duration" placeholder="e.g. 4:30" className={field} />
        </div>
      </div>

      <div>
        <label className={label}>Description</label>
        <textarea
          name="description"
          rows={3}
          placeholder="What does this video explain? One or two sentences."
          className={`${field} resize-y`}
        />
      </div>

      <div>
        <label className={label}>Cases this video covers</label>
        <input type="hidden" name="cases" value={cases.join("\n")} />
        <div className={`${field} flex flex-wrap gap-2 items-center py-2.5`}>
          {cases.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 bg-primary/10 text-primary border border-primary/20 rounded-lg px-2.5 py-1 text-xs font-semibold">
              {c}
              <button type="button" aria-label={`Remove ${c}`} onClick={() => setCases((prev) => prev.filter((x) => x !== c))}>
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <input
            value={caseInput}
            onChange={(e) => setCaseInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addCase();
              } else if (e.key === "Backspace" && !caseInput && cases.length) {
                setCases((prev) => prev.slice(0, -1));
              }
            }}
            onBlur={addCase}
            placeholder={cases.length ? "Add another..." : "e.g. Donoghue v Stevenson (1932), then press Enter"}
            className="flex-1 min-w-[180px] bg-transparent outline-none text-sm py-1"
          />
        </div>
        <p className="mt-2 text-xs text-on-surface-variant/70">Students can tap a case to look it up in Authorities.</p>
      </div>

      <div>
        <label className={label}>Thumbnail picture link (optional)</label>
        <input
          name="thumbnail_url"
          value={thumb}
          onChange={(e) => setThumb(e.target.value)}
          placeholder="Leave empty for YouTube: the thumbnail is added for you"
          className={field}
        />
      </div>
    </div>
  );
}
