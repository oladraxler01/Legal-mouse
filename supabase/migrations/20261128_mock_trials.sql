-- Multiplayer mock trials: scheduling, invite links, seats and the 25-minute joining window.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to re-run.

create extension if not exists pgcrypto;

-- ─── 1. Tables ──────────────────────────────────────────────
create table if not exists public.mock_trials (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid(),
  title text not null,
  case_type text not null check (case_type in ('criminal', 'civil', 'hybrid', 'arbitration')),
  source text not null default 'custom' check (source in ('ai', 'custom')),
  scenario_id text,
  facts text,
  parties text,
  issues text,
  statutes text,
  case_law text,
  other_info text,
  scheduled_at timestamptz not null,
  join_window_minutes int not null default 25,
  ai_judge_after_minutes int not null default 30,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended', 'cancelled')),
  current_stage int not null default 0,
  ai_judge boolean not null default false,
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  created_at timestamptz not null default now()
);
create index if not exists mock_trials_creator_idx on public.mock_trials (creator_id, scheduled_at desc);

-- One row per person in a trial. `seat` is a role key: judge, lead_prosecution, junior_prosecution,
-- lead_defence, junior_defence, clerk, registrar, pw1..pw10, dw1..dw10, or audience.
create table if not exists public.mock_trial_seats (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references public.mock_trials (id) on delete cascade,
  seat text not null,
  user_id uuid not null,
  joined_at timestamptz not null default now(),
  constraint mock_trial_seat_valid check (
    seat in ('judge', 'lead_prosecution', 'junior_prosecution', 'lead_defence', 'junior_defence', 'clerk', 'registrar', 'audience')
    or seat ~ '^(pw|dw)([1-9]|10)$'
  )
);
-- A person holds one seat per trial; every seat except audience holds one person.
create unique index if not exists mock_trial_one_seat_per_user on public.mock_trial_seats (trial_id, user_id);
create unique index if not exists mock_trial_one_user_per_seat on public.mock_trial_seats (trial_id, seat) where seat <> 'audience';

-- ─── 2. Helpers ─────────────────────────────────────────────
create or replace function public.is_trial_participant(tid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mock_trial_seats where trial_id = tid and user_id = auth.uid())
      or exists (select 1 from public.mock_trials where id = tid and creator_id = auth.uid());
$$;

