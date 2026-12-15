-- Property listings read from public pages (inventory, not leads). No phone numbers or emails are stored.
create table if not exists listings (
  id text primary key,
  source text not null,
  url text not null,
  title text not null,
  price numeric,
  currency text,
  beds int,
  baths int,
  area_sqft numeric,
  location text,
  images jsonb not null default '[]'::jsonb,
  description text,
  country text not null,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  active boolean not null default true
);
create index if not exists listings_filter on listings (active, source, country, price);
create index if not exists listings_seen on listings (last_seen desc);

create table if not exists scrape_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  ok boolean not null,
  fetched int not null default 0,
  saved int not null default 0,
  error text
);
create index if not exists scrape_runs_source on scrape_runs (source, started_at desc);

alter table listings enable row level security;
alter table scrape_runs enable row level security;
