-- Video Vault: 24 animated videos, each checked to play inside the app.
-- Replaces the old list (4 of its links were dead; Separation of Powers was a stock clip).
-- Also links each video to its case on the Cases page.

begin;

delete from public.videos;

insert into public.videos (title, video_url, duration, thumbnail_url, tag, description, cases, created_at) values
  ('Actus Reus & Mens Rea', 'https://www.youtube.com/watch?v=Qn-_EYInCXM', '3:13', 'https://img.youtube.com/vi/Qn-_EYInCXM/hqdefault.jpg', 'Criminal Law', 'The two building blocks of every crime: the guilty act and the guilty mind, and why the prosecution must prove both.', '{}'::text[], now() - interval '0 minutes'),
  ('Criminal Law in 4 Minutes', 'https://www.youtube.com/watch?v=YVGpOJaO5xo', '4:16', 'https://img.youtube.com/vi/YVGpOJaO5xo/hqdefault.jpg', 'Criminal Law', 'A quick animated overview of what makes conduct criminal and how criminal liability works.', '{}'::text[], now() - interval '1 minutes'),
  ('Woolmington v DPP: The Golden Thread', 'https://www.youtube.com/watch?v=Xa6XIqQWhfc', '10:00', 'https://img.youtube.com/vi/Xa6XIqQWhfc/hqdefault.jpg', 'Criminal Law', 'The 1935 case that made it the prosecution''s duty to prove guilt, the "golden thread" running through criminal law.', array['Woolmington V. DPP (1935)']::text[], now() - interval '2 minutes'),
  ('Separation of Powers', 'https://www.youtube.com/watch?v=g5fGOsALkFA', '2:05', 'https://img.youtube.com/vi/g5fGOsALkFA/hqdefault.jpg', 'Constitutional Law', 'How power is split between the legislature, the executive and the judiciary, and why each checks the others.', '{}'::text[], now() - interval '3 minutes'),
  ('Constitutional Law in 4 Minutes', 'https://www.youtube.com/watch?v=RwgCFYF_4VU', '4:30', 'https://img.youtube.com/vi/RwgCFYF_4VU/hqdefault.jpg', 'Constitutional Law', 'An animated overview of what a constitution does and how it limits government power.', '{}'::text[], now() - interval '4 minutes'),
  ('Entick v Carrington', 'https://www.youtube.com/watch?v=2MJU8cZBS74', '0:57', 'https://img.youtube.com/vi/2MJU8cZBS74/hqdefault.jpg', 'Constitutional Law', 'The King''s messengers broke into Entick''s home without lawful authority. The court held the state can only act where the law allows.', array['Entick V. Carrington (1765)']::text[], now() - interval '5 minutes'),
  ('Donoghue v Stevenson', 'https://www.youtube.com/watch?v=WgEYzgrNvy0', '1:49', 'https://img.youtube.com/vi/WgEYzgrNvy0/hqdefault.jpg', 'Tort Law', 'The snail in the ginger beer bottle: the 1932 case that created the neighbour principle and the modern law of negligence.', array['Donoghue v Stevenson (1932)']::text[], now() - interval '6 minutes'),
  ('Rylands v Fletcher', 'https://www.youtube.com/watch?v=0UTN-e4QsIU', '6:02', 'https://img.youtube.com/vi/0UTN-e4QsIU/hqdefault.jpg', 'Tort Law', 'A reservoir burst and flooded a neighbour''s mine. The case created strict liability for dangerous things that escape from land.', array['Rylands v Fletcher (1868)']::text[], now() - interval '7 minutes'),
  ('Tort Law in 3 Minutes', 'https://www.youtube.com/watch?v=TFdprG8tXzY', '3:25', 'https://img.youtube.com/vi/TFdprG8tXzY/hqdefault.jpg', 'Tort Law', 'A simple animated introduction to torts: duty, breach, harm and liability.', '{}'::text[], now() - interval '8 minutes'),
  ('Carlill v Carbolic Smoke Ball Co', 'https://www.youtube.com/watch?v=YSiyuHoit9s', '1:55', 'https://img.youtube.com/vi/YSiyuHoit9s/hqdefault.jpg', 'Contract Law', 'How an advert promising £100 became a binding unilateral offer to the whole world.', array['Carlill v. Carbolic Smoke Ball Co (1893)']::text[], now() - interval '9 minutes'),
  ('Balfour v Balfour', 'https://www.youtube.com/watch?v=G_DesVZgmto', '4:18', 'https://img.youtube.com/vi/G_DesVZgmto/hqdefault.jpg', 'Contract Law', 'A husband''s promise of money to his wife was not a contract: agreements between spouses are presumed not to create legal relations.', array['Balfour v Balfour (1919)']::text[], now() - interval '10 minutes'),
  ('Merritt v Merritt', 'https://www.youtube.com/watch?v=wiAvYqg5QHY', '2:09', 'https://img.youtube.com/vi/wiAvYqg5QHY/hqdefault.jpg', 'Contract Law', 'Unlike Balfour, a separated couple''s agreement was binding, because they intended legal consequences.', array['Merritt v Merritt (1970)']::text[], now() - interval '11 minutes'),
  ('Felthouse v Bindley', 'https://www.youtube.com/watch?v=EQhrAJdYY9Y', '3:43', 'https://img.youtube.com/vi/EQhrAJdYY9Y/hqdefault.jpg', 'Contract Law', 'An uncle tried to buy a horse by saying silence would mean yes. The court held silence cannot be acceptance.', array['Felthouse v Bindley (1862)']::text[], now() - interval '12 minutes'),
  ('Harvey v Facey', 'https://www.youtube.com/watch?v=d_qDJpN5J0w', '3:20', 'https://img.youtube.com/vi/d_qDJpN5J0w/hqdefault.jpg', 'Contract Law', 'A telegram stating the lowest price for a property was information, not an offer: the line between an offer and an invitation to treat.', array['Harvey V Facey (1893)']::text[], now() - interval '13 minutes'),
  ('Contract Law in 2 Minutes', 'https://www.youtube.com/watch?v=VTQn0ogo4ms', '2:39', 'https://img.youtube.com/vi/VTQn0ogo4ms/hqdefault.jpg', 'Contract Law', 'The essentials of a valid contract in a short animated overview.', '{}'::text[], now() - interval '14 minutes'),
  ('What is Consideration?', 'https://www.youtube.com/watch?v=ShVCQd30_08', '6:06', 'https://img.youtube.com/vi/ShVCQd30_08/hqdefault.jpg', 'Contract Law', 'Why a promise needs something in return to be enforceable, explained simply.', '{}'::text[], now() - interval '15 minutes'),
  ('Stilk v Myrick', 'https://www.youtube.com/watch?v=I2wHqLw3ajU', '1:39', 'https://img.youtube.com/vi/I2wHqLw3ajU/hqdefault.jpg', 'Contract Law', 'Sailors promised extra wages for doing their existing duties could not claim them: no fresh consideration.', array['Stilk v Myrick (1809)']::text[], now() - interval '16 minutes'),
  ('Pinnel''s Case', 'https://www.youtube.com/watch?v=es-wrxlwSKk', '3:15', 'https://img.youtube.com/vi/es-wrxlwSKk/hqdefault.jpg', 'Contract Law', 'Paying part of a debt does not discharge the whole, unless something new is given, such as a horse, a hawk or a robe.', array['Pinnel v Cole (1602)']::text[], now() - interval '17 minutes'),
  ('Salomon v Salomon', 'https://www.youtube.com/watch?v=QR09yHhcWLY', '5:10', 'https://img.youtube.com/vi/QR09yHhcWLY/hqdefault.jpg', 'Company Law', 'The "one-man company": a company is a separate legal person from the people who own it.', '{}'::text[], now() - interval '18 minutes'),
  ('The SS Lotus Case', 'https://www.youtube.com/watch?v=HFgdK3NpHM0', '1:31', 'https://img.youtube.com/vi/HFgdK3NpHM0/hqdefault.jpg', 'International Law', 'A collision on the high seas between French and Turkish ships, and the Lotus principle on the limits of state jurisdiction.', array['Case of the SS Lotus (1927)']::text[], now() - interval '19 minutes'),
  ('Corfu Channel Case', 'https://www.youtube.com/watch?v=CwpQEVJPR0w', '2:39', 'https://img.youtube.com/vi/CwpQEVJPR0w/hqdefault.jpg', 'International Law', 'British warships hit mines in Albanian waters. The ICJ''s first case: state responsibility and innocent passage.', array['CORFU CHANNEL CASE (UNITED KINGDOM V. ALBANIA) (MERITS) [1949]']::text[], now() - interval '20 minutes'),
  ('USA v Iran: The Hostages Case', 'https://www.youtube.com/watch?v=MJvFqO_nvEA', '1:41', 'https://img.youtube.com/vi/MJvFqO_nvEA/hqdefault.jpg', 'International Law', 'The seizure of the US embassy in Tehran, and Iran''s duty to protect diplomats and their premises.', array['UNITED STATES OF AMERICA V. IRAN [1980]']::text[], now() - interval '21 minutes'),
  ('Genocide in International Law', 'https://www.youtube.com/watch?v=KTUr8uZTh_A', '2:11', 'https://img.youtube.com/vi/KTUr8uZTh_A/hqdefault.jpg', 'International Law', 'What counts as genocide under the Genocide Convention, with cases such as Bosnia v Serbia.', array['APPLICATION OF THE CONVENTION ON THE PREVENTION AND PUNISHMENT OF THE CRIME OF GENOCIDE (BOSNIA AND HERZEGOVINA V. SERBIA AND MONTENEGRO) [2007]']::text[], now() - interval '22 minutes'),
  ('Cameroon v Nigeria: The Bakassi Case', 'https://www.youtube.com/watch?v=5BX6uAh5uOU', '2:20', 'https://img.youtube.com/vi/5BX6uAh5uOU/hqdefault.jpg', 'International Law', 'The ICJ boundary dispute over the Bakassi Peninsula, and why the court ruled for Cameroon.', '{}'::text[], now() - interval '23 minutes');

