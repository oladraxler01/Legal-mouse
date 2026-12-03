-- Supervisor: AI project supervision for final-year law projects, plus a human-supervisor (lecturer) side.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to re-run.

create extension if not exists pgcrypto;

-- ─── 1. Lecturers (human supervisors) ───────────────────────
-- A lecturer requests the role; an admin approves it from the admin dashboard (service role).
create table if not exists public.supervisors (
  user_id uuid primary key default auth.uid(),
  full_name text not null,
  title text,                 -- e.g. "Dr.", "Prof.", "Barr."
  institution text not null,
  department text,
  staff_email text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create or replace function public.is_approved_supervisor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.supervisors where user_id = auth.uid() and status = 'approved');
$$;

-- ─── 1b. Paid access ────────────────────────────────────────
-- Supervisor is a paid feature for final-year students and for lecturers. Rows are written only by the
-- server after a verified payment (Paystack), or by an admin granting access manually (service role).
create table if not exists public.sv_access (
  user_id uuid not null,
  kind text not null check (kind in ('student', 'supervisor')),
  expires_at timestamptz not null,
  source text not null default 'manual',   -- 'paystack' | 'manual'
  note text,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

-- One row per verified payment, so a payment reference can never be credited twice.
create table if not exists public.sv_payments (
  reference text primary key,
  user_id uuid not null,
  kind text not null check (kind in ('student', 'supervisor')),
  amount_kobo bigint not null,
  paid_at timestamptz not null default now()
);
create index if not exists sv_payments_user_idx on public.sv_payments (user_id, paid_at desc);

create or replace function public.has_sv_access(p_kind text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sv_access where user_id = auth.uid() and kind = p_kind and expires_at > now());
$$;

-- ─── 2. Projects ────────────────────────────────────────────
create table if not exists public.sv_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  title text not null,
  institution text,
  faculty text,
  department text,
  level text,
  final_year_confirmed boolean not null default false,  -- Supervisor is for final-year students
  deadline date,
  nalt_edition text not null default '3rd-2022',
  supervisor_instructions text,   -- written instructions from the human supervisor
  faculty_rules text,             -- faculty / university project rules (pasted or extracted)
  blueprint jsonb not null default '{}'::jsonb,
  blueprint_review jsonb,         -- written by the server only
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sv_projects add column if not exists final_year_confirmed boolean not null default false;
create index if not exists sv_projects_owner_idx on public.sv_projects (owner_id, updated_at desc);

create table if not exists public.sv_project_supervisors (
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  supervisor_id uuid not null,
  joined_at timestamptz not null default now(),
  primary key (project_id, supervisor_id)
);

-- Chapter submissions. `review` is written by the server (service role), never by the student.
create table if not exists public.sv_submissions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  chapter_index int not null default 0,       -- 0 = proposal, 1..n = chapters
  label text not null,
  version int not null default 1,
  content text not null,
  file_name text,
  note text,                                   -- student's note to the supervisor
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'reviewed', 'failed')),
  review jsonb,
  reviewed_at timestamptz,
  decision text check (decision in ('approved', 'returned')),
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sv_submissions_project_idx on public.sv_submissions (project_id, chapter_index, version desc);

create table if not exists public.sv_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  submission_id uuid references public.sv_submissions (id) on delete cascade,
  author_id uuid not null default auth.uid(),
  paragraph int,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists sv_comments_project_idx on public.sv_comments (project_id, created_at);

create table if not exists public.sv_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.sv_projects (id) on delete cascade,
  title text not null,
  due_date date,
  done boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

-- ─── 3. Membership helpers ──────────────────────────────────
create or replace function public.is_project_owner(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sv_projects where id = pid and owner_id = auth.uid());
$$;

create or replace function public.is_project_supervisor(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sv_project_supervisors where project_id = pid and supervisor_id = auth.uid())
     and public.is_approved_supervisor();
$$;

