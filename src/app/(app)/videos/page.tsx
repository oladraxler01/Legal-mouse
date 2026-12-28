"use client";

import { useState, useEffect } from "react";
import { Play, X, Clock, Bookmark, Plus, PlaySquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { recordActivity } from "@/lib/activity";
import { courseForVideoTag } from "@/lib/courses";
import { useMyCourses } from "@/lib/coursesClient";

interface VideoAnimation {
  id: string;
  title: string;
  description: string;
  duration: string;
  thumbnail_url: string;
  video_url: string;
  youtube_id?: string;
  topic_id: string;
  course_name: string;
  cases?: string[];
}

/* Built-in lectures shown until the team uploads videos through the admin portal. */
const STARTER_VIDEOS: VideoAnimation[] = [
  {
    id: "v1",
    title: "Tort Law / Negligence",
    description: "Foundational overview of the concepts of liability, duty of care, and general tortious conduct.",
    duration: "2:30",
    thumbnail_url: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&q=80&w=800",
    video_url: "",
    youtube_id: "TFdprG8tXzY",
    topic_id: "t4",
    course_name: "Tort Law"
  },
  {
    id: "v2",
    title: "The Neighbor Principle",
    description: "A cinematic breakdown of Donoghue v Stevenson (1932), the iconic snail in the ginger beer case that defined the modern law of negligence.",
    duration: "3:15",
    thumbnail_url: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800",
    video_url: "",
    youtube_id: "WgEYzgrNvy0",
    topic_id: "t4",
    course_name: "Tort Law"
  },
  {
    id: "v3",
    title: "Actus Reus & Mens Rea",
    description: "A deep dive into the dual foundational requirements of criminal liability — the guilty act and the guilty mind.",
    duration: "4:00",
    thumbnail_url: "https://images.unsplash.com/photo-1453728013993-6d66e9c9123a?auto=format&fit=crop&q=80&w=800",
    video_url: "",
    youtube_id: "26m_LpLzC40",
    topic_id: "t5",
    course_name: "Criminal Law"
  },
  {
    id: "v4",
    title: "Unilateral Contract Offers",
    description: "Examine Carlill v Carbolic Smoke Ball Co. to understand how a general statement can legally constitute an offer to the whole world.",
    duration: "2:45",
    thumbnail_url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&q=80&w=800",
    video_url: "",
    youtube_id: "YSiyuHoit9s",
    topic_id: "t1",
    course_name: "Contract Law"
  },
  {
    id: "v5",
    title: "Separation of Powers",
    description: "An illustrative breakdown of the structural checks and balances defining the modern state apparatus.",
    duration: "3:30",
    thumbnail_url: "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=800",
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-lawyer-preparing-documents-at-the-desk-41270-large.mp4",
    topic_id: "t6",
    course_name: "Constitutional Law"
  }
];

export default function VideoGallery() {
  const [videos, setVideos] = useState<VideoAnimation[]>([]);
  const myCourses = useMyCourses();
  // Only videos for the student's courses (videos not tied to a course show to everyone).
  const shownVideos = !myCourses?.enabled
    ? videos
    : videos.filter((v) => {
        const c = courseForVideoTag(v.course_name);
        return !c || myCourses.mine.includes(c);
      });
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<VideoAnimation | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Automatically clear toast after 3 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    async function fetchVideos() {
      setLoading(true);
      const supabase = createClient();

      // Admin uploads go to the `videos` table (see universalUploadAction).
      const cols = "id, title, duration, thumbnail_url, video_url, tag, created_at";
      const full = await supabase
        .from("videos")
        .select(`${cols}, description, cases`)
        .order("created_at", { ascending: false });
      // Description and cases columns not added yet (20261222 database step): load without them.
      const { data, error } = full.error
        ? await supabase.from("videos").select(cols).order("created_at", { ascending: false })
        : full;

      if (error) console.error("Failed to load videos:", error);
      const rows = (data || []) as {
        id: string; title: string | null; duration: string | null; thumbnail_url: string | null;
        video_url: string | null; tag: string | null; description?: string | null; cases?: string[] | null;
      }[];

      if (rows.length === 0) {
        setVideos(STARTER_VIDEOS);
      } else {
        setVideos(
          rows.map((v) => {
            const url = v.video_url || "";
            const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
            return {
              id: v.id,
              title: v.title || "Untitled video",
              description: v.description?.trim() || (v.tag ? `${v.tag} lecture` : "Lecture from the Legal Mouse team."),
              cases: v.cases || [],
              duration: v.duration || "N/A",
              thumbnail_url:
                v.thumbnail_url ||
                (yt ? `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg` : "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&q=80&w=800"),
              video_url: yt ? "" : url,
              youtube_id: yt ? yt[1] : undefined,
              topic_id: "",
              course_name: v.tag || "General",
            };
          })
        );
      }
      setLoading(false);
    }

    fetchVideos();
  }, []);

  // Record opened videos for "Continue learning".
  useEffect(() => {
    if (!selectedVideo) return;
    recordActivity({
      kind: "video",
      title: selectedVideo.title,
      subtitle: selectedVideo.course_name,
      href: selectedVideo.youtube_id
        ? `/videos?yt=${selectedVideo.youtube_id}&title=${encodeURIComponent(selectedVideo.title)}`
        : "/videos",
      itemKey: `video:${selectedVideo.youtube_id || selectedVideo.id}`,
    });
  }, [selectedVideo]);

  // Handle auto-playing specific topics via query params (contextual linking)
  useEffect(() => {
    if (typeof window !== "undefined" && videos.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const autoPlayTopicId = params.get("play");
      const ytId = params.get("yt");
      const title = params.get("title");
      
      if (ytId) {
        setSelectedVideo({
          id: "dynamic-video",
          title: title || "Case Animation",
          description: "Animated explainer for this case.",
          duration: "N/A",
          thumbnail_url: `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`,
          video_url: "",
          youtube_id: ytId,
          topic_id: "dynamic",
          course_name: "Legal Case Study"
        });
      } else if (autoPlayTopicId) {
        const videoToPlay = videos.find(v => v.topic_id === autoPlayTopicId);
        if (videoToPlay) {
          setSelectedVideo(videoToPlay);
        }
      }
    }
  }, [videos]);

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32 transition-colors duration-300">
      {/* Header */}
      <header className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 animate-in fade-in duration-700">
        <div className="flex items-center gap-4">
          <div className="bg-primary/20 p-3 rounded-2xl border border-primary/30 text-primary shadow-lg shadow-primary/10">
            <PlaySquare className="h-7 w-7" />
          </div>
          <div>
            <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface mb-1">
              Video Vault
            </h1>
            <p className="font-body text-on-surface-variant/70 text-sm">
              {myCourses?.enabled ? "Animated explainers for your courses." : "Animated explainers of key cases and topics."}
            </p>
          </div>
        </div>

        {myCourses?.enabled && (
          <Link href="/courses/add" className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary">
            <Plus className="h-4 w-4" />
            Add a course for more videos
          </Link>
        )}
      </header>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="animate-pulse flex flex-col gap-4">
              <div className="aspect-video bg-neutral-900 rounded-2xl" />
              <div className="h-5 bg-neutral-900 rounded w-2/3" />
              <div className="h-4 bg-neutral-900 rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : shownVideos.length === 0 ? (
        <div className="text-center py-20 text-on-surface-variant max-w-md mx-auto">
          <PlaySquare className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="font-serif italic text-lg">No videos for your courses yet.</p>
          <p className="text-sm mt-1">New animations are added regularly. Add a course to see its videos.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {shownVideos.map((video, idx) => (
            <motion.div
              key={video.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="flex flex-col cursor-pointer group"
              onClick={() => setSelectedVideo(video)}
            >
              {/* Thumbnail Container */}
              <div 
                className="relative aspect-video rounded-2xl overflow-hidden bg-neutral-900 shadow-xl border border-white/5 group-hover:border-primary/50 group-hover:shadow-primary/10 transition-all duration-300"
                style={{ 
                  backgroundImage: `url(${video.thumbnail_url})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                {/* Play Icon Overlay */}
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 flex items-center justify-center transition-all duration-300">
                  <div className="bg-black/60 p-4 rounded-full border border-white/20 group-hover:border-primary/50 group-hover:bg-primary/90 group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-primary/30 transition-all duration-300 text-white">
                    <Play className="h-6 w-6 fill-current" />
                  </div>
                </div>

                {/* Title overlay at the bottom left */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/60 to-transparent p-6 flex items-end">
                  <h3 className="font-headline text-lg font-extrabold text-white group-hover:text-primary transition-colors duration-300 leading-tight">
                    {video.title}
                  </h3>
                </div>
              </div>

              {/* Metadata Bar */}
              <div className="flex items-center justify-between mt-3 px-1 text-sm font-label">
                <div className="flex items-center gap-2 text-on-surface-variant/60">
                  <Clock className="h-4 w-4" />
                  <span>{video.duration} mins</span>
                </div>
                <span className="bg-[#3D1F5C] text-[#DCB8FF] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border border-primary/20">
                  {video.course_name}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Custom Video Player Modal */}
      <AnimatePresence>
        {selectedVideo && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 md:p-8 backdrop-blur-md"
            onClick={() => setSelectedVideo(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-full max-w-4xl bg-surface-container-low border border-outline-variant/10 rounded-3xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex justify-between items-center px-6 py-4 border-b border-outline-variant/10">
                <div className="flex items-center gap-2">
                  <span className="bg-[#3D1F5C] text-[#DCB8FF] text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                    {selectedVideo.course_name}
                  </span>
                </div>
                <button 
                  onClick={() => setSelectedVideo(null)}
                  className="p-2 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Video Player */}
              <div className="relative aspect-video bg-black flex items-center justify-center">
                {selectedVideo.youtube_id ? (
                  <iframe 
                    width="100%" 
                    height="100%" 
                    src={`https://www.youtube.com/embed/${selectedVideo.youtube_id}?rel=0&playsinline=1`} 
                    frameBorder="0" 
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen" 
                    allowFullScreen
                    className="w-full h-full"
                  ></iframe>
                ) : selectedVideo.video_url ? (
                  <video 
                    src={selectedVideo.video_url} 
                    controls 
                    autoPlay 
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-4 text-gray-400">
                    <PlaySquare className="h-12 w-12 opacity-50" />
                    <span>No video file available</span>
                  </div>
                )}
              </div>

              {/* Info & Related links */}
              <div className="p-6 md:p-8">
                <h2 className="font-headline text-2xl font-bold text-on-surface mb-3">
                  {selectedVideo.title}
                </h2>
                <p className="font-body text-on-surface-variant text-base mb-6 leading-relaxed">
                  {selectedVideo.description}
                </p>

                {!!selectedVideo.cases?.length && (
                  <div className="mb-6">
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-on-surface-variant/70 mb-3">Cases covered</h3>
                    <div className="space-y-2">
                      {selectedVideo.cases.map((c) => {
                        const name = c.replace(/\s*[\[(].*$/, "").trim() || c;
                        const year = c.match(/[\[(]\s*(\d{4})\s*[\])]/)?.[1];
                        return (
                          <Link
                            key={c}
                            href={`/authorities/cases?q=${encodeURIComponent(name)}`}
                            className="flex items-center justify-between gap-3 bg-surface-container border border-outline-variant/10 rounded-xl px-4 py-3 hover:border-primary/40 transition-colors"
                          >
                            <span className="text-sm font-semibold text-on-surface">
                              {name} {year && <span className="text-xs font-normal text-on-surface-variant/70">({year})</span>}
                            </span>
                            <span className="text-xs font-semibold text-primary shrink-0">Look up →</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-4">
                  {selectedVideo.topic_id.startsWith("t") && (
                  <Link 
                    href={`/notes/topic/${selectedVideo.topic_id}`}
                    className="flex items-center justify-center gap-3 bg-primary hover:bg-primary-container text-white font-bold py-3.5 px-6 rounded-xl transition-all duration-300 shadow-lg shadow-primary/20 hover:shadow-primary/40 text-center"
                  >
                    <Bookmark className="h-5 w-5" />
                    Read Related Notes
                  </Link>
                  )}

                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Coming soon"
                    className="flex items-center justify-center gap-3 bg-primary/5 text-primary/60 font-bold py-3.5 px-6 rounded-xl border border-primary/20 text-center cursor-not-allowed"
                  >
                    ✨ Custom AI Animation
                    <span className="text-[10px] uppercase tracking-wider font-bold bg-primary/15 text-primary px-2 py-0.5 rounded-full">Coming soon</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100] bg-surface-container-highest/90 border border-primary/30 text-on-surface px-6 py-4 rounded-2xl shadow-xl backdrop-blur-md flex items-center gap-3 font-label font-bold text-sm"
          >
            <Bookmark className="h-5 w-5 text-primary" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
