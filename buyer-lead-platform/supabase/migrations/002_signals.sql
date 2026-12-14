-- Demand signals: anonymous, aggregate-style buyer requirements read from public pages.
-- They carry NO personal data (no name, phone or email) and are never exported as leads.
alter table sources add column if not exists scrape_allowed boolean not null default false;
alter table sources add column if not exists scrape_note text;

create table if not exists demand_signals (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  source_domain text not null,
  market_country text,
  area text,
  property_type text,
  bedrooms int,
  budget_min numeric,
  budget_max numeric,
  currency text,
  timeline text,
  title text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists demand_signals_seen on demand_signals (last_seen_at desc);
alter table demand_signals enable row level security;

-- Starter rows. Both stay unapproved: an admin must record the review before anything runs.
insert into sources (name, domain, kind, approved, active, scrape_allowed, terms_url, approval_note, scrape_note) values
 ('PropertyConnect (UAE)', 'propertyconnect.ae', 'website', false, true, false, 'https://propertyconnect.ae/terms',
  null, 'Public "Live buyer requirements" pages are anonymous (area, budget, bedrooms, timeline). robots.txt allows them. Contact is only through verified membership, so these are demand signals, not leads.'),
 ('BuyersList (AU)', 'buyerslist.com.au', 'website', false, false, false, 'https://www.buyerslist.com.au/terms',
  null, 'DO NOT SCRAPE. End User Agreement clause 13(d) prohibits scraping and harvesting; the platform is agents-only and buyer profiles are anonymised. Use a partnership or an agent account instead.')
on conflict (domain) do nothing;
