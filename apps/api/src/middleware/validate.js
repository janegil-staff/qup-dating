// apps/api/src/middleware/validate.js
/** Parses req.body with a shared zod schema; the parsed value replaces req.body. */
export const validate = (schema) => (req, res, next) => {
  req.body = schema.parse(req.body ?? {});
  next();
};
