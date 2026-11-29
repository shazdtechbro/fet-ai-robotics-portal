-- Multiple and concurrent cohorts.
-- No dates are invented: admins create cohorts and set each start date.
-- Only if data already exists is it attached to a "Cohort 1" with no start date, for an admin to schedule.

create table if not exists cohorts (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  start_date     date,             -- set by an admin; null = not scheduled yet
  weeks          int not null default 8 check (weeks between 1 and 52),
  enrolment_open boolean not null default true,
  code           text not null unique,
  archived       boolean not null default false,
  created_at     timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from users where role = 'student') or exists (select 1 from weeks) or exists (select 1 from trivia) then
    insert into cohorts (id, name, start_date, enrolment_open, code)
    values ('00000000-0000-4000-8000-000000000001', 'Cohort 1', null, false, 'COHORT1')
    on conflict (id) do nothing;
  end if;
end $$;

-- Students belong to one cohort at a time (admins: null).
alter table users add column if not exists cohort_id uuid references cohorts(id) on delete set null;
update users set cohort_id = '00000000-0000-4000-8000-000000000001' where role = 'student' and cohort_id is null;

-- Per-cohort content
alter table weeks add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update weeks set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table weeks alter column cohort_id set not null;
alter table weeks drop constraint if exists weeks_pkey;
alter table weeks add primary key (cohort_id, week);

alter table trivia add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update trivia set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table trivia alter column cohort_id set not null;
alter table trivia drop constraint if exists trivia_pkey;
alter table trivia add primary key (cohort_id, week);

-- Per-cohort activity (a student who moves cohort keeps their old record)
alter table progress add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update progress set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table progress alter column cohort_id set not null;
alter table progress drop constraint if exists progress_pkey;
alter table progress add primary key (user_id, cohort_id, week);

alter table submissions add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update submissions set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table submissions alter column cohort_id set not null;
alter table submissions drop constraint if exists submissions_user_id_week_key;
create unique index if not exists submissions_user_cohort_week on submissions (user_id, cohort_id, week);

alter table trivia_attempts add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update trivia_attempts set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table trivia_attempts alter column cohort_id set not null;
drop index if exists trivia_attempts_user_week;
create index if not exists trivia_attempts_cohort_user_week on trivia_attempts (cohort_id, user_id, week);

alter table spotlights add column if not exists cohort_id uuid references cohorts(id) on delete cascade;
update spotlights set cohort_id = '00000000-0000-4000-8000-000000000001' where cohort_id is null;
alter table spotlights alter column cohort_id set not null;
alter table spotlights drop constraint if exists spotlights_pkey;
alter table spotlights add primary key (cohort_id, week, title);

alter table emails add column if not exists cohort_id uuid references cohorts(id) on delete set null;

-- Opportunity audience: empty = every cohort
alter table opportunities add column if not exists cohort_ids uuid[] not null default '{}';
