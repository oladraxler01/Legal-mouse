"use client";
import { ProfileName } from "@/components/community/ProfileSheet";

import { useState, useEffect } from "react";
import { ArrowLeft, CheckCircle, CornerDownRight, Heart, MessageCircle, Reply, Send, Trash2, X } from "lucide-react";
import { useLikes, type LikeType } from "@/lib/communityLikes";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import { loadAuthors, timeAgo, type AuthorInfo } from "@/lib/community";
import { recordActivity } from "@/lib/activity";

interface Answer {
  id: string;
  body: string;
  upvotes: number;
  is_accepted: boolean;
  author: AuthorInfo;
  author_id: string | null;
  created_at: string;
}

interface ReplyItem {
  id: string;
  answer_id: string;
  body: string;
  likes: number;
  author: AuthorInfo;
  author_id: string | null;
  created_at: string;
}

interface QuestionDetail {
  id: string;
  title: string;
  body: string;
  author: AuthorInfo;
  course: string;
  tags: string[];
  answer_count: number;
  upvotes: number;
  author_id: string | null;
  created_at: string;
}

/** Heart button with a count. */
function LikeButton({ on, count, onClick, size = 16, label }: { on: boolean; count: number; onClick: () => void; size?: number; label?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? "Unlike" : "Like"}
      className={`inline-flex items-center gap-1.5 font-bold transition-colors cursor-pointer active:scale-95 ${on ? "text-[#e0245e]" : "text-on-surface-variant hover:text-[#e0245e]"}`}
    >
      <Heart style={{ width: size, height: size }} className={on ? "fill-[#e0245e]" : ""} />
      {count}
      {label && ` ${count === 1 ? "Like" : "Likes"}`}
    </button>
  );
}

function Avatar({ initial, small }: { initial: string; small?: boolean }) {
  return (
    <span className={`${small ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} shrink-0 rounded-full bg-primary/10 text-primary font-extrabold flex items-center justify-center`}>
      {initial}
    </span>
  );
}

const SHOW_REPLIES = 2;

