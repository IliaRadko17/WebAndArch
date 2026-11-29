/** Доменна/прикладна помилка з HTTP-статусом та машинозчитуваним кодом. */
class AppError extends Error {
  constructor(status, error, code, message, details = null) {
    super(message || code);
    this.status = status;
    this.error = error; // напр. "ValidationError"
    this.code = code; // напр. "TITLE_REQUIRED"
    this.details = details; // [{ field, message }]
  }
}

const validationError = (code, details) =>
  new AppError(400, "ValidationError", code, "Validation failed", details);
const unauthorized = (code, message) => new AppError(401, "Unauthorized", code, message);
const forbidden = (code, message) => new AppError(403, "Forbidden", code, message);
const notFound = (code, message) => new AppError(404, "NotFound", code, message);
const conflict = (code, message) => new AppError(409, "Conflict", code, message);

module.exports = { AppError, validationError, unauthorized, forbidden, notFound, conflict };
