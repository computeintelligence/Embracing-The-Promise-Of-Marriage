-- Database schema for "Embracing the Promise of Marriage".
--
-- Applied on every boot by db.js, and by scripts/setup-supabase.mjs when the app
-- is pointed at Supabase (SUPABASE_DB_URL). Every statement is idempotent, so it
-- is safe to run against a brand new project or an existing database.

create table if not exists chapters (
  id serial primary key,
  position int not null,
  title text not null,
  page int not null
);
create unique index if not exists chapters_position_key on chapters (position);

-- Blog articles. `content` holds the complete article document so the site can
-- serve every article from the backend; the modules in content/posts remain the
-- seed source and the fallback when the backend cannot be reached.
create table if not exists posts (
  id serial primary key,
  chapter int not null,
  title text not null,
  excerpt text not null,
  color_from text not null,
  color_to text not null
);
alter table posts add column if not exists slug text;
alter table posts add column if not exists content jsonb;
alter table posts add column if not exists read_minutes int;
alter table posts add column if not exists word_count int;
alter table posts add column if not exists updated_at timestamptz not null default now();
create unique index if not exists posts_slug_key on posts (slug);

create table if not exists formats (
  code text primary key,
  name text not null,
  price_cents int not null,
  note text not null default '',
  currency text not null default 'ZAR'
);

create table if not exists orders (
  id serial primary key,
  order_number text unique not null,
  name text not null,
  email text not null,
  format_code text not null references formats(code),
  quantity int not null,
  unit_price_cents int not null,
  total_cents int not null,
  note text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id serial primary key,
  name text not null,
  email text not null,
  subject text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists subscribers (
  id serial primary key,
  email text unique not null,
  created_at timestamptz not null default now()
);

-- The site reaches the database over a server-side connection only and never
-- ships an anon key to the browser. Row level security with no policies keeps
-- Supabase's public REST API from reading or writing any of these tables.
alter table chapters enable row level security;
alter table posts enable row level security;
alter table formats enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
alter table subscribers enable row level security;