create or replace function public.is_project_member(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_project_owner(pid) or public.is_project_supervisor(pid);
$$;

-- An approved lecturer joins a student's project with its invite code.
create or replace function public.join_project_as_supervisor(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not public.is_approved_supervisor() then raise exception 'Only approved supervisors can join a project'; end if;
  if not public.has_sv_access('supervisor') then raise exception 'Your supervisor subscription is not active'; end if;
  select id into pid from public.sv_projects where invite_code = lower(trim(p_code));
  if pid is null then raise exception 'Invite link not found'; end if;
  insert into public.sv_project_supervisors (project_id, supervisor_id) values (pid, auth.uid()) on conflict do nothing;
  return pid;
end;
$$;

-- Preview a project from its invite code (title and student only) before joining.
create or replace function public.preview_project_invite(p_code text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('id', p.id, 'title', p.title, 'institution', p.institution, 'level', p.level,
    'student', (select coalesce(full_name, 'A Legal Mouse student') from public.profiles where id = p.owner_id),
    'already_joined', exists (select 1 from public.sv_project_supervisors s where s.project_id = p.id and s.supervisor_id = auth.uid()))
  from public.sv_projects p where p.invite_code = lower(trim(p_code)) and auth.uid() is not null;
$$;

-- The human supervisor approves or returns a chapter.
create or replace function public.decide_submission(p_submission uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select project_id into pid from public.sv_submissions where id = p_submission;
  if pid is null or not public.is_project_supervisor(pid) then raise exception 'Only this project''s supervisor can do that'; end if;
  if not public.has_sv_access('supervisor') then raise exception 'Your supervisor subscription is not active'; end if;
  if p_decision not in ('approved', 'returned') then raise exception 'Invalid decision'; end if;
  update public.sv_submissions set decision = p_decision, decision_note = nullif(trim(p_note), ''),
    decided_by = auth.uid(), decided_at = now() where id = p_submission;
end;
$$;

-- The human supervisor sets their written instructions (the AI checks work against them).
create or replace function public.set_supervisor_instructions(p_project uuid, p_text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_project_supervisor(p_project) then raise exception 'Only this project''s supervisor can do that'; end if;
  if not public.has_sv_access('supervisor') then raise exception 'Your supervisor subscription is not active'; end if;
  perform set_config('sv.allow_instructions', '1', true);
  update public.sv_projects set supervisor_instructions = p_text, updated_at = now() where id = p_project;
end;
$$;

-- Names of the people on a project (student + supervisors), for the workspace header.
create or replace function public.project_people(p_project uuid)
returns json language sql stable security definer set search_path = public as $$
  select case when public.is_project_member(p_project) then json_build_object(
    'student', (select json_build_object('id', p.owner_id, 'name', coalesce(pr.full_name, 'Student'))
                from public.sv_projects p left join public.profiles pr on pr.id = p.owner_id where p.id = p_project),
    'supervisors', coalesce((select json_agg(json_build_object('id', s.user_id,
                     'name', trim(coalesce(s.title, '') || ' ' || s.full_name), 'institution', s.institution))
                   from public.sv_project_supervisors ps join public.supervisors s on s.user_id = ps.supervisor_id
                   where ps.project_id = p_project), '[]'::json)) end;
$$;

-- Lecturer dashboard: every project the signed-in supervisor has joined.
create or replace function public.my_supervised_projects()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.updated_at desc), '[]'::json) from (
    select p.id, p.title, p.level, p.deadline, p.updated_at,
      (select coalesce(full_name, 'Student') from public.profiles where id = p.owner_id) as student,
      (select count(*) from public.sv_submissions s where s.project_id = p.id) as submissions,
      (select count(*) from public.sv_submissions s where s.project_id = p.id and s.decision is null and s.status = 'reviewed') as awaiting,
      (select max(created_at) from public.sv_submissions s where s.project_id = p.id) as last_submission
    from public.sv_projects p
    join public.sv_project_supervisors ps on ps.project_id = p.id and ps.supervisor_id = auth.uid()
    where public.is_approved_supervisor()
  ) x;
$$;

grant execute on function public.is_approved_supervisor() to authenticated;
grant execute on function public.has_sv_access(text) to authenticated;
grant execute on function public.is_project_owner(uuid) to authenticated;
grant execute on function public.is_project_supervisor(uuid) to authenticated;
grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.join_project_as_supervisor(text) to authenticated;
grant execute on function public.preview_project_invite(text) to authenticated;
grant execute on function public.decide_submission(uuid, text, text) to authenticated;
grant execute on function public.set_supervisor_instructions(uuid, text) to authenticated;
grant execute on function public.project_people(uuid) to authenticated;
grant execute on function public.my_supervised_projects() to authenticated;

-- ─── 4. Row level security ──────────────────────────────────
alter table public.supervisors enable row level security;
alter table public.sv_access enable row level security;
alter table public.sv_payments enable row level security;

-- Access and payments: users read their own; nobody but the server writes.
drop policy if exists "sv_access_select_own" on public.sv_access;
create policy "sv_access_select_own" on public.sv_access for select to authenticated using (user_id = auth.uid());
drop policy if exists "sv_payments_select_own" on public.sv_payments;
create policy "sv_payments_select_own" on public.sv_payments for select to authenticated using (user_id = auth.uid());

alter table public.sv_projects enable row level security;
alter table public.sv_project_supervisors enable row level security;
alter table public.sv_submissions enable row level security;
alter table public.sv_comments enable row level security;
alter table public.sv_milestones enable row level security;

-- Lecturers: see and file only their own request, always as "pending". Approval is admin-only.
drop policy if exists "supervisors_select_own" on public.supervisors;
drop policy if exists "supervisors_request_own" on public.supervisors;
create policy "supervisors_select_own" on public.supervisors for select to authenticated using (user_id = auth.uid());
create policy "supervisors_request_own" on public.supervisors for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_at is null);

-- Projects: the student owns them; linked supervisors can read. Owners read their row directly
-- (owner_id check) so "create and read back" works.
drop policy if exists "sv_projects_select" on public.sv_projects;
drop policy if exists "sv_projects_insert" on public.sv_projects;
drop policy if exists "sv_projects_update" on public.sv_projects;
drop policy if exists "sv_projects_delete" on public.sv_projects;
create policy "sv_projects_select" on public.sv_projects for select to authenticated using (owner_id = auth.uid() or public.is_project_supervisor(id));
create policy "sv_projects_insert" on public.sv_projects for insert to authenticated with check (owner_id = auth.uid() and blueprint_review is null and final_year_confirmed and public.has_sv_access('student'));
create policy "sv_projects_update" on public.sv_projects for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "sv_projects_delete" on public.sv_projects for delete to authenticated using (owner_id = auth.uid());

-- Students can't forge AI feedback: blueprint_review is changed only by the server.
create or replace function public.sv_protect_project_columns()
returns trigger language plpgsql as $$
begin
  -- The server (service role) may change anything. Signed-in users may not touch the AI feedback,
  -- the invite code or the owner; once a lecturer is linked only set_supervisor_instructions() may change the instructions.
  if coalesce(auth.role(), '') <> 'service_role' then
    new.blueprint_review := old.blueprint_review;
    new.invite_code := old.invite_code;
    new.owner_id := old.owner_id;
    -- Once a lecturer is linked, their instructions are theirs to change.
    if coalesce(current_setting('sv.allow_instructions', true), '') <> '1'
       and exists (select 1 from public.sv_project_supervisors where project_id = old.id) then
      new.supervisor_instructions := old.supervisor_instructions;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists sv_protect_project_columns on public.sv_projects;
create trigger sv_protect_project_columns before update on public.sv_projects
  for each row execute function public.sv_protect_project_columns();

drop policy if exists "sv_ps_select" on public.sv_project_supervisors;
drop policy if exists "sv_ps_owner_remove" on public.sv_project_supervisors;
drop policy if exists "sv_ps_leave" on public.sv_project_supervisors;
create policy "sv_ps_select" on public.sv_project_supervisors for select to authenticated using (public.is_project_member(project_id));
create policy "sv_ps_owner_remove" on public.sv_project_supervisors for delete to authenticated using (public.is_project_owner(project_id));
create policy "sv_ps_leave" on public.sv_project_supervisors for delete to authenticated using (supervisor_id = auth.uid());

-- Submissions: members read; the student inserts plain submissions (no review, no decision).
-- Reviews are saved by the server; decisions go through decide_submission().
drop policy if exists "sv_sub_select" on public.sv_submissions;
drop policy if exists "sv_sub_insert" on public.sv_submissions;
drop policy if exists "sv_sub_delete" on public.sv_submissions;
create policy "sv_sub_select" on public.sv_submissions for select to authenticated using (public.is_project_member(project_id));
create policy "sv_sub_insert" on public.sv_submissions for insert to authenticated
  with check (public.is_project_owner(project_id) and public.has_sv_access('student') and review is null and decision is null and status = 'submitted');
create policy "sv_sub_delete" on public.sv_submissions for delete to authenticated
  using (public.is_project_owner(project_id) and decision is null);

drop policy if exists "sv_comments_select" on public.sv_comments;
drop policy if exists "sv_comments_insert" on public.sv_comments;
drop policy if exists "sv_comments_delete" on public.sv_comments;
create policy "sv_comments_select" on public.sv_comments for select to authenticated using (public.is_project_member(project_id));
create policy "sv_comments_insert" on public.sv_comments for insert to authenticated with check (author_id = auth.uid() and public.is_project_member(project_id));
create policy "sv_comments_delete" on public.sv_comments for delete to authenticated using (author_id = auth.uid());

drop policy if exists "sv_milestones_select" on public.sv_milestones;
drop policy if exists "sv_milestones_insert" on public.sv_milestones;
drop policy if exists "sv_milestones_update" on public.sv_milestones;
drop policy if exists "sv_milestones_delete" on public.sv_milestones;
create policy "sv_milestones_select" on public.sv_milestones for select to authenticated using (public.is_project_member(project_id));
create policy "sv_milestones_insert" on public.sv_milestones for insert to authenticated with check (created_by = auth.uid() and public.is_project_member(project_id));
create policy "sv_milestones_update" on public.sv_milestones for update to authenticated using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));
create policy "sv_milestones_delete" on public.sv_milestones for delete to authenticated using (public.is_project_member(project_id));
