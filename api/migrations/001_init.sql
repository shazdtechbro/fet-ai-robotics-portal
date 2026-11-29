-- AI & Robotics Bloc portal: initial schema
create extension if not exists pgcrypto;

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,                 -- stored lowercase
  name          text not null,
  password_hash text not null,
  whatsapp      text not null,
  department    text not null,
  level         text not null,
  avatar        text not null default 'initials',
  bio           text,
  role          text not null default 'student' check (role in ('student', 'admin')),
  created_at    timestamptz not null default now()
);

create table if not exists admin_invites (
  email      text primary key,
  created_at timestamptz not null default now()
);

create table if not exists password_resets (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- Week content is stored as the validated JSON document the admin uploads.
create table if not exists weeks (
  week       int primary key check (week between 1 and 8),
  content    jsonb not null,
  published  boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Trivia rounds: settings + questions (with answers; never sent to students before answering).
create table if not exists trivia (
  week       int primary key check (week between 1 and 8),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists progress (
  user_id          uuid not null references users(id) on delete cascade,
  week             int not null,
  readings_done    int[] not null default '{}',
  videos_done      int[] not null default '{}',
  assessment_score int,
  assessment_at    timestamptz,
  primary key (user_id, week)
);

create table if not exists submissions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  week         int not null,
  type         text not null,
  text         text,
  link         text,
  submitted_at timestamptz not null default now(),
  status       text not null default 'pending' check (status in ('pending', 'reviewed')),
  score        int check (score between 0 and 10),
  feedback     text,
  reviewed_at  timestamptz,
  unique (user_id, week)
);

-- One row per attempt. The server serves one question at a time and times each answer.
create table if not exists trivia_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  week        int not null,
  plan        jsonb not null,                -- [{ q: originalIndex, order: [optionIndexes] }]
  answers     jsonb not null default '[]',   -- [{ picked, correct, ms }]
  current     int not null default 0,
  served_at   timestamptz,                   -- when the current question was sent
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  correct     int not null default 0,
  total       int not null,
  time_ms     int not null default 0,
  points      int not null default 0
);
create index if not exists trivia_attempts_user_week on trivia_attempts (user_id, week);

create table if not exists opportunities (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  org         text not null,
  type        text not null,
  location    text not null,
  deadline    date,
  link        text not null,
  description text not null,
  tags        text[] not null default '{}',
  featured    boolean not null default false,
  posted_at   timestamptz not null default now()
);

create table if not exists saved_opportunities (
  user_id        uuid not null references users(id) on delete cascade,
  opportunity_id uuid not null references opportunities(id) on delete cascade,
  primary key (user_id, opportunity_id)
);

create table if not exists spotlights (
  week    int not null,
  title   text not null,
  user_id uuid not null references users(id) on delete cascade,
  reason  text not null,
  primary key (week, title)
);

create table if not exists emails (
  id         uuid primary key default gen_random_uuid(),
  subject    text not null,
  body       text not null,
  recipients uuid[] not null,
  sent       int not null default 0,
  failed     jsonb not null default '[]',
  sent_by    uuid references users(id) on delete set null,
  sent_at    timestamptz not null default now()
);

create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

create table if not exists schema_migrations (
  name       text primary key,
  applied_at timestamptz not null default now()
);