export default function QuestionDetailPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [newAnswer, setNewAnswer] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [replies, setReplies] = useState<ReplyItem[]>([]);
  const [replyTo, setReplyTo] = useState<{ answerId: string; userId: string | null; name: string } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);
  const [openThreads, setOpenThreads] = useState<Set<string>>(new Set());
  const router = useRouter();
  const likes = useLikes(
    ["question", "answer", "reply"] as LikeType[],
    [String(id), ...answers.map((a) => a.id), ...replies.map((r) => r.id)]
  );

  async function loadThread() {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setMe(data.user?.id || null));
    const { data: q, error } = await supabase
      .from("questions")
      .select("id, title, body, tags, answer_count, upvotes, created_at, author_id")
      .eq("id", String(id))
      .maybeSingle();
    if (error || !q) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const { data: rows } = await supabase
      .from("answers")
      .select("id, body, upvotes, is_accepted, created_at, author_id")
      .eq("question_id", q.id)
      .order("is_accepted", { ascending: false })
      .order("upvotes", { ascending: false });
    const answerRows = (rows || []) as { id: string; body: string; upvotes: number | null; is_accepted: boolean | null; created_at: string; author_id: string | null }[];
    // Replies need the 20261230 database update; until then there are none.
    const { data: replyData } = await supabase
      .from("answer_replies")
      .select("id, answer_id, body, likes, created_at, author_id")
      .eq("question_id", q.id)
      .order("created_at", { ascending: true });
    const replyRows = (replyData || []) as { id: string; answer_id: string; body: string; likes: number | null; created_at: string; author_id: string | null }[];
    const authorOf = await loadAuthors(supabase, [q.author_id, ...answerRows.map((a) => a.author_id), ...replyRows.map((r) => r.author_id)]);
    setReplies(replyRows.map((r) => ({ ...r, likes: r.likes ?? 0, author: authorOf(r.author_id) })));
    const tags: string[] = q.tags || [];
    recordActivity({ kind: "question", title: q.title, subtitle: `Community · ${tags[0] || "General"}`, href: `/community/${q.id}`, itemKey: `question:${q.id}` });
    setQuestion({
      id: q.id,
      title: q.title,
      body: q.body || "",
      author: authorOf(q.author_id),
      course: tags[0] || "General",
      tags: tags.slice(1),
      answer_count: q.answer_count ?? 0,
      upvotes: q.upvotes ?? 0,
      author_id: q.author_id,
      created_at: q.created_at,
    });
    setAnswers(
      answerRows.map((a) => ({
        id: a.id,
        body: a.body,
        upvotes: a.upvotes ?? 0,
        is_accepted: !!a.is_accepted,
        author: authorOf(a.author_id),
        author_id: a.author_id,
        created_at: a.created_at,
      }))
    );
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadThread();
    // Live: reload when anyone answers, edits or removes an answer on this question.
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`answers:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "answers", filter: `question_id=eq.${id}` }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => loadThread(), 300);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "answer_replies", filter: `question_id=eq.${id}` }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => loadThread(), 300);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function acceptAnswer(answerId: string) {
    const { error } = await createClient().rpc("accept_answer", { p_answer_id: answerId });
    if (error) return alert(`Couldn't mark the best answer: ${error.message}`);
    await loadThread();
  }

  async function postAnswer() {
    if (!question || newAnswer.trim().length < 10) {
      setPostError("Please write at least a sentence or two.");
      return;
    }
    setPosting(true);
    setPostError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setPosting(false);
      setPostError("Please log in to answer.");
      return;
    }
    const { error } = await supabase
      .from("answers")
      .insert({ question_id: question.id, body: newAnswer.trim(), author_id: user.id, upvotes: 0, is_accepted: false });
    if (error) {
      console.error("Failed to post answer:", error);
      setPosting(false);
      setPostError(`Your answer couldn't be posted: ${error.message}`);
      return;
    }
    // The answer count is updated by the database (see 20261204_community_fix.sql).
    setNewAnswer("");
    setPosting(false);
    await loadThread();
  }

  async function deleteQuestion() {
    if (!question || !confirm("Delete your question and all its answers?")) return;
    const { error } = await createClient().from("questions").delete().eq("id", question.id);
    if (error) return alert(`Couldn't delete: ${error.message}`);
    router.push("/community");
  }

  async function deleteAnswer(answerId: string) {
    if (!confirm("Delete your answer?")) return;
    const { error } = await createClient().from("answers").delete().eq("id", answerId);
    if (error) return alert(`Couldn't delete: ${error.message}`);
    await loadThread();
  }

  async function postReply() {
    if (!question || !replyTo || !replyText.trim()) return;
    setReplying(true);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setReplying(false);
      return alert("Please log in to reply.");
    }
    const { error } = await supabase.from("answer_replies").insert({
      answer_id: replyTo.answerId,
      question_id: question.id,
      body: replyText.trim().slice(0, 2000),
      author_id: data.user.id,
      reply_to: replyTo.userId,
    });
    setReplying(false);
    if (error) return alert(`Your reply couldn't be posted: ${error.message}`);
    setOpenThreads((s) => new Set(s).add(replyTo.answerId));
    setReplyText("");
    setReplyTo(null);
    await loadThread();
  }

  async function deleteReply(replyId: string) {
    if (!confirm("Delete your reply?")) return;
    const { error } = await createClient().from("answer_replies").delete().eq("id", replyId);
    if (error) return alert(`Couldn't delete: ${error.message}`);
    await loadThread();
  }

  const startReply = (answerId: string, userId: string | null, name: string) => {
    setReplyTo({ answerId, userId, name });
    setReplyText("");
  };

  if (notFound) {
    return (
      <div className="min-h-screen bg-surface p-12 flex flex-col items-center justify-center gap-4 text-on-surface-variant">
        <p className="font-serif italic text-lg">This question could not be found.</p>
        <Link href="/community" className="text-primary font-bold">Back to Community</Link>
      </div>
    );
  }

  if (loading || !question) {
    return (
      <div className="min-h-screen bg-surface p-12 flex items-center justify-center text-on-surface-variant font-serif italic">
        Loading discussion thread...
      </div>
    );
  }

  const replyBox = (answerId: string) =>
    replyTo?.answerId === answerId && (
      <div className="mt-3">
        <div className="flex items-center justify-between text-xs font-bold text-primary mb-1.5">
          Replying to {replyTo.name}
          <button onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="p-1 text-on-surface-variant cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-end gap-2">
          <textarea
            autoFocus
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="Write a reply..."
            className="flex-1 resize-none rounded-xl border-[1.5px] border-primary bg-surface-container-lowest px-3 py-2.5 text-sm text-on-surface outline-none"
          />
          <button
            onClick={postReply}
            disabled={replying || !replyText.trim()}
            aria-label="Send reply"
            className="w-11 h-11 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-surface text-on-surface px-4 py-5 md:p-12 pb-32 max-w-3xl">
      <Link href="/community" className="inline-flex items-center gap-2 text-on-surface font-bold text-sm mb-4 hover:text-primary transition-colors">
        <ArrowLeft className="h-5 w-5" />
        Community
      </Link>

      {/* Question */}
      <article className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-4 md:p-6 shadow-sm">
        <h1 className="font-headline text-xl md:text-3xl font-extrabold leading-tight text-on-surface">{question.title}</h1>
        <div className="flex items-center gap-2 mt-3 text-sm">
          <Avatar initial={question.author.avatar_initial} small />
          <ProfileName userId={question.author_id} className="font-semibold text-on-surface">{question.author.name}</ProfileName>
          <span className="text-xs text-on-surface-variant/70">· {timeAgo(question.created_at)}</span>
          {me && question.author_id === me && (
            <button onClick={deleteQuestion} className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-red-600 cursor-pointer">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
        {question.body && <p className="mt-3 text-[15px] leading-relaxed text-on-surface/85 whitespace-pre-line">{question.body}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 pt-3 border-t border-outline-variant/15 text-[13px]">
          <span className="bg-primary/10 text-primary px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold uppercase tracking-wider">{question.course}</span>
          {question.tags.map((tag) => (
            <span key={tag} className="bg-surface-container-high text-on-surface-variant px-2.5 py-1 rounded-lg text-[10.5px] font-bold">{tag}</span>
          ))}
          <LikeButton on={likes.isLiked("question", question.id)} count={likes.count("question", question.id, question.upvotes)} onClick={() => likes.toggle("question", question.id)} size={15} />
          <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface-variant">
            <MessageCircle className="w-[15px] h-[15px]" />
            {answers.length} {answers.length === 1 ? "answer" : "answers"}
          </span>
        </div>
      </article>

      {/* Answers */}
      <h2 className="font-headline text-lg font-extrabold mt-7 mb-3 text-on-surface">
        {answers.length} {answers.length === 1 ? "Answer" : "Answers"}
      </h2>
      {answers.length === 0 && <p className="text-on-surface-variant/70 text-sm mb-4">No answers yet. Share what you know.</p>}

      <div className="space-y-3">
        {answers.map((answer) => {
          const thread = replies.filter((r) => r.answer_id === answer.id);
          const open = openThreads.has(answer.id);
          const shown = open ? thread : thread.slice(0, SHOW_REPLIES);
          const hidden = thread.length - shown.length;
          return (
            <div
              key={answer.id}
              className={`bg-surface-container-lowest rounded-2xl p-4 md:p-5 shadow-sm ${answer.is_accepted ? "border-[1.5px] border-green-600" : "border border-outline-variant/15"}`}
            >
              {answer.is_accepted && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-green-700 bg-green-600/10 px-2 py-0.5 rounded-lg mb-2">
                  <CheckCircle className="h-3.5 w-3.5" /> Best answer
                </span>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Avatar initial={answer.author.avatar_initial} small />
                <ProfileName userId={answer.author_id} className="font-semibold text-on-surface">{answer.author.name}</ProfileName>
                <span className="text-xs text-on-surface-variant/70">· {timeAgo(answer.created_at)}</span>
                {me && answer.author_id === me && (
                  <button onClick={() => deleteAnswer(answer.id)} className="ml-auto p-1.5 text-on-surface-variant/60 hover:text-red-600 cursor-pointer" aria-label="Delete your answer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="mt-2.5 mb-3 text-[15px] leading-relaxed text-on-surface/90 whitespace-pre-line">{answer.body}</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
                <LikeButton on={likes.isLiked("answer", answer.id)} count={likes.count("answer", answer.id, answer.upvotes)} onClick={() => likes.toggle("answer", answer.id)} label />
                <button onClick={() => startReply(answer.id, answer.author_id, answer.author.name)} className="inline-flex items-center gap-1.5 font-bold text-on-surface-variant hover:text-primary cursor-pointer">
                  <Reply className="w-4 h-4" /> Reply
                </button>
                {me && question.author_id === me && !answer.is_accepted && (
                  <button onClick={() => acceptAnswer(answer.id)} className="inline-flex items-center gap-1.5 font-bold text-green-700 cursor-pointer">
                    <CheckCircle className="h-4 w-4" /> Mark best
                  </button>
                )}
              </div>

              {(thread.length > 0 || replyTo?.answerId === answer.id) && (
                <div className="mt-3 ml-1.5 pl-3 border-l-2 border-outline-variant/30">
                  {shown.map((r) => (
                    <div key={r.id} className="py-2">
                      <div className="flex items-center gap-2 text-[13px]">
                        <Avatar initial={r.author.avatar_initial} small />
                        <ProfileName userId={r.author_id} className="font-semibold text-on-surface">{r.author.name}</ProfileName>
                        <span className="text-xs text-on-surface-variant/70">· {timeAgo(r.created_at)}</span>
                        {me && r.author_id === me && (
                          <button onClick={() => deleteReply(r.id)} className="ml-auto p-1 text-on-surface-variant/60 hover:text-red-600 cursor-pointer" aria-label="Delete your reply">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 mb-2 text-sm leading-relaxed text-on-surface/90 whitespace-pre-line">{r.body}</p>
                      <div className="flex items-center gap-5 text-[12.5px]">
                        <LikeButton on={likes.isLiked("reply", r.id)} count={likes.count("reply", r.id, r.likes)} onClick={() => likes.toggle("reply", r.id)} size={14} />
                        <button onClick={() => startReply(answer.id, r.author_id, r.author.name)} className="inline-flex items-center gap-1.5 font-bold text-on-surface-variant hover:text-primary cursor-pointer">
                          <Reply className="w-3.5 h-3.5" /> Reply
                        </button>
                      </div>
                    </div>
                  ))}
                  {hidden > 0 && (
                    <button onClick={() => setOpenThreads((s) => new Set(s).add(answer.id))} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-primary py-1 cursor-pointer">
                      <CornerDownRight className="w-4 h-4" /> View {hidden} more {hidden === 1 ? "reply" : "replies"}
                    </button>
                  )}
                  {replyBox(answer.id)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Post an answer */}
      <section className="mt-8">
        <h3 className="font-headline text-lg font-extrabold mb-3 text-on-surface">Your answer</h3>
        <div className="bg-surface-container-lowest border border-outline-variant/15 rounded-2xl p-4 focus-within:border-primary/50 transition-all shadow-sm">
          <textarea
            value={newAnswer}
            onChange={(e) => setNewAnswer(e.target.value)}
            placeholder="Share what you know..."
            className="w-full h-28 bg-transparent resize-none outline-none text-on-surface text-[15px] placeholder:text-on-surface-variant/40"
          />
          <div className="flex items-center justify-between gap-4 mt-3 pt-3 border-t border-outline-variant/15">
            <p className="text-sm text-red-600 font-medium">{postError}</p>
            <button onClick={postAnswer} disabled={posting} className="disabled:opacity-50 bg-primary text-on-primary px-6 h-11 rounded-xl font-bold cursor-pointer">
              {posting ? "Posting..." : "Post answer"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
