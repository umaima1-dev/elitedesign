-- Buyer Lead Platform schema. Run in the Supabase SQL editor (or `supabase db push`).
-- Row level security is ON with no policies: only the server (service role key) can read or write.
create extension if not exists pgcrypto;

create table if not exists staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null check (role in ('admin','reviewer')),
  created_at timestamptz not null default now()
);

create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  domain text not null unique,
  kind text not null check (kind in ('website','forum','social','manual')),
  approved boolean not null default false,
  approved_by text,
  approved_at timestamptz,
  approval_note text,
  terms_url text,
  export_reference boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists targets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text not null check (region in ('UAE','GCC','UK','US','AU','CROSS')),
  queries text[] not null default '{}',
  active boolean not null default true,
  last_collected_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists raw_posts (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  source_domain text not null,
  title text,
  content text not null default '',
  published_at timestamptz,
  provider text,
  status text not null default 'new' check (status in ('new','done','dropped')),
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists raw_posts_status_idx on raw_posts(status, created_at);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  origin text not null check (origin in ('web','form','import')),
  source_platform text not null,
  source_url text,
  source_date timestamptz,
  buyer_name text,
  phone_e164 text,
  email text,
  phone_hash text,
  email_hash text,
  contact_country text,
  cross_border boolean not null default false,
  market_country text,
  market_city text,
  region text,
  property_type text,
  budget_min numeric,
  budget_max numeric,
  currency text,
  timeline text,
  summary text not null default '',
  language text,
  text_norm text not null default '',
  score int not null,
  score_breakdown jsonb not null,
  status text not null check (status in ('qualified','review','rejected')),
  reason text,
  consent jsonb not null,
  engine text,
  raw_post_id uuid references raw_posts(id) on delete set null,
  decision text check (decision in ('approved','rejected')),
  decision_by text,
  decision_at timestamptz,
  decision_note text,
  exported_at timestamptz,
  export_id uuid
);
create index if not exists leads_status_idx on leads(status, created_at desc);
create index if not exists leads_phone_hash_idx on leads(phone_hash) where phone_hash is not null;
create index if not exists leads_email_hash_idx on leads(email_hash) where email_hash is not null;

create table if not exists exports (
  id uuid primary key default gen_random_uuid(),
  created_by text not null,
  format text not null,
  row_count int not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  entity text not null,
  entity_id text,
  meta jsonb
);

create table if not exists suppressions (
  hash text primary key,
  kind text not null check (kind in ('phone','email')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists provider_usage (
  month text not null,
  provider text not null,
  calls int not null default 0,
  primary key (month, provider)
);

create or replace function increment_usage(p_month text, p_provider text, p_n int)
returns void language sql as $$
  insert into provider_usage(month, provider, calls) values (p_month, p_provider, p_n)
  on conflict (month, provider) do update set calls = provider_usage.calls + excluded.calls;
$$;

alter table staff enable row level security;
alter table sources enable row level security;
alter table targets enable row level security;
alter table raw_posts enable row level security;
alter table leads enable row level security;
alter table exports enable row level security;
alter table audit_log enable row level security;
alter table suppressions enable row level security;
alter table provider_usage enable row level security;

insert into targets (name, region, queries) values
 ('UAE buyers', 'UAE', array['looking to buy villa in Dubai budget','want to buy apartment in Abu Dhabi','interested in buying property in Sharjah','looking to buy townhouse in Dubai']),
 ('GCC buyers', 'GCC', array['looking to buy apartment in Riyadh','want to buy villa in Doha','looking to buy property in Muscat','want to buy flat in Kuwait or Bahrain']),
 ('UK buyers', 'UK', array['looking to buy a house in London budget','want to buy flat in Manchester','first time buyer looking to buy property in UK']),
 ('US buyers', 'US', array['looking to buy a house in Florida budget','want to buy condo in Texas','investor looking to buy property in California']),
 ('Australia buyers', 'AU', array['looking to buy house in Sydney budget','want to buy apartment in Melbourne','looking to buy property in Brisbane or Perth']),
 ('Cross-border buyers', 'CROSS', array['living abroad looking to buy property in Dubai','expat wants to buy apartment in UAE','overseas buyer looking to buy house in UK'])
on conflict do nothing;
