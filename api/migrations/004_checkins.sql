-- Automated check-in emails every few days (messages and schedule are editable by admins).
alter table emails drop constraint if exists emails_kind_check;
alter table emails add constraint emails_kind_check check (kind in ('manual', 'weekly', 'checkin'));
alter table emails add column if not exists sent_on date;
create index if not exists emails_checkin on emails (cohort_id, sent_on) where kind = 'checkin';
