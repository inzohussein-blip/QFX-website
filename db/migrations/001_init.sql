-- =====================================================================
-- QFX — مخطط قاعدة البيانات على Postgres (Railway)
-- بدون Supabase: لا auth.users ولا RLS — الصلاحيات تُفحص في كود الخادم فقط،
-- وقاعدة البيانات لا تُكشف للمتصفح إطلاقاً (اتصال داخلي من الموقع والبوت).
-- =====================================================================

create extension if not exists pgcrypto;

create type user_role        as enum ('admin', 'editor', 'viewer');
create type signal_direction as enum ('BUY', 'SELL');
create type signal_status    as enum ('pending', 'open', 'tp_hit', 'sl_hit', 'closed', 'cancelled');
create type signal_source    as enum ('admin', 'telegram', 'tradingview', 'mt5', 'strategy');
create type asset_class      as enum ('forex', 'gold', 'oil', 'indices', 'crypto');
create type news_kind        as enum ('news', 'analysis', 'calendar', 'announcement');
create type impact_level     as enum ('low', 'medium', 'high');
create type lead_status      as enum ('new', 'contacted', 'registered', 'verified', 'funded', 'rejected');
create type post_status      as enum ('draft', 'pending', 'scheduled', 'publishing', 'published', 'partial', 'failed', 'rejected', 'filtered', 'duplicate');
create type post_kind        as enum ('manual', 'news', 'agenda', 'event_alert', 'event_result', 'tradingview', 'signal', 'greeting', 'weekly', 'outlook', 'price_alert', 'mt5');
create type article_status   as enum ('draft', 'published', 'archived');

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- =====================================================================
-- profiles: فريق لوحة التحكم فقط (مدير/محرر/مشاهد) — دخول بالبريد وكلمة المرور + رمز التحقق
-- =====================================================================
create table profiles (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name         text,
  telegram_username text,
  role              user_role not null default 'viewer',
  password_hash     text not null,
  -- يزيد عند تغيير كلمة المرور أو تعطيل الحساب: يُبطل كل الجلسات القديمة
  session_version   int not null default 1,
  totp_secret       text,
  totp_enabled      boolean not null default false,
  disabled          boolean not null default false,
  last_login_at     timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger profiles_updated_at before update on profiles for each row execute function set_updated_at();

-- =====================================================================
-- leads: العملاء — رقم ثابت (QFX-xxxxx) + هاتف/بريد، خطة مجانية أو مدفوعة (تُفعّل يدوياً من اللوحة)
-- جلسة العميل = رمز سري يُحفظ على جهازه (client_devices)؛ نخزّن بصمته (sha256) فقط
-- =====================================================================
create sequence client_no start 10001;
create table leads (
  id                uuid primary key default gen_random_uuid(),
  public_id         text not null unique default ('QFX-' || nextval('client_no')::text),
  full_name         text not null check (char_length(full_name) between 2 and 120),
  email             text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone             text,
  telegram_username text,
  broker            text,
  broker_account_id text,
  status            lead_status not null default 'new',
  plan              text not null default 'free' check (plan in ('free', 'paid')),
  paid_until        timestamptz,
  topics            text[] not null default '{signals,event_alert,gold,forex}',
  watchlist         text[] not null default '{}',
  referral_source   text,
  notes             text,
  -- استعادة الوصول من جهاز جديد: رمز بالبريد أو رابط لمرة واحدة من اللوحة (بصمة فقط)
  recovery_hash     text,
  recovery_expires  timestamptz,
  recovery_tries    int not null default 0,
  last_seen_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint leads_contact check (email is not null or phone is not null or telegram_username is not null)
);
create unique index leads_email_uq on leads (lower(email)) where email is not null;
create unique index leads_phone_uq on leads (phone) where phone is not null;
create index leads_status_idx on leads (status, created_at desc);
create index leads_plan_idx on leads (plan) where plan = 'paid';
create trigger leads_updated_at before update on leads for each row execute function set_updated_at();

-- أجهزة العميل (جوال/كمبيوتر) — كل جهاز له رمزه، ويمكن إلغاء أي جهاز من اللوحة
create table client_devices (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references leads (id) on delete cascade,
  token_hash   text not null unique,
  user_agent   text,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index client_devices_client_idx on client_devices (client_id);

-- =====================================================================
-- signals: التوصيات (access: free للجميع وقناة تيليجرام، paid لعملاء الخطة المدفوعة فقط)
-- =====================================================================
create table signals (
  id                  uuid primary key default gen_random_uuid(),
  symbol              text not null check (char_length(symbol) between 3 and 20),
  asset_class         asset_class not null default 'forex',
  direction           signal_direction not null,
  entry_price         numeric(18, 6) not null check (entry_price > 0),
  stop_loss           numeric(18, 6),
  take_profit_1       numeric(18, 6),
  take_profit_2       numeric(18, 6),
  take_profit_3       numeric(18, 6),
  status              signal_status not null default 'open',
  result_pips         numeric(12, 1),
  notes               text,
  source              signal_source not null default 'admin',
  access              text not null default 'free' check (access in ('free', 'paid')),
  telegram_message_id bigint,
  external_ref        text unique,
  strategy            text,
  meta                jsonb,
  opened_at           timestamptz default now(),
  closed_at           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index signals_created_at_idx on signals (created_at desc);
create index signals_status_idx on signals (status);
create index signals_strategy_idx on signals (strategy) where strategy is not null;
create trigger signals_updated_at before update on signals for each row execute function set_updated_at();

create view signal_stats as
select
  count(*)::int as total,
  count(*) filter (where status in ('pending', 'open'))::int as open,
  count(*) filter (where status in ('tp_hit', 'sl_hit', 'closed'))::int as closed,
  count(*) filter (where status = 'tp_hit' or (status = 'closed' and result_pips > 0))::int as wins,
  count(*) filter (where status = 'sl_hit' or (status = 'closed' and result_pips < 0))::int as losses,
  round(100.0 * count(*) filter (where status = 'tp_hit' or (status = 'closed' and result_pips > 0))
    / nullif(count(*) filter (where status in ('tp_hit', 'sl_hit') or (status = 'closed' and result_pips <> 0)), 0), 1) as win_rate,
  coalesce(sum(result_pips), 0)::numeric(14, 1) as total_pips
from signals
where status <> 'cancelled' and access = 'free';

-- =====================================================================
-- news: الأخبار والمفكرة الاقتصادية
-- =====================================================================
create table news (
  id                    uuid primary key default gen_random_uuid(),
  kind                  news_kind not null default 'news',
  asset_class           asset_class,
  title                 text not null check (char_length(title) between 2 and 300),
  body                  text,
  impact                impact_level,
  currency              text,
  source                text,
  source_url            text,
  external_id           text unique,
  event_time            timestamptz,
  published_to_telegram boolean not null default false,
  telegram_message_id   bigint,
  meta                  jsonb,
  created_at            timestamptz not null default now()
);
create index news_created_at_idx on news (created_at desc);
create index news_kind_idx on news (kind);
create index news_event_time_idx on news (event_time) where kind = 'calendar';

-- =====================================================================
-- comments: تعليقات العملاء على الأخبار والتوصيات
-- =====================================================================
create table comments (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references leads (id) on delete cascade,
  author_name text not null default 'عضو',
  news_id     uuid references news (id) on delete cascade,
  signal_id   uuid references signals (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  constraint comments_one_target check ((news_id is null) <> (signal_id is null))
);
create index comments_news_idx on comments (news_id, created_at);
create index comments_signal_idx on comments (signal_id, created_at);

-- =====================================================================
-- لوحة التحكم: الإعدادات، المنشورات، التنبيهات، السجل، المهام
-- =====================================================================
create table settings (
  key        text primary key check (key ~ '^[a-z0-9_.]{2,64}$'),
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles (id) on delete set null
);
create trigger settings_updated_at before update on settings for each row execute function set_updated_at();

create table posts (
  id            uuid primary key default gen_random_uuid(),
  kind          post_kind not null default 'manual',
  status        post_status not null default 'draft',
  title         text,
  body          text not null check (char_length(body) between 1 and 4000),
  format        text not null default 'markup' check (format in ('markup', 'html')),
  reply_to      uuid references posts (id) on delete set null,
  photo_url     text,
  source        text,
  source_url    text,
  external_id   text unique,
  fingerprint   jsonb,
  categories    text[] not null default '{}',
  score         int check (score between 0 and 100),
  reason        text,
  disclaimer    boolean not null default false,
  scheduled_at  timestamptz,
  published_at  timestamptz,
  results       jsonb not null default '[]',
  views         int,
  created_by    uuid references profiles (id) on delete set null,
  approved_by   uuid references profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index posts_created_idx on posts (created_at desc);
create index posts_status_idx on posts (status, created_at desc);
create index posts_due_idx on posts (scheduled_at) where status = 'scheduled';
create trigger posts_updated_at before update on posts for each row execute function set_updated_at();

create table price_alerts (
  id              uuid primary key default gen_random_uuid(),
  symbol          text not null check (symbol ~ '^[A-Z0-9]{3,12}$'),
  direction       text not null check (direction in ('above', 'below')),
  price           numeric(18, 6) not null check (price > 0),
  note            text,
  repeat          boolean not null default false,
  cooldown_min    int not null default 60 check (cooldown_min between 5 and 10080),
  active          boolean not null default true,
  last_price      numeric(18, 6),
  last_checked_at timestamptz,
  triggered_at    timestamptz,
  trigger_count   int not null default 0,
  created_by      uuid references profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);

create table audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references profiles (id) on delete set null,
  actor_email text,
  action      text not null,
  target      text,
  details     jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);
create index audit_log_created_idx on audit_log (created_at desc);

create table task_runs (
  task        text primary key,
  last_run_at timestamptz,
  ok          boolean,
  error       text,
  result      jsonb,
  runs        int not null default 0,
  failures    int not null default 0
);

-- إشعارات المتصفح: أجهزة الفريق (profile_id) أو أجهزة العملاء (client_id)
create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles (id) on delete cascade,
  client_id  uuid references leads (id) on delete cascade,
  scope      text not null default 'staff' check (scope in ('staff', 'member')),
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  constraint push_owner check ((profile_id is null) <> (client_id is null))
);
create index push_client_idx on push_subscriptions (client_id) where client_id is not null;

create table backtests (
  id          uuid primary key default gen_random_uuid(),
  strategy    text not null,
  symbol      text not null,
  timeframe   text not null,
  params      jsonb not null default '{}',
  stats       jsonb not null,
  trades      jsonb not null default '[]',
  equity      jsonb not null default '[]',
  created_by  uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table articles (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (char_length(slug) between 2 and 120 and slug !~ '[[:space:]/?#%\\]'),
  title           text not null check (char_length(title) between 3 and 200),
  excerpt         text check (excerpt is null or char_length(excerpt) <= 400),
  body_html       text not null default '' check (char_length(body_html) <= 200000),
  cover_url       text,
  category        text not null default 'تعليم' check (char_length(category) between 2 and 40),
  tags            text[] not null default '{}',
  status          article_status not null default 'draft',
  featured        boolean not null default false,
  seo_title       text check (seo_title is null or char_length(seo_title) <= 120),
  seo_description text check (seo_description is null or char_length(seo_description) <= 300),
  reading_minutes int not null default 1 check (reading_minutes between 1 and 120),
  author_id       uuid references profiles (id) on delete set null,
  author_name     text,
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index articles_published_idx on articles (status, published_at desc);
create trigger articles_updated_at before update on articles for each row execute function set_updated_at();

create table tracked_links (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  kind        text not null default 'go' check (kind in ('go', 'ref')),
  target_url  text not null check (char_length(target_url) between 1 and 1000),
  label       text not null default '' check (char_length(label) <= 120),
  channel     text not null default 'other' check (char_length(channel) <= 40),
  active      boolean not null default true,
  created_by  uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table link_clicks (
  id         bigint generated always as identity primary key,
  link_id    uuid not null references tracked_links (id) on delete cascade,
  country    text check (char_length(country) <= 2),
  device     text check (device in ('mobile', 'desktop', 'bot')),
  referrer   text check (char_length(referrer) <= 120),
  created_at timestamptz not null default now()
);
create index link_clicks_link_idx on link_clicks (link_id, created_at desc);
create index link_clicks_created_idx on link_clicks (created_at);

-- تنبيهات أسعار العملاء (إشعار على أجهزتهم)، حد 10 نشطة لكل عميل
create table member_alerts (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references leads (id) on delete cascade,
  symbol       text not null check (symbol ~ '^[A-Z0-9]{3,12}$'),
  direction    text not null check (direction in ('above', 'below')),
  price        numeric not null check (price > 0),
  active       boolean not null default true,
  triggered_at timestamptz,
  created_at   timestamptz not null default now()
);
create index member_alerts_active_idx on member_alerts (symbol) where active;
create index member_alerts_client_idx on member_alerts (client_id, created_at desc);

create or replace function member_alerts_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from member_alerts where client_id = new.client_id and active) >= 10 then
    raise exception 'الحد الأقصى 10 تنبيهات نشطة';
  end if;
  return new;
end $$;
create trigger member_alerts_limit before insert on member_alerts for each row execute function member_alerts_limit();

-- منع إغراق التعليقات: 10 في الدقيقة لكل عميل
create or replace function comments_rate_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from comments c where c.author_id = new.author_id and c.created_at > now() - interval '1 minute') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger comments_rate_limit before insert on comments for each row execute function comments_rate_limit();
