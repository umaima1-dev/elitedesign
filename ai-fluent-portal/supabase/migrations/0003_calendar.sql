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

create policy "settings read" on settings for select using (auth.uid() is not null);
create policy "settings admin write" on settings for all using (is_admin()) with check (is_admin());
create policy "events read" on events for select using (auth.uid() is not null);
create policy "events admin write" on events for all using (is_admin()) with check (is_admin());
