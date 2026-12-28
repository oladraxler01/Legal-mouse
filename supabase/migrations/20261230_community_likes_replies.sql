-- Community: likes on questions, answers and replies, and replies under answers.
-- Run once in the Supabase SQL Editor. Safe to re-run.

-- ─── 1. Replies under answers ───────────────────────────────
create table if not exists public.answer_replies (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.answers (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 2000),
  author_id uuid not null default auth.uid(),
  reply_to uuid,                      -- the person being replied to
  likes int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists answer_replies_answer_idx on public.answer_replies (answer_id, created_at);
create index if not exists answer_replies_question_idx on public.answer_replies (question_id);

alter table public.answer_replies enable row level security;
grant select on public.answer_replies to authenticated;
grant insert (answer_id, question_id, body, author_id, reply_to), delete on public.answer_replies to authenticated;
drop policy if exists "answer_replies_read" on public.answer_replies;
drop policy if exists "answer_replies_insert_own" on public.answer_replies;
drop policy if exists "answer_replies_delete_own" on public.answer_replies;
create policy "answer_replies_read" on public.answer_replies for select to authenticated using (true);
create policy "answer_replies_insert_own" on public.answer_replies for insert to authenticated
  with check (author_id = auth.uid()
              and exists (select 1 from public.answers a where a.id = answer_id and a.question_id = answer_replies.question_id));
create policy "answer_replies_delete_own" on public.answer_replies for delete to authenticated using (author_id = auth.uid());

-- ─── 2. Likes (one per person per post) ─────────────────────
create table if not exists public.community_likes (
  user_id uuid not null default auth.uid(),
  target_type text not null check (target_type in ('question', 'answer', 'reply')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);
create index if not exists community_likes_target_idx on public.community_likes (target_type, target_id);

alter table public.community_likes enable row level security;
grant select, insert, delete on public.community_likes to authenticated;
drop policy if exists "community_likes_read_own" on public.community_likes;
drop policy if exists "community_likes_insert_own" on public.community_likes;
drop policy if exists "community_likes_delete_own" on public.community_likes;
create policy "community_likes_read_own" on public.community_likes for select to authenticated using (user_id = auth.uid());
create policy "community_likes_insert_own" on public.community_likes for insert to authenticated with check (user_id = auth.uid());
create policy "community_likes_delete_own" on public.community_likes for delete to authenticated using (user_id = auth.uid());

-- The database keeps the like counts (questions.upvotes, answers.upvotes, answer_replies.likes).
create or replace function public.sync_like_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; d int;
begin
  if tg_op = 'INSERT' then r := new; d := 1; else r := old; d := -1; end if;
  if r.target_type = 'question' then
    update public.questions set upvotes = greatest(upvotes + d, 0) where id = r.target_id;
  elsif r.target_type = 'answer' then
    update public.answers set upvotes = greatest(upvotes + d, 0) where id = r.target_id;
  else
    update public.answer_replies set likes = greatest(likes + d, 0) where id = r.target_id;
  end if;
  return null;
end;
$$;
drop trigger if exists community_likes_count on public.community_likes;
create trigger community_likes_count after insert or delete on public.community_likes
  for each row execute function public.sync_like_count();

-- Likes on deleted posts are removed too.
create or replace function public.drop_post_likes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.community_likes where target_type = tg_argv[0] and target_id = old.id;
  return null;
end;
$$;
drop trigger if exists questions_drop_likes on public.questions;
create trigger questions_drop_likes after delete on public.questions for each row execute function public.drop_post_likes('question');
drop trigger if exists answers_drop_likes on public.answers;
create trigger answers_drop_likes after delete on public.answers for each row execute function public.drop_post_likes('answer');
drop trigger if exists replies_drop_likes on public.answer_replies;
create trigger replies_drop_likes after delete on public.answer_replies for each row execute function public.drop_post_likes('reply');

-- Students can no longer change like counts by hand.
revoke update on public.questions, public.answers from authenticated;
grant update (title, body, tags) on public.questions to authenticated;
grant update (body) on public.answers to authenticated;

-- The old vote numbers were never real; start every count from the real likes.
update public.questions q set upvotes = (select count(*) from public.community_likes l where l.target_type = 'question' and l.target_id = q.id);
update public.answers a set upvotes = (select count(*) from public.community_likes l where l.target_type = 'answer' and l.target_id = a.id);

-- ─── 3. Tell people when someone replies ────────────────────
create or replace function public.notify_new_reply()
returns trigger language plpgsql security definer set search_path = public as $$
declare a record; q record; target uuid;
begin
  select id, author_id into a from public.answers where id = new.answer_id;
  select id, title into q from public.questions where id = new.question_id;
  -- The person replied to, or else the answer's author.
  target := coalesce(new.reply_to, a.author_id);
  if target is not null and target is distinct from new.author_id then
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (target, 'reply',
            'replied to you on “' || public.short_title(q.title) || '”',
            '/community/' || q.id, public.display_name(new.author_id));
  end if;
  -- Also tell the answer's author when someone replies to another person in their thread.
  if a.author_id is not null and a.author_id is distinct from target and a.author_id is distinct from new.author_id then
    insert into public.notifications (user_id, type, body, link, actor_name)
    values (a.author_id, 'reply',
            'replied under your answer on “' || public.short_title(q.title) || '”',
            '/community/' || q.id, public.display_name(new.author_id));
  end if;
  return null;
end;
$$;
drop trigger if exists answer_replies_notify on public.answer_replies;
create trigger answer_replies_notify after insert on public.answer_replies
  for each row execute function public.notify_new_reply();

-- ─── 4. Live updates ────────────────────────────────────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'answer_replies') then
    alter publication supabase_realtime add table public.answer_replies;
  end if;
end $$;
