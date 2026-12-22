const errors = new Map([
  [400, ["BAD_REQUEST", "Invalid request."]],
  [404, ["NOT_FOUND", "Route not found."]],
  [413, ["TOO_LARGE", "Request body too large."]],
  [415, ["UNSUPPORTED_MEDIA", "Unsupported request encoding."]],
  [500, ["INTERNAL_ERROR", "Unexpected server error."]],
  [503, ["DATABASE_UNAVAILABLE", "Database unavailable."]],
]);
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = errors.has(err.status) ? err.status : 500;
  const [code, message] = errors.get(status);
  res
    .status(status)
    .json({ error: { code, message, details: [] }, requestId: req.id });
}
