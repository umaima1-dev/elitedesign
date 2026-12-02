-- Drip unlock: Day N opens on (start_date + N - 1), in the portal's timezone.
-- Starts 4 December 2026, so Day 1 opens on the 4th, Day 2 on the 5th, and so on.
-- Admins always see everything. If start_date is removed, everything is unlocked.
insert into settings (key, value) values ('start_date', '2026-12-04') on conflict (key) do nothing;
insert into settings (key, value) values ('timezone', 'Asia/Dubai') on conflict (key) do nothing;

create or replace function lesson_unlocked(lesson_day int) returns boolean
language sql stable security definer set search_path = public as $$
  select
    is_admin()
    or coalesce(
      (select ((now() at time zone coalesce((select value from settings where key = 'timezone'), 'Asia/Dubai'))::date
               >= (s.value::date + (lesson_day - 1)))
       from settings s where s.key = 'start_date'),
      true);
$$;

-- Files of a day are only readable once that day is unlocked.
drop policy if exists "resources read published" on resources;
drop policy if exists "resources read unlocked" on resources;
create policy "resources read unlocked" on resources for select
  using (exists (
    select 1 from lessons l
    where l.id = lesson_id and ((l.published and lesson_unlocked(l.day)) or is_admin())
  ));

-- Video link and task text live on the lessons row, so students can only read the
-- public columns directly. The app reads the rest with the service role after an unlock check.
revoke select on lessons from authenticated;
grant select (id, day, title, summary, published, updated_at) on lessons to authenticated;
