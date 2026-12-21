-- Video Vault: descriptions and "cases covered" on each video, and the five starter videos
-- moved into the database so admins can edit or delete them.
-- Assistant: saved chats (the Docket) and folders (Case Files), private to each student.
-- Run once in the Supabase SQL Editor. Safe to re-run.

create extension if not exists pgcrypto;

-- ─── 1. Videos ──────────────────────────────────────────────
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  video_url text,
  duration text,
  thumbnail_url text,
  tag text,
  created_at timestamptz not null default now()
);
alter table public.videos add column if not exists description text;
alter table public.videos add column if not exists cases text[] not null default '{}';
alter table public.videos add column if not exists created_at timestamptz not null default now();

alter table public.videos enable row level security;
grant select on public.videos to anon, authenticated;
drop policy if exists "videos_read" on public.videos;
create policy "videos_read" on public.videos for select to anon, authenticated using (true);
-- Admins add, edit and delete videos through the admin portal (service role), not from the browser.

-- The five starter videos, added once (skipped if a video with the same link already exists).
insert into public.videos (title, video_url, duration, thumbnail_url, tag, description, cases, created_at)
select v.title, v.url, v.duration, v.thumb, v.tag, v.description, v.cases, now() - (v.n || ' minutes')::interval
from (values
  (1, 'Tort Law / Negligence', 'https://www.youtube.com/watch?v=TFdprG8tXzY', '2:30',
   'https://img.youtube.com/vi/TFdprG8tXzY/hqdefault.jpg', 'Tort Law',
   'Foundational overview of the concepts of liability, duty of care, and general tortious conduct.',
   array['Donoghue v Stevenson']),
  (2, 'The Neighbor Principle', 'https://www.youtube.com/watch?v=WgEYzgrNvy0', '3:15',
   'https://img.youtube.com/vi/WgEYzgrNvy0/hqdefault.jpg', 'Tort Law',
   'A cinematic breakdown of Donoghue v Stevenson (1932), the snail in the ginger beer case that defined the modern law of negligence.',
   array['Donoghue v Stevenson']),
  (3, 'Actus Reus & Mens Rea', 'https://www.youtube.com/watch?v=26m_LpLzC40', '4:00',
   'https://img.youtube.com/vi/26m_LpLzC40/hqdefault.jpg', 'Criminal Law',
   'A deep dive into the dual foundational requirements of criminal liability: the guilty act and the guilty mind.',
   array[]::text[]),
  (4, 'Unilateral Contract Offers', 'https://www.youtube.com/watch?v=YSiyuHoit9s', '2:45',
   'https://img.youtube.com/vi/YSiyuHoit9s/hqdefault.jpg', 'Contract Law',
   'Examine Carlill v Carbolic Smoke Ball Co. to understand how a general statement can legally constitute an offer to the whole world.',
   array['Carlill v Carbolic Smoke Ball Co']),
  (5, 'Separation of Powers', 'https://assets.mixkit.co/videos/preview/mixkit-lawyer-preparing-documents-at-the-desk-41270-large.mp4', '3:30',
   'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=800', 'Constitutional Law',
   'An illustrative breakdown of the structural checks and balances defining the modern state apparatus.',
   array[]::text[])
) as v(n, title, url, duration, thumb, tag, description, cases)
where not exists (select 1 from public.videos x where x.video_url = v.url);

-- ─── 2. Assistant: Case Files (folders) and the Docket (saved chats) ──
create table if not exists public.assistant_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.assistant_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  folder_id uuid references public.assistant_folders (id) on delete set null,
  title text not null default 'New brief',
  messages jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists assistant_chats_user_idx on public.assistant_chats (user_id, updated_at desc);

alter table public.assistant_folders enable row level security;
alter table public.assistant_chats enable row level security;
grant select, insert, update, delete on public.assistant_folders, public.assistant_chats to authenticated;

drop policy if exists "assistant_folders_own" on public.assistant_folders;
drop policy if exists "assistant_chats_own" on public.assistant_chats;
create policy "assistant_folders_own" on public.assistant_folders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "assistant_chats_own" on public.assistant_chats for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (folder_id is null or exists (select 1 from public.assistant_folders f where f.id = folder_id and f.user_id = auth.uid()))
  );