-- Everything a page needs about one trial, by id or invite code. Case details only for participants.
create or replace function public.get_mock_trial(p_trial uuid default null, p_code text default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare t public.mock_trials; me uuid := auth.uid(); inside boolean;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into t from public.mock_trials
    where (p_trial is not null and id = p_trial) or (p_code is not null and invite_code = lower(trim(p_code)));
  if t.id is null then return null; end if;
  inside := public.is_trial_participant(t.id);

  return json_build_object(
    'id', t.id, 'title', t.title, 'case_type', t.case_type, 'source', t.source, 'scenario_id', t.scenario_id,
    'scheduled_at', t.scheduled_at, 'status', t.status, 'current_stage', t.current_stage, 'ai_judge', t.ai_judge,
    'join_window_minutes', t.join_window_minutes, 'ai_judge_after_minutes', t.ai_judge_after_minutes,
    'invite_code', case when inside then t.invite_code end,
    'is_creator', t.creator_id = me,
    'creator_name', (select coalesce(full_name, 'A Legal Mouse student') from public.profiles where id = t.creator_id),
    'server_now', now(),
    'case_file', case when inside then json_build_object(
        'facts', t.facts, 'parties', t.parties, 'issues', t.issues, 'statutes', t.statutes,
        'case_law', t.case_law, 'other_info', t.other_info) end,
    'my_seat', (select seat from public.mock_trial_seats where trial_id = t.id and user_id = me),
    'seats', coalesce((
        select json_agg(json_build_object('seat', s.seat, 'user_id', s.user_id,
                 'name', coalesce(p.full_name, 'Student')) order by s.joined_at)
        from public.mock_trial_seats s left join public.profiles p on p.id = s.user_id
        where s.trial_id = t.id and s.seat <> 'audience'), '[]'::json),
    'audience', coalesce((
        select json_agg(json_build_object('user_id', s.user_id, 'name', coalesce(p.full_name, 'Student')) order by s.joined_at)
        from public.mock_trial_seats s left join public.profiles p on p.id = s.user_id
        where s.trial_id = t.id and s.seat = 'audience'), '[]'::json)
  );
end;
$$;

-- Take (or switch to) a seat. Counsel, witnesses and officers must join within the window;
-- the audience can join any time until the trial ends.
create or replace function public.take_mock_trial_seat(p_code text, p_seat text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.mock_trials; me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into t from public.mock_trials where invite_code = lower(trim(p_code));
  if t.id is null then raise exception 'This invite link is not valid'; end if;
  if t.status in ('ended', 'cancelled') then raise exception 'This mock trial has ended'; end if;
  if p_seat <> 'audience' and now() > t.scheduled_at + make_interval(mins => t.join_window_minutes) then
    raise exception 'Joining has closed for this trial. You can still join as audience.';
  end if;
  if p_seat = 'judge' and t.ai_judge then raise exception 'The AI judge is presiding over this trial'; end if;
  if p_seat <> 'audience' and exists (
       select 1 from public.mock_trial_seats where trial_id = t.id and seat = p_seat and user_id <> me) then
    raise exception 'That seat has just been taken. Please pick another.';
  end if;

  delete from public.mock_trial_seats where trial_id = t.id and user_id = me;
  insert into public.mock_trial_seats (trial_id, seat, user_id) values (t.id, p_seat, me);
  return t.id;
end;
$$;

-- Creator tools: move a participant to another seat, or remove them.
create or replace function public.manage_mock_trial_seat(p_trial uuid, p_user uuid, p_seat text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.mock_trials where id = p_trial and creator_id = auth.uid()) then
    raise exception 'Only the trial creator can manage seats';
  end if;
  if p_seat is null then
    delete from public.mock_trial_seats where trial_id = p_trial and user_id = p_user;
    return;
  end if;
  if p_seat <> 'audience' and exists (
       select 1 from public.mock_trial_seats where trial_id = p_trial and seat = p_seat and user_id <> p_user) then
    raise exception 'That seat is already taken';
  end if;
  update public.mock_trial_seats set seat = p_seat where trial_id = p_trial and user_id = p_user;
end;
$$;

-- After the AI-judge wait (30 minutes) with nobody in the judge seat, the AI judge presides.
create or replace function public.claim_mock_trial_ai_judge(p_trial uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.mock_trials;
begin
  if not public.is_trial_participant(p_trial) then raise exception 'Not a participant'; end if;
  select * into t from public.mock_trials where id = p_trial;
  if t.ai_judge then return true; end if;
  if now() < t.scheduled_at + make_interval(mins => t.ai_judge_after_minutes) then return false; end if;
  if exists (select 1 from public.mock_trial_seats where trial_id = p_trial and seat = 'judge') then return false; end if;
  update public.mock_trials set ai_judge = true where id = p_trial;
  return true;
end;
$$;

-- Trials I created or joined, newest first.
create or replace function public.my_mock_trials()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.scheduled_at desc), '[]'::json) from (
    select t.id, t.title, t.case_type, t.scheduled_at, t.status, t.creator_id = auth.uid() as is_creator,
           (select seat from public.mock_trial_seats where trial_id = t.id and user_id = auth.uid()) as my_seat,
           (select count(*) from public.mock_trial_seats where trial_id = t.id) as people
    from public.mock_trials t
    where t.creator_id = auth.uid()
       or exists (select 1 from public.mock_trial_seats s where s.trial_id = t.id and s.user_id = auth.uid())
  ) x;
$$;

grant execute on function public.is_trial_participant(uuid) to authenticated;
grant execute on function public.get_mock_trial(uuid, text) to authenticated;
grant execute on function public.take_mock_trial_seat(text, text) to authenticated;
grant execute on function public.manage_mock_trial_seat(uuid, uuid, text) to authenticated;
grant execute on function public.claim_mock_trial_ai_judge(uuid) to authenticated;
grant execute on function public.my_mock_trials() to authenticated;

-- ─── 3. Row-level security ──────────────────────────────────
alter table public.mock_trials enable row level security;
alter table public.mock_trial_seats enable row level security;

drop policy if exists "mock_trials_insert_own" on public.mock_trials;
drop policy if exists "mock_trials_select_participant" on public.mock_trials;
drop policy if exists "mock_trials_update_creator" on public.mock_trials;
drop policy if exists "mock_trials_delete_creator" on public.mock_trials;
create policy "mock_trials_insert_own" on public.mock_trials for insert to authenticated with check (creator_id = auth.uid());
create policy "mock_trials_select_participant" on public.mock_trials for select to authenticated using (public.is_trial_participant(id));
create policy "mock_trials_update_creator" on public.mock_trials for update to authenticated using (creator_id = auth.uid()) with check (creator_id = auth.uid());
create policy "mock_trials_delete_creator" on public.mock_trials for delete to authenticated using (creator_id = auth.uid());

drop policy if exists "mock_trial_seats_select_participant" on public.mock_trial_seats;
drop policy if exists "mock_trial_seats_leave" on public.mock_trial_seats;
create policy "mock_trial_seats_select_participant" on public.mock_trial_seats for select to authenticated using (public.is_trial_participant(trial_id));
create policy "mock_trial_seats_leave" on public.mock_trial_seats for delete to authenticated using (user_id = auth.uid());
-- (Seats are taken and moved through the functions above, which enforce the joining rules.)

-- ─── 4. Live updates for seat maps and trial status ─────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'mock_trial_seats') then
    alter publication supabase_realtime add table public.mock_trial_seats;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'mock_trials') then
    alter publication supabase_realtime add table public.mock_trials;
  end if;
end $$;
