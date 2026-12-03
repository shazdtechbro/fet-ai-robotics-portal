import { q } from "../db.js";
import type { UserRow } from "../views.js";

// Membership, not administrative permissions, determines cohort email delivery.
export const COHORT_PARTICIPANTS_SQL = "select * from users where cohort_id = $1";
export const cohortParticipants = (cohortId: string) => q<UserRow>(COHORT_PARTICIPANTS_SQL, [cohortId]);
