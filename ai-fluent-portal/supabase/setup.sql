-- =====================================================================
-- AI Fluent portal: complete database setup (single script)
-- Run once in the Supabase SQL editor. Safe to re-run.
-- Includes: schema, row level security, storage bucket, vector search,
-- starter lessons and dashboard tiles, calendar tables, drip unlock
-- (Day 1 opens 4 December 2026).
-- =====================================================================

-- =====================================================================
-- PART: 1/4 Schema, security, storage, vector search
-- =====================================================================
-- AI Fluent portal: schema, row level security, storage bucket, vector search.
create extension if not exists vector;

-- ---------- tables ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text,
  contact_email text,
  role text not null default 'student' check (role in ('student','admin')),
  track text check (track in ('students','professionals','business_owners','creators')),
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists lessons (
  id serial primary key,
  day int unique not null check (day > 0),
  title text not null,
  summary text,
  video_url text,
  task_title text,
  task_body text,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id int not null references lessons(id) on delete cascade,
  title text not null,
  description text,
  -- label only; behaviour depends on which of url / storage_path / content is set
  kind text not null default 'link' check (kind in ('link','file','text','prompt','markdown','html','skill','zip')),
  url text,
  storage_path text,
  file_name text,
  content text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists resources_lesson_idx on resources(lesson_id, sort);

create table if not exists progress (
  user_id uuid not null references profiles(id) on delete cascade,
  lesson_id int not null references lessons(id) on delete cascade,
  video_done boolean not null default false,
  task_done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  lesson_id int not null references lessons(id) on delete cascade,
  message text not null,
  slack_status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists questions_user_idx on questions(user_id, lesson_id, created_at desc);

create table if not exists home_links (
  id serial primary key,
  title text not null,
  description text,
  url text,
  sort int not null default 0
);

create table if not exists kb_chunks (
  id bigserial primary key,
  source text not null,
  content text not null,
  embedding vector(768)
);
create index if not exists kb_chunks_embedding_idx on kb_chunks using hnsw (embedding vector_cosine_ops);

-- ---------- helpers ----------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function match_kb_chunks(query_embedding vector(768), match_count int default 5)
returns table (id bigint, source text, content text, similarity float)
language sql stable as $$
  select id, source, content, 1 - (embedding <=> query_embedding) as similarity
  from kb_chunks
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- ---------- row level security ----------
alter table profiles enable row level security;
alter table lessons enable row level security;
alter table resources enable row level security;
alter table progress enable row level security;
alter table questions enable row level security;
alter table home_links enable row level security;
alter table kb_chunks enable row level security;

drop policy if exists "profiles read own or admin" on profiles;
create policy "profiles read own or admin" on profiles for select using (id = auth.uid() or is_admin());

drop policy if exists "lessons read published" on lessons;
create policy "lessons read published" on lessons for select using (published or is_admin());
drop policy if exists "lessons admin write" on lessons;
create policy "lessons admin write" on lessons for all using (is_admin()) with check (is_admin());

drop policy if exists "resources read published" on resources;
create policy "resources read published" on resources for select
  using (exists (select 1 from lessons l where l.id = lesson_id and (l.published or is_admin())));
drop policy if exists "resources admin write" on resources;
create policy "resources admin write" on resources for all using (is_admin()) with check (is_admin());

drop policy if exists "progress read own or admin" on progress;
create policy "progress read own or admin" on progress for select using (user_id = auth.uid() or is_admin());
drop policy if exists "progress insert own" on progress;
create policy "progress insert own" on progress for insert with check (user_id = auth.uid());
drop policy if exists "progress update own" on progress;
create policy "progress update own" on progress for update using (user_id = auth.uid());

drop policy if exists "questions read own or admin" on questions;
create policy "questions read own or admin" on questions for select using (user_id = auth.uid() or is_admin());
drop policy if exists "questions insert own" on questions;
create policy "questions insert own" on questions for insert with check (user_id = auth.uid());

drop policy if exists "home links read" on home_links;
create policy "home links read" on home_links for select using (auth.uid() is not null);
drop policy if exists "home links admin write" on home_links;
create policy "home links admin write" on home_links for all using (is_admin()) with check (is_admin());

drop policy if exists "kb read" on kb_chunks;
create policy "kb read" on kb_chunks for select using (auth.uid() is not null);
-- kb_chunks is written only with the service role key (bypasses RLS).

-- ---------- private storage bucket for uploaded resource files ----------
insert into storage.buckets (id, name, public) values ('resources', 'resources', false)
on conflict (id) do nothing;
-- No storage policies on purpose: files are only reached through
-- /api/resources/[id]/download, which checks access and issues a short-lived signed URL.

-- =====================================================================
-- PART: 2/4 Starter content (lessons and dashboard tiles)
-- =====================================================================
-- Starter content. Everything here is editable from the admin dashboard.
insert into lessons (day, title, summary, task_title, task_body) values
(1, 'Claude Fundamentals', 'Where everything lives, which model to use for which job, and why long chats go off the rails. Then Claude using your computer for you. You finish with your setup done and a time audit of your week.', 'Finish your setup and your time audit', 'Pick your track (student, professional, business owner or creator). Then run the time audit of your week. The number you get is the baseline you measure everything against on Day 14.'),
(2, 'Your Context System', 'Build an organised folder system on your own computer so Claude knows who you are, how you work and what every project is about.', 'Build your context folder', 'Create the folders: about me, brand, one folder per project (each with its own CLAUDE.md) and templates. Fill in about-me first.'),
(3, 'Writing In Your Voice', 'Your own writing becomes a voice Skill, so every email, essay and post after this sounds like you wrote it on a good day.', 'Create your voice Skill', 'Collect three samples of your best writing and build your voice Skill. Test it on one real email or post.'),
(4, 'Claude For Design', 'Your style becomes a design system Skill. You build a carousel, a page and a slide deck that all look like they belong together.', 'Build your design system Skill', 'Create the design system Skill from your brand, then make one on-brand carousel with it.'),
(5, 'Content', 'Hooks, scripts and captions, plus how one idea becomes a week of posts.', 'Turn one idea into a week of posts', 'Write five hooks, then repurpose one idea into a script, a caption and a post.'),
(6, 'Your Tools, Data And Documents', 'Claude connected to your inbox, calendar and Drive. The long PDF you have been avoiding gets summarised, compared and turned into a chart.', 'Connect one tool and process one document', 'Connect your inbox, calendar or Drive. Then summarise one long document and turn the key numbers into a chart.'),
(7, 'Growth', 'Finding the right people, researching them and writing messages that mention what they actually do. Works for clients, job applications, networking or research.', 'Research five people and draft your messages', 'Pick five people who matter to your goal, research them and draft a message for each that mentions something specific.'),
(8, 'Claude Code Foundations', 'It looks intimidating for about ten minutes. You learn the two habits that make it easy: Claude interviews you before it starts, and shows you a plan before it touches a file.', 'Run an interview and approve a plan', 'Start a small project in Claude Code. Let it interview you, review the plan, then approve it.'),
(9, 'Anatomy Of An AI Agent', 'Every agent has the same seven parts. Once you can see them, agents become something you can design.', 'Map the parts of an agent for your own task', 'Pick a repeated task from your week and write down each of the seven parts of the agent that would do it.'),
(10, 'Build Your First Agent', 'You build a real agent for a real task from your own week. It only gets the access it needs, it asks before anything goes out, and it runs on a schedule.', 'Build and schedule your first agent', 'Build the agent, add its guardrails and approval step, then put it on a schedule.'),
(11, 'Creative Work With Claude Code', 'You edit a short video with captions and motion graphics in your own colours, without opening editing software.', 'Edit one short video', 'Edit a short clip with captions and motion graphics in your brand colours.'),
(12, 'Your Skills Library', 'Every task you repeat becomes a Skill, so Claude does it your way every time.', 'Turn three repeated tasks into Skills', 'List the tasks you repeat each week and build three of them as Skills with Skill Creator.'),
(13, 'Your Own Apps And Dashboards', 'You describe a tracker or a dashboard in plain English, and by the end of the lesson you are using it.', 'Build a dashboard you will use', 'Describe a tracker or dashboard you actually need and build it.'),
(14, 'Capstone And Scorecard', 'Finish your final project, then audit your week again and compare it with Day 1. You leave with your own number for the hours you got back, plus a certificate.', 'Finish your capstone and your scorecard', 'Complete your final project, re-run the time audit and record the hours you got back compared with Day 1.')
on conflict (day) do nothing;

insert into home_links (title, description, url, sort)
select * from (values
('Video editing dashboard', 'Edit your reels with Claude: walkthrough, guide and skill.', 'https://edit.aisavvyfounders.com/', 1),
('Email strategist', 'The finished agent that audits your emails.', 'https://email-strategist.aisavvyfounders.com/', 2),
('Cohort tracker', 'Your weekly tasks, submissions and cohort resources.', '', 3),
('All 70+ SOPs', 'The full guide library, mapped to each day.', '', 4)
) as v(title, description, url, sort)
where not exists (select 1 from home_links);

-- =====================================================================
-- PART: 3/4 Calendar (start date settings and events)
-- =====================================================================
-- Calendar: course start date + extra events (live calls, Q&A, deadlines).
create table if not exists settings (
  key text primary key,
  value text
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  event_time text,
  description text,
  url text,
  created_at timestamptz not null default now()
);
create index if not exists events_date_idx on events(event_date);

alter table settings enable row level security;
alter table events enable row level security;

drop policy if exists "settings read" on settings;
create policy "settings read" on settings for select using (auth.uid() is not null);
drop policy if exists "settings admin write" on settings;
create policy "settings admin write" on settings for all using (is_admin()) with check (is_admin());
drop policy if exists "events read" on events;
create policy "events read" on events for select using (auth.uid() is not null);
drop policy if exists "events admin write" on events;
create policy "events admin write" on events for all using (is_admin()) with check (is_admin());

-- =====================================================================
-- PART: 4/4 Drip unlock
-- =====================================================================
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
