-- Library files (notes, cases, statutes, templates and student uploads) become private.
-- The app now hands signed-in students a link that works for a few minutes,
-- and counts downloads (free: 5 a week). Run this AFTER the new code is live.
update storage.buckets set public = false where id = 'contributions';