-- Old dead case links (Caparo has no animated video yet)
update public.authorities set youtube_id = null where type = 'Case' and youtube_id in ('XG91y24268g','1N49G7m7n4o','HhN1wD42T40');

update public.authorities set youtube_id = 'WgEYzgrNvy0' where type = 'Case' and title ilike 'Donoghue v Stevenson%';
update public.authorities set youtube_id = 'YSiyuHoit9s' where type = 'Case' and title ilike 'Carlill v%Carbolic%';
update public.authorities set youtube_id = '0UTN-e4QsIU' where type = 'Case' and title ilike 'Rylands v Fletcher%';
update public.authorities set youtube_id = 'G_DesVZgmto' where type = 'Case' and title ilike 'Balfour v Balfour%';
update public.authorities set youtube_id = 'wiAvYqg5QHY' where type = 'Case' and title ilike 'Merritt v Merritt%';
update public.authorities set youtube_id = 'EQhrAJdYY9Y' where type = 'Case' and title ilike 'Felthouse v Bindley%';
update public.authorities set youtube_id = 'd_qDJpN5J0w' where type = 'Case' and title ilike 'Harvey V Facey%';
update public.authorities set youtube_id = 'I2wHqLw3ajU' where type = 'Case' and title ilike 'Stilk v Myrick%';
update public.authorities set youtube_id = 'es-wrxlwSKk' where type = 'Case' and title ilike 'Pinnel v Cole%';
update public.authorities set youtube_id = 'Xa6XIqQWhfc' where type = 'Case' and title ilike 'Woolmington V. DPP%';
update public.authorities set youtube_id = '2MJU8cZBS74' where type = 'Case' and title ilike 'Entick V. Carrington%';
update public.authorities set youtube_id = 'HFgdK3NpHM0' where type = 'Case' and title ilike 'Case of the SS Lotus%';
update public.authorities set youtube_id = 'CwpQEVJPR0w' where type = 'Case' and title ilike 'CORFU CHANNEL CASE%';
update public.authorities set youtube_id = 'MJvFqO_nvEA' where type = 'Case' and title ilike 'UNITED STATES OF AMERICA V. IRAN%';
update public.authorities set youtube_id = 'KTUr8uZTh_A' where type = 'Case' and title ilike 'APPLICATION OF THE CONVENTION ON THE PREVENTION AND PUNISHMENT OF THE CRIME OF GENOCIDE%';

commit;

select count(*) as videos_added from public.videos;
