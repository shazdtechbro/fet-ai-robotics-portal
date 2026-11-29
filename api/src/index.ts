import { handle } from "hono/aws-lambda";
import { app } from "./app.js";

/** AWS Lambda entry (Function URL / payload v2). */
export const handler = handle(app);
