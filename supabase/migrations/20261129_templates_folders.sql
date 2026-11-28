-- Sort Templates into three folders: Filing, Contracts and Ethics.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Folders live in notes.course_tag. Summary Notes ("Summary Notes: ..." and "Legal Methods") are not touched.

-- Filing: court processes and forms
update public.notes
  set course_tag = 'Filing'
  where course_tag in ('Civil Litigation', 'Criminal Procedure', 'Law of Evidence', 'Corporate Law Practice');

-- Contracts: agreements and contract samples
update public.notes
  set course_tag = 'Contracts'
  where course_tag = 'General Templates'
    and (title ilike '%agreement%' or title ilike '%contract%');

-- Ethics: professional, advocacy and motivational reading (everything else that was "General Templates")
update public.notes
  set course_tag = 'Ethics'
  where course_tag = 'General Templates';

-- Check the result (should show Filing 6, Contracts 12, Ethics 8):
select course_tag, count(*) from public.notes group by course_tag order by course_tag;
