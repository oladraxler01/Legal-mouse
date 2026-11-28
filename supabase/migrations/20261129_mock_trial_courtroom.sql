-- Live mock trial courtroom: who moderates, trial stages and status, and the registrar's exhibits.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Needs 20261128_mock_trials.sql to have been run first.

-- The moderator runs the courtroom: the person in the Judge seat; or the trial creator
-- when the AI judge presides or nobody holds the Judge seat.
create or replace function public.is_trial_moderator(tid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mock_trial_seats where trial_id = tid and seat = 'judge' and user_id = auth.uid())
      or exists (
        select 1 from public.mock_trials t
        where t.id = tid and t.creator_id = auth.uid()
          and (t.ai_judge or not exists (select 1 from public.mock_trial_seats where trial_id = tid and seat = 'judge'))
      );
$$;

-- Move the proceedings to a stage, and/or open or close the trial.
create or replace function public.set_mock_trial_stage(p_trial uuid, p_stage int default null, p_status text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_trial_moderator(p_trial) then
    raise exception 'Only the presiding judge (or the creator when the AI judge presides) can do that';
  end if;
  if p_status is not null and p_status not in ('scheduled', 'live', 'ended') then
    raise exception 'Unknown trial status';
  end if;
  update public.mock_trials
    set current_stage = coalesce(p_stage, current_stage),
        status = coalesce(p_status, status)
    where id = p_trial;
end;
$$;

grant execute on function public.is_trial_moderator(uuid) to authenticated;
grant execute on function public.set_mock_trial_stage(uuid, int, text) to authenticated;

-- Exhibits tendered and recorded by the registrar (or the moderator).
create table if not exists public.mock_trial_exhibits (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references public.mock_trials (id) on delete cascade,
  label text not null,          -- e.g. "Exhibit P1"
  description text,
  tendered_by text,             -- seat label of who tendered it
  added_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists mock_trial_exhibits_trial_idx on public.mock_trial_exhibits (trial_id, created_at);

alter table public.mock_trial_exhibits enable row level security;
drop policy if exists "exhibits_select_participant" on public.mock_trial_exhibits;
drop policy if exists "exhibits_insert_registrar" on public.mock_trial_exhibits;
drop policy if exists "exhibits_delete_registrar" on public.mock_trial_exhibits;
create policy "exhibits_select_participant" on public.mock_trial_exhibits for select to authenticated
  using (public.is_trial_participant(trial_id));
create policy "exhibits_insert_registrar" on public.mock_trial_exhibits for insert to authenticated
  with check (
    added_by = auth.uid() and (
      public.is_trial_moderator(trial_id)
      or exists (select 1 from public.mock_trial_seats s where s.trial_id = mock_trial_exhibits.trial_id and s.user_id = auth.uid() and s.seat = 'registrar')
    )
  );
create policy "exhibits_delete_registrar" on public.mock_trial_exhibits for delete to authenticated
  using (added_by = auth.uid() or public.is_trial_moderator(trial_id));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'mock_trial_exhibits') then
    alter publication supabase_realtime add table public.mock_trial_exhibits;
  end if;
end $$;

-- ─── Fix: creators can always read their own trial ──────────
-- The old rule only went through is_trial_participant(), which can't see a row that is still being
-- inserted, so "create and read back" failed. Checking creator_id directly works on the new row.
drop policy if exists "mock_trials_select_participant" on public.mock_trials;
create policy "mock_trials_select_participant" on public.mock_trials for select to authenticated
  using (creator_id = auth.uid() or public.is_trial_participant(id));
