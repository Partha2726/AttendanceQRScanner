-- Everything is reached through the app's server. The public API roles get nothing.

create table public.staff (
  email      text primary key check (email = lower(btrim(email)) and email <> ''),
  role       text not null check (role in ('ADMIN', 'OC')),
  added_by   text,
  created_at timestamptz not null default now()
);

create table public.participants (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (btrim(name) <> ''),
  reg_number   text not null unique check (reg_number = upper(btrim(reg_number)) and reg_number <> ''),
  email        text not null check (email = lower(btrim(email)) and email <> ''),
  qr_token     uuid not null unique default gen_random_uuid(),
  email_status text not null default 'PENDING' check (email_status in ('PENDING', 'QUEUED', 'SENT', 'FAILED')),
  email_error  text,
  attempts     int not null default 0,
  claimed_at   timestamptz,
  sent_at      timestamptz,
  is_walk_in   boolean not null default false,
  created_at   timestamptz not null default now()
);
create index participants_email_idx on public.participants (email);
create index participants_status_idx on public.participants (email_status, is_walk_in desc, created_at);

create table public.rounds (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (btrim(name) <> ''),
  scheduled_time time,
  is_active      boolean not null default false,
  created_at     timestamptz not null default now()
);
create unique index rounds_one_active_idx on public.rounds (is_active) where is_active;
create unique index rounds_name_idx on public.rounds (lower(btrim(name)));

create table public.attendance_logs (
  id             bigint generated always as identity primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  round_id       uuid not null references public.rounds (id) on delete cascade,
  checked_in_at  timestamptz not null default clock_timestamp(),
  scanned_by     text not null,
  method         text not null check (method in ('SCAN', 'MANUAL', 'WALK_IN')),
  request_id     uuid,
  unique (participant_id, round_id)
);
create index attendance_logs_round_idx on public.attendance_logs (round_id, id desc);

-- One row per email Gmail accepted. No link to participants, and never cleared by a reset,
-- because Gmail's own daily count isn't cleared either.
create table public.email_sends (
  id      bigint generated always as identity primary key,
  sent_at timestamptz not null default clock_timestamp()
);
create index email_sends_time_idx on public.email_sends (sent_at);

create table public.support_queries (
  id           bigint generated always as identity primary key,
  email        text not null,
  name         text not null,
  category     text not null check (category in ('LOGISTICS', 'ATTENDANCE_ERROR', 'GENERAL')),
  message      text not null check (btrim(message) <> ''),
  status       text not null default 'OPEN' check (status in ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  response     text,
  responded_by text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index support_queries_email_idx on public.support_queries (email, id desc);

create table public.announcements (
  id         bigint generated always as identity primary key,
  message    text not null check (btrim(message) <> ''),
  sent_by    text not null,
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  endpoint   text primary key,
  email      text not null,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_email_idx on public.push_subscriptions (email);

-- Exactly one row: event details and the state of the email queue.
create table public.app_state (
  id             boolean primary key default true check (id),
  event_name     text not null default '',
  event_details  text not null default '',
  paused_reason  text,
  batch_id       uuid,
  batch_until    timestamptz
);
insert into public.app_state default values;

alter table public.staff              enable row level security;
alter table public.participants       enable row level security;
alter table public.rounds             enable row level security;
alter table public.attendance_logs    enable row level security;
alter table public.email_sends        enable row level security;
alter table public.support_queries    enable row level security;
alter table public.announcements      enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_state          enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
