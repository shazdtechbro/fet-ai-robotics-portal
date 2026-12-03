-- Backfill the initial portal setup only when both the account and its cohort are
-- unambiguous. For other setups, choose the cohort in the Admins console.
with only_admin as (
  select id from users where role = 'admin' and (select count(*) from users where role = 'admin') = 1
), eligible_cohorts as (
  select id from cohorts
  where not archived and (start_date is null or start_date + weeks * 7 > current_date)
), only_cohort as (
  select id from eligible_cohorts where (select count(*) from eligible_cohorts) = 1
)
update users u set cohort_id = c.id
from only_admin a cross join only_cohort c
where u.id = a.id and u.cohort_id is null;
