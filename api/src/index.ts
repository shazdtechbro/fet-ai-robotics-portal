import { handle } from "hono/aws-lambda";
import { app } from "./app.js";
import { runWeeklyDigest } from "./jobs/weekly.js";
import { runCheckins, runDaily } from "./jobs/checkins.js";

const http = handle(app);

/**
 * AWS Lambda entry.
 * - HTTP requests (Function URL) go to the API.
 * - The daily EventBridge schedule invokes it with {"job":"daily"}:
 *   Mondays send the weekly email, other days send check-ins on the configured interval.
 *   ("weekly-digest" and "checkins" can also be invoked on their own.)
 */
export const handler = async (event: unknown, context: unknown) => {
  const job = event && typeof event === "object" ? (event as { job?: string }).job : undefined;
  if (job === "daily" || job === "weekly-digest" || job === "checkins") {
    const r = job === "daily" ? await runDaily() : job === "weekly-digest" ? await runWeeklyDigest() : await runCheckins();
    console.log(job, JSON.stringify(r));
    return r;
  }
  return http(event as Parameters<typeof http>[0], context as Parameters<typeof http>[1]);
};
