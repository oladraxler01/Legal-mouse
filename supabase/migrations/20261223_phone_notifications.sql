-- Phone notifications: saved phones (push subscriptions), each student's choices, study group
-- message notifications, and the hourly job that sends daily study reminders.
-- Run once in the Supabase SQL Editor, after 20261221_community_live_groups_browse.sql.
-- Safe to re-run.

create extension if not exists pgcrypto;

-- ─── 1. Phones that said yes to notifications ───────────────
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
grant select, delete on public.push_subscriptions to authenticated;
drop policy if exists "push_subs_own" on public.push_subscriptions;
create policy "push_subs_own" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "push_subs_delete_own" on public.push_subscriptions;
create policy "push_subs_delete_own" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
-- Phones are added by the app's server (/api/push/subscribe).

-- ─── 2. What each student wants to hear about ───────────────
create table if not exists public.notification_prefs (
  user_id uuid primary key default auth.uid(),
  answers boolean not null default true,
  groups boolean not null default true,
  join_requests boolean not null default true,
  daily boolean not null default true,
  reminder_hour int not null default 19 check (reminder_hour between 0 and 23),  -- Nigerian time
  skip_if_studied boolean not null default false,
  last_reminder_on date,
  updated_at timestamptz not null default now()
);
alter table public.notification_prefs enable row level security;
grant select, insert, update on public.notification_prefs to authenticated;
drop policy if exists "notification_prefs_own" on public.notification_prefs;
create policy "notification_prefs_own" on public.notification_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.notifications add column if not exists pushed_at timestamptz;

-- ─── 3. Study group messages → notifications (one per group every 30 minutes) ──
create or replace function public.notify_group_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare gname text; snippet text; sender text; m record;
begin
  select name into gname from public.study_groups where id = new.group_id;
  if gname is null then return null; end if;
  sender := public.display_name(new.user_id);
  snippet := nullif(trim(coalesce(new.content, '')), '');
  snippet := case when snippet is null then 'sent a voice note' else '“' || public.short_title(snippet) || '”' end;

  for m in
    select gm.user_id from public.group_members gm
    where gm.group_id = new.group_id and gm.user_id <> new.user_id
  loop
    if not exists (
      select 1 from public.notifications n
      where n.user_id = m.user_id and n.type = 'group_message'
        and n.link = '/groups/' || new.group_id and n.created_at > now() - interval '30 minutes'
    ) then
      insert into public.notifications (user_id, type, body, link, actor_name)
      values (m.user_id, 'group_message', 'in ' || gname || ': ' || snippet, '/groups/' || new.group_id, sender);
    end if;
  end loop;
  return null;
end;
$$;
drop trigger if exists group_messages_notify on public.group_messages;
create trigger group_messages_notify after insert on public.group_messages
  for each row execute function public.notify_group_message();

-- ─── 4. Send each new notification to the student's phone ───
-- Calls the app, which checks the student's choices and sends the push. If the pg_net
-- extension is unavailable this does nothing, and notifications still show in the app.
create or replace function public.push_new_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform net.http_post(
      url := 'https://legal-mouse.vercel.app/api/push/dispatch',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  exception when others then
    null;
  end;
  return null;
end;
$$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_new_notification();

-- ─── 5. Hourly job for daily study reminders ────────────────
do $$
begin
  begin
    create extension if not exists pg_net;
  exception when others then
    raise notice 'pg_net is not available: phone notifications for answers and groups will not be sent.';
  end;
  begin
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'legalmouse-daily-reminders';
    perform cron.schedule(
      'legalmouse-daily-reminders',
      '2 * * * *',
      $job$ select net.http_post(url := 'https://legal-mouse.vercel.app/api/push/reminders', body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb) $job$
    );
  exception when others then
    raise notice 'pg_cron is not available: daily reminders will not be scheduled.';
  end;
end $$;
