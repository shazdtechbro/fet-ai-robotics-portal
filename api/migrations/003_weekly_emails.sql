-- Weekly emails: what kind of email each log row is, and which week it was for.
alter table emails add column if not exists kind text not null default 'manual' check (kind in ('manual', 'weekly'));
alter table emails add column if not exists week int;
create index if not exists emails_weekly on emails (cohort_id, week) where kind = 'weekly';

-- Weekly emails are on by default; admins can switch them off.
insert into settings (key, value) values ('weekly_emails', '{"enabled": true}') on conflict (key) do nothing;
