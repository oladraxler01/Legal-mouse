"use client";
import { ProfileName } from "@/components/community/ProfileSheet";

import { useState, useEffect } from "react";
import { 
  Search, 
  MessageCircle, 
  Heart, 
  CheckCircle, 
  Plus,
  ChevronRight
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { loadAuthors, timeAgo } from "@/lib/community";
import NotificationBell from "@/components/notifications/NotificationBell";
import { useLikes } from "@/lib/communityLikes";

interface Topic {
  id: string;
  name: string;
}

interface Question {
  id: string;
  title: string;
  author_id: string | null;
  author: {
    name: string;
    is_top_contributor: boolean;
    avatar_initial: string;
  };
  tags: string[];
  topic: Topic;
  upvotes: number;
  answer_count: number;
  is_resolved: boolean;
  created_at: string;
}

interface QuestionRow {
  id: string; title: string; upvotes: number | null; answer_count: number | null;
  is_resolved: boolean | null; tags: string[] | null; created_at: string; author_id: string | null;
}

const filterCategories = ["All Courses", "Contract", "Tort", "Criminal", "Constitutional"];



export default function CommunityPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All Courses");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [pending, setPending] = useState<Question[]>([]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function toQuestions(rows: QuestionRow[]): Promise<Question[]> {
      const authorOf = await loadAuthors(supabase, rows.map((r) => r.author_id));
      return rows.map((q) => {
        const tags = q.tags || [];
        return {
          id: q.id,
          title: q.title,
          upvotes: q.upvotes ?? 0,
          answer_count: q.answer_count ?? 0,
          is_resolved: !!q.is_resolved,
          created_at: q.created_at,
          tags: tags.slice(1),
          topic: { id: tags[0] || "general", name: tags[0] || "General" },
          author_id: q.author_id,
          author: { ...authorOf(q.author_id), is_top_contributor: false },
        };
      });
    }

    async function fetchData() {
      const { data: dbQuestions, error } = await supabase
        .from("questions")
        .select("id, title, upvotes, answer_count, is_resolved, tags, created_at, author_id")
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        console.error("Failed to load questions:", error);
        setLoadError(true);
        setQuestions([]);
      } else {
        const list = await toQuestions((dbQuestions || []) as QuestionRow[]);
        if (!cancelled) setQuestions(list);
      }
      setLoading(false);
    }

    fetchData();

    // Live: new questions wait behind a "new questions" bar; answer counts and solved marks update in place.
    const channel = supabase
      .channel("community-questions")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "questions" }, async (payload) => {
        const [q] = await toQuestions([payload.new as QuestionRow]);
        setPending((prev) => (prev.some((p) => p.id === q.id) ? prev : [q, ...prev]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "questions" }, (payload) => {
        const row = payload.new as QuestionRow;
        const patch = (q: Question) =>
          q.id === row.id
            ? { ...q, title: row.title ?? q.title, upvotes: row.upvotes ?? q.upvotes, answer_count: row.answer_count ?? q.answer_count, is_resolved: !!row.is_resolved }
            : q;
        setQuestions((prev) => prev.map(patch));
        setPending((prev) => prev.map(patch));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "questions" }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        setQuestions((prev) => prev.filter((q) => q.id !== id));
        setPending((prev) => prev.filter((q) => q.id !== id));
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  function showPending() {
    setQuestions((prev) => [...pending, ...prev.filter((q) => !pending.some((p) => p.id === q.id))]);
    setPending([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = 
      activeFilter === "All Courses" || 
      q.topic.name.toLowerCase().includes(activeFilter.toLowerCase());
    return matchesSearch && matchesCategory;
  });
  const likes = useLikes("question", questions.map((q) => q.id));

  return (
    <div className="min-h-screen bg-surface text-on-surface p-6 md:p-12 pb-32 transition-colors duration-300">
      {/* Header Area */}
      <header className="flex justify-between items-start mb-10">
        <div>
          <h1 className="font-headline text-4xl font-bold tracking-tight mb-2 text-on-surface">Community Q&A</h1>
          <p className="font-body text-on-surface-variant text-lg opacity-70">Get help from fellow students</p>
        </div>
        <div className="flex items-center gap-3">
        <NotificationBell />
        <Link 
          href="/community/ask"
          aria-label="Ask a question"
          className="w-12 h-12 bg-primary rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-lg shadow-primary/30"
        >
          <Plus className="h-6 w-6 text-on-primary" />
        </Link>
        </div>
      </header>

      {/* Search Bar */}
      <div className="relative mb-8">
        <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-on-surface-variant/40" />
        </div>
        <input 
          type="text" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search questions..." 
          className="w-full bg-surface-container-low border border-outline-variant/10 rounded-2xl py-5 pl-14 pr-6 text-base font-label focus:border-primary/50 transition-all outline-none text-on-surface shadow-sm"
        />
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-3 mb-12 overflow-x-auto pb-4 no-scrollbar">
        {filterCategories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveFilter(category)}
            className={`px-6 py-2.5 rounded-xl font-label font-bold text-sm transition-all duration-300 border whitespace-nowrap ${
              activeFilter === category 
                ? "bg-primary border-primary text-white shadow-lg shadow-primary/20" 
                : "bg-surface-container-low border-outline-variant/10 text-on-surface-variant/60 hover:border-outline-variant/30 active:scale-95"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {pending.length > 0 && (
        <div className="sticky top-4 z-20 flex justify-center mb-4">
          <button
            onClick={showPending}
            className="bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-lg shadow-primary/30 hover:scale-105 transition-transform"
          >
            ↑ {pending.length} new question{pending.length > 1 ? "s" : ""} · tap to show
          </button>
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-3">
        {filteredQuestions.map((q) => {
          const liked = likes.isLiked("question", q.id);
          const n = likes.count("question", q.id, q.upvotes);
          return (
            <Link
              key={q.id}
              href={`/community/${q.id}`}
              className="block bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-4 md:p-6 hover:border-primary/30 transition-all group shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-headline text-[17px] md:text-xl font-extrabold leading-snug text-on-surface group-hover:text-primary transition-colors">{q.title}</h3>
                <ChevronRight className="h-5 w-5 shrink-0 mt-0.5 text-on-surface-variant/40" />
              </div>

              <div className="flex items-center gap-2 mt-2.5 text-sm">
                <span className="w-6 h-6 shrink-0 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold flex items-center justify-center">{q.author.avatar_initial}</span>
                <ProfileName userId={q.author_id} className="font-semibold text-on-surface">{q.author.name}</ProfileName>
                <span className="text-xs text-on-surface-variant/70 whitespace-nowrap">· {timeAgo(q.created_at)}</span>
                {q.is_resolved && (
                  <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-green-700 whitespace-nowrap">
                    <CheckCircle className="h-4 w-4" /> Answered
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 mt-3 pt-3 border-t border-outline-variant/15 text-[13px] font-semibold text-on-surface-variant">
                <span className="bg-primary/10 text-primary px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold uppercase tracking-wider truncate max-w-[45%]">{q.topic.name}</span>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    likes.toggle("question", q.id);
                  }}
                  aria-pressed={liked}
                  aria-label={liked ? "Unlike" : "Like"}
                  className={`inline-flex items-center gap-1.5 font-bold cursor-pointer active:scale-95 ${liked ? "text-[#e0245e]" : "hover:text-[#e0245e]"}`}
                >
                  <Heart className={`h-[15px] w-[15px] ${liked ? "fill-[#e0245e]" : ""}`} />
                  {n}
                </button>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <MessageCircle className="h-[15px] w-[15px]" />
                  {q.answer_count === 0 ? "No answers yet" : `${q.answer_count} ${q.answer_count === 1 ? "answer" : "answers"}`}
                </span>
              </div>
            </Link>
          );
        })}

        {loading && (
          <p className="text-center py-20 text-on-surface-variant/50 font-serif italic">Loading questions...</p>
        )}

        {!loading && filteredQuestions.length === 0 && (
          <div className="text-center py-20 bg-surface-container-lowest rounded-3xl border border-outline-variant/10">
            <p className="text-on-surface-variant/60 font-serif italic text-lg mb-6">
              {loadError
                ? "We couldn't load questions right now. Please try again shortly."
                : questions.length === 0
                ? "No questions yet. Be the first to ask the community."
                : "No questions found matching your search."}
            </p>
            {!loadError && (
              <Link href="/community/ask" className="inline-flex items-center gap-2 bg-primary text-on-primary px-6 py-3 rounded-xl font-bold shadow-lg shadow-primary/20">
                <Plus className="h-4 w-4" /> Ask a question
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
