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

create policy "profiles read own or admin" on profiles for select using (id = auth.uid() or is_admin());

create policy "lessons read published" on lessons for select using (published or is_admin());
create policy "lessons admin write" on lessons for all using (is_admin()) with check (is_admin());

create policy "resources read published" on resources for select
  using (exists (select 1 from lessons l where l.id = lesson_id and (l.published or is_admin())));
create policy "resources admin write" on resources for all using (is_admin()) with check (is_admin());

create policy "progress read own or admin" on progress for select using (user_id = auth.uid() or is_admin());
create policy "progress insert own" on progress for insert with check (user_id = auth.uid());
create policy "progress update own" on progress for update using (user_id = auth.uid());

create policy "questions read own or admin" on questions for select using (user_id = auth.uid() or is_admin());
create policy "questions insert own" on questions for insert with check (user_id = auth.uid());

create policy "home links read" on home_links for select using (auth.uid() is not null);
create policy "home links admin write" on home_links for all using (is_admin()) with check (is_admin());

create policy "kb read" on kb_chunks for select using (auth.uid() is not null);
-- kb_chunks is written only with the service role key (bypasses RLS).

-- ---------- private storage bucket for uploaded resource files ----------
insert into storage.buckets (id, name, public) values ('resources', 'resources', false)
on conflict (id) do nothing;
-- No storage policies on purpose: files are only reached through
-- /api/resources/[id]/download, which checks access and issues a short-lived signed URL.
