// apps/api/src/middleware/errorHandler.js
import * as Sentry from "@sentry/node";
import { ZodError } from "zod";
import { HttpError } from "../lib/HttpError.js";

// Every error becomes { error: "errors.someKey" } so the clients can translate it.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const code = typeof issue?.message === "string" && issue.message.startsWith("errors.") ? issue.message : "errors.generic";
    return res.status(400).json({ error: code, field: issue?.path?.join(".") || undefined });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.code, field: err.field });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "errors.generic" });

  // Unexpected: log it, and report it when Sentry is set up (SENTRY_DSN)
  console.error(err);
  Sentry.captureException(err, { user: req.user ? { id: String(req.user._id) } : undefined, tags: { route: req.route?.path ?? "unknown", method: req.method } });
  res.status(500).json({ error: "errors.generic" });
}

export const notFound = (req, res) => res.status(404).json({ error: "errors.generic" });
