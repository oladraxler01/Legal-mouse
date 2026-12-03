-- Supervisor, part 2: Defence Room (mock viva) and Final Audit.
-- Run AFTER 20261203_supervisor.sql. Run once in the Supabase SQL Editor. Safe to re-run.
-- Both tables are written only by the server (service role), so scores and audit results can't be forged.

create table if not exists public.sv_viva_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  owner_id uuid not null,
  mode text not null default 'text' check (mode in ('text', 'voice')),
  status text not null default 'active' check (status in ('active', 'finished')),
  questions jsonb not null default '[]'::jsonb,   -- [{id, panel, category, chapter, question, answer, feedback, is_followup}]
  current int not null default 0,                 -- index of the question being asked
  report jsonb,                                   -- final score, verdict, strengths, weaknesses, revision plan
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists sv_viva_project_idx on public.sv_viva_sessions (project_id, created_at desc);

create table if not exists public.sv_audits (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  result jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists sv_audits_project_idx on public.sv_audits (project_id, created_at desc);

alter table public.sv_viva_sessions enable row level security;
alter table public.sv_audits enable row level security;

-- The student and their linked supervisor can read; nobody but the server writes.
drop policy if exists "sv_viva_select" on public.sv_viva_sessions;
create policy "sv_viva_select" on public.sv_viva_sessions for select to authenticated using (public.is_project_member(project_id));
drop policy if exists "sv_viva_delete" on public.sv_viva_sessions;
create policy "sv_viva_delete" on public.sv_viva_sessions for delete to authenticated using (public.is_project_owner(project_id));

drop policy if exists "sv_audits_select" on public.sv_audits;
create policy "sv_audits_select" on public.sv_audits for select to authenticated using (public.is_project_member(project_id));
