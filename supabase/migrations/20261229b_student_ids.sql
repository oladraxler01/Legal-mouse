-- Student ID numbers: LM00001, LM00002, ... in sign-up order. Every new profile gets the next one,
-- and nobody can change their own (or choose one when their profile is created).

create sequence if not exists public.student_no_seq;
alter table public.profiles add column if not exists student_no bigint;

-- Existing students: number them in the order they signed up.
with ordered as (
  select p.id, row_number() over (order by u.created_at, p.id) as n
    from public.profiles p join auth.users u on u.id = p.id
   where p.student_no is null
)
update public.profiles p
   set student_no = o.n + coalesce((select max(student_no) from public.profiles), 0)
  from ordered o where o.id = p.id;

select setval('public.student_no_seq', coalesce((select max(student_no) from public.profiles), 0) + 1, false);
create unique index if not exists profiles_student_no_key on public.profiles (student_no);

alter table public.profiles add column if not exists student_id text
  generated always as (case when student_no is null then null
                            when student_no < 100000 then 'LM' || lpad(student_no::text, 5, '0')
                            else 'LM' || student_no::text end) stored;

create or replace function public.lm_student_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or old.student_no is null then
    new.student_no := nextval('public.student_no_seq');
  else
    new.student_no := old.student_no;
  end if;
  return new;
end $$;

drop trigger if exists lm_student_no on public.profiles;
create trigger lm_student_no before insert or update on public.profiles
  for each row execute function public.lm_student_no();

select count(*) as students_numbered, min(student_id) as first_id, max(student_id) as last_id from public.profiles;
