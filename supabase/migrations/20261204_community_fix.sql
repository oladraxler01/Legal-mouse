-- Community Q&A: let signed-in students post questions and answers, read everything, and delete
-- their own posts. Answer counts are kept by the database, not the browser.
-- Run once in the Supabase SQL Editor. Safe to re-run.

create extension if not exists pgcrypto;

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  tags text[] not null default '{}',
  author_id uuid default auth.uid(),
  upvotes int not null default 0,
  answer_count int not null default 0,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  body text not null,
  author_id uuid default auth.uid(),
  upvotes int not null default 0,
  is_accepted boolean not null default false,
  created_at timestamptz not null default now()
);

-- If the tables were created by hand, make sure every column the app uses exists.
alter table public.questions add column if not exists body text;
alter table public.questions add column if not exists tags text[] not null default '{}';
alter table public.questions add column if not exists author_id uuid default auth.uid();
alter table public.questions add column if not exists upvotes int not null default 0;
alter table public.questions add column if not exists answer_count int not null default 0;
alter table public.questions add column if not exists is_resolved boolean not null default false;
alter table public.questions add column if not exists created_at timestamptz not null default now();
alter table public.answers add column if not exists author_id uuid default auth.uid();
alter table public.answers add column if not exists upvotes int not null default 0;
alter table public.answers add column if not exists is_accepted boolean not null default false;
alter table public.answers add column if not exists created_at timestamptz not null default now();

alter table public.questions enable row level security;
alter table public.answers enable row level security;

grant select on public.questions, public.answers to anon, authenticated;
grant insert, update, delete on public.questions, public.answers to authenticated;

-- Questions
drop policy if exists "community_questions_read" on public.questions;
drop policy if exists "community_questions_insert_own" on public.questions;
drop policy if exists "community_questions_update_own" on public.questions;
drop policy if exists "community_questions_delete_own" on public.questions;
create policy "community_questions_read" on public.questions for select to anon, authenticated using (true);
create policy "community_questions_insert_own" on public.questions for insert to authenticated with check (author_id = auth.uid());
create policy "community_questions_update_own" on public.questions for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "community_questions_delete_own" on public.questions for delete to authenticated using (author_id = auth.uid());

-- Answers
drop policy if exists "community_answers_read" on public.answers;
drop policy if exists "community_answers_insert_own" on public.answers;
drop policy if exists "community_answers_update_own" on public.answers;
drop policy if exists "community_answers_delete_own" on public.answers;
create policy "community_answers_read" on public.answers for select to anon, authenticated using (true);
create policy "community_answers_insert_own" on public.answers for insert to authenticated with check (author_id = auth.uid());
create policy "community_answers_update_own" on public.answers for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "community_answers_delete_own" on public.answers for delete to authenticated using (author_id = auth.uid());

-- Keep answer_count right when answers are added or removed (anyone can answer, only the
-- question's author could update the question directly, so the database does it).
create or replace function public.sync_answer_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.questions set answer_count = answer_count + 1 where id = new.question_id;
  elsif tg_op = 'DELETE' then
    update public.questions set answer_count = greatest(answer_count - 1, 0) where id = old.question_id;
  end if;
  return null;
end;
$$;
drop trigger if exists answers_sync_count on public.answers;
create trigger answers_sync_count after insert or delete on public.answers
  for each row execute function public.sync_answer_count();

-- Recount once, in case earlier counts drifted.
update public.questions q set answer_count = (select count(*) from public.answers a where a.question_id = q.id);
