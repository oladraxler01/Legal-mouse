"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowDownToLine, Search, Scale, ExternalLink, PlaySquare, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase";
import { saveLibraryFileOffline, useLibraryFileUrl } from "@/lib/libraryFiles";
import { COURSES } from "@/lib/courses";
import { useMyCourses } from "@/lib/coursesClient";

interface CaseAuthority {
  id: string;
  title: string;
  sub_type: string;
  file_url: string;
  youtube_id?: string;
  created_at?: string;
}

export default function CasesAuthorityPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [cases, setCases] = useState<CaseAuthority[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [selectedCase, setSelectedCase] = useState<CaseAuthority | null>(null);
  // Case files are private: a short-lived link while the viewer is open.
  const caseFile = useLibraryFileUrl(selectedCase?.file_url, !!selectedCase, () => setSelectedCase(null));
  const [selectedVideo, setSelectedVideo] = useState<CaseAuthority | null>(null);

  // Opened from a link such as /authorities/cases?q=Donoghue (e.g. "Cases covered" in Video Vault).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setSearchQuery(q);
  }, []);

  useEffect(() => {
    async function fetchCases() {
      setLoading(true);
      const supabase = createClient();
      
      const { data, error } = await supabase
        .from('authorities')
        .select('*')
        .eq('type', 'Case');

      if (!error && data) {
        setCases(data);
      }
      setLoading(false);
    }
    
    fetchCases();
  }, []);

  // Courses that have cases; the student's own courses come first.
  const myCourses = useMyCourses();
  const mineNames = new Set(COURSES.filter((c) => myCourses?.mine?.includes(c.slug)).map((c) => c.name));
  const byCourse = (x: string, y: string) =>
    Number(mineNames.has(y)) - Number(mineNames.has(x)) || Number(x === "Uncategorized") - Number(y === "Uncategorized") || x.localeCompare(y);
  const availableCategories = Array.from(
    new Set(cases.map(c => c.sub_type).filter(Boolean))
  ).sort(byCourse);
  const categories = ["All", ...availableCategories];

  const filteredCases = cases.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "All" || c.sub_type === activeCategory;
    return matchesSearch && matchesCategory;
  });

  // Group filtered cases by sub_type
  const groupedCases = filteredCases.reduce((acc, c) => {
    const category = c.sub_type || 'Uncategorized';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(c);
    return acc;
  }, {} as Record<string, CaseAuthority[]>);

  // Sort groups alphabetically
  const sortedGroups = Object.keys(groupedCases).sort(byCourse);
  Object.values(groupedCases).forEach((list) => list.sort((x, y) => x.title.localeCompare(y.title)));

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-40 transition-colors duration-300">
      {/* Header */}
      <header className="mb-10 animate-in fade-in duration-500">
        <Link
          href="/authorities"
          className="inline-flex items-center gap-2 text-primary hover:text-primary-container font-label font-bold mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Authorities
        </Link>
        <h1 className="font-serif text-4xl md:text-5xl font-extrabold tracking-tight mb-4 text-on-surface">
          Case Law Library
        </h1>
        <p className="font-body text-on-surface-variant text-lg">
          Explore foundational precedents and pivotal court rulings.
        </p>
      </header>

      {/* Top Bar Filters & Search */}
      <div className="flex flex-col lg:flex-row gap-6 mb-10 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-100">
        {/* Search */}
        <div className="relative w-full lg:w-1/3">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-on-surface-variant/70" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search cases (e.g., 'Donoghue v Stevenson')"
            className="w-full bg-surface-container border border-outline-variant/10 rounded-xl py-3 pl-12 pr-4 text-base font-label focus:border-primary/50 transition-all outline-none text-on-surface shadow-sm placeholder:text-on-surface-variant/50"
          />
        </div>

        {/* Categories (Scrollable row) */}
        <div className="flex-1 overflow-x-auto pb-2 -mb-2">
          <div className="flex items-center gap-3 w-max">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-5 py-3 rounded-xl font-label text-sm font-bold transition-all whitespace-nowrap border ${
                  activeCategory === cat
                    ? "bg-primary/20 text-primary border-primary/30"
                    : "bg-surface-container text-on-surface-variant border-outline-variant/10 hover:bg-surface-container-high hover:text-on-surface"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main List Area with Groupings */}
      <div className="animate-in fade-in slide-in-from-bottom-8 duration-500 delay-200">
        {loading ? (
          <div className="text-center py-20 text-on-surface-variant animate-pulse font-serif text-xl">
            Loading case authorities...
          </div>
        ) : filteredCases.length > 0 ? (
          <div className="space-y-12">
            {sortedGroups.map((group) => (
              <div key={group} className="space-y-4">
                <h2 className="font-serif text-2xl font-bold text-on-surface border-b border-outline-variant/10 pb-2">
                  {group}
                  <span className="ml-2 text-base font-label font-semibold text-on-surface-variant">{groupedCases[group].length}</span>
                </h2>
                <div className="bg-surface-container border border-outline-variant/10 rounded-2xl overflow-hidden shadow-sm">
                  <div className="divide-y divide-outline-variant/10">
                    {groupedCases[group].map((c) => (
                      <div
                        key={c.id}
                        className="w-full flex flex-col md:flex-row md:items-center justify-between p-5 hover:bg-surface-container-high transition-colors group gap-4 md:gap-0"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary transition-all flex-shrink-0">
                            <Scale className="h-5 w-5" />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-serif text-xl font-bold text-on-surface">
                              {c.title}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {c.youtube_id && (
                            <button
                              onClick={() => setSelectedVideo(c)}
                              className="flex items-center gap-2 bg-[#3D1F5C] text-[#DCB8FF] text-xs font-bold uppercase px-4 py-2 rounded-lg border border-primary/20 hover:bg-primary/20 hover:text-white transition-all duration-300 shadow-sm"
                            >
                              <PlaySquare className="h-3.5 w-3.5" />
                              Watch Animation
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedCase(c)}
                            className="flex items-center gap-2 text-primary font-label font-bold text-sm bg-primary/10 hover:bg-primary/20 px-4 py-2 rounded-lg transition-colors"
                          >
                            <ExternalLink className="h-4 w-4" />
                            View
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="bg-surface-container border border-outline-variant/10 rounded-2xl p-16 text-center flex flex-col items-center justify-center border-dashed">
            <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant mb-6">
              <Scale className="h-8 w-8 opacity-50" />
            </div>
            <h3 className="font-serif text-2xl font-bold mb-3 text-on-surface">No Cases Found</h3>
            <p className="font-body text-on-surface-variant max-w-sm mx-auto">
              {searchQuery 
                ? `We couldn't find any results matching "${searchQuery}".`
                : "More case materials coming soon for this category."}
            </p>
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")}
                className="mt-6 text-primary hover:text-primary-container font-label font-bold text-sm transition-colors"
              >
                Clear Search
              </button>
            )}
          </div>
        )}
      </div>

      {/* Case Document Viewer Modal */}
      <AnimatePresence>
        {selectedCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCase(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-5xl h-[85vh] bg-surface-container border border-outline-variant/20 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-outline-variant/10 flex justify-between items-center bg-surface">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Scale className="h-5 w-5" />
                  </div>
                  <h2 className="font-serif text-xl md:text-2xl font-bold text-on-surface truncate pr-4">
                    {selectedCase.title}
                  </h2>
                </div>
                <button
                  onClick={() => setSelectedCase(null)}
                  className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 bg-white relative">
                {/* Use Google Docs viewer for cross-format compatibility (PDF, DOCX, etc.) */}
                {caseFile.url ? (
                  <iframe
                    src={`https://docs.google.com/gview?url=${encodeURIComponent(caseFile.url)}&embedded=true`}
                    className="w-full h-full border-none"
                    title={selectedCase.title}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-on-surface-variant">Opening…</div>
                )}
              </div>
              <div className="p-4 bg-surface-container-high flex justify-between items-center text-xs font-label">
                <span className="text-on-surface-variant">Source: Legal Mouse Authorities Hub</span>
                <button
                  onClick={() => saveLibraryFileOffline(selectedCase.file_url, { title: selectedCase.title, kind: "case", detail: selectedCase.sub_type ? `${selectedCase.sub_type} · Case` : "Case" })}
                  className="text-primary hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" /> Save offline
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Video Player Modal */}
      <AnimatePresence>
        {selectedVideo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedVideo(null)}
              className="absolute inset-0 bg-black/90 backdrop-blur-xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-4xl aspect-video bg-black rounded-3xl overflow-hidden shadow-2xl border border-primary/20"
            >
              <button
                onClick={() => setSelectedVideo(null)}
                className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white hover:bg-primary transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
              
              <iframe 
                width="100%" 
                height="100%" 
                src={`https://www.youtube.com/embed/${selectedVideo.youtube_id}?rel=0&playsinline=1`} 
                frameBorder="0" 
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" 
                allowFullScreen
                className="w-full h-full"
              ></iframe>

              <div className="absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-black/80 to-transparent pointer-events-none">
                <h3 className="font-serif text-xl font-bold text-white mb-1">
                  {selectedVideo.title}
                </h3>
                <p className="text-white/60 text-sm font-label uppercase tracking-widest">
                  Visual Case Analysis
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
