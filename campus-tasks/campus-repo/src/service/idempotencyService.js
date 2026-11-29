const crypto = require("crypto");
const { AppError } = require("../domain/errors");

const hashPayload = (obj) => crypto.createHash("sha256").update(JSON.stringify(obj ?? {})).digest("hex");

/**
 * Практична 5: виконує дію рівно один раз на Idempotency-Key.
 * Повтор з тим самим ключем і тим самим тілом → той самий результат (без дубля).
 * Той самий ключ з іншим тілом → 422 IDEMPOTENCY_KEY_REUSED.
 * Ключі розділені по користувачах (префікс у викликаючому коді), тож чужий ключ відтворити неможливо.
 */
class IdempotencyService {
  constructor(repo) {
    this.repo = repo;
  }
  run(key, payload, action) {
    const hash = hashPayload(payload);
    const existing = this.repo.find(key);
    if (existing) {
      if (existing.request_hash !== hash) {
        throw new AppError(422, "IdempotencyError", "IDEMPOTENCY_KEY_REUSED",
          "Idempotency-Key was already used with a different payload");
      }
      return { status: existing.status, body: JSON.parse(existing.body), replayed: true };
    }
    const result = action();
    // перша й повторна відповіді мають бути ідентичними: зберігаємо й повертаємо «плоский» JSON
    const body = JSON.parse(JSON.stringify(result.body));
    this.repo.save(key, hash, result.status, body);
    return { status: result.status, body, replayed: false };
  }
}
module.exports = { IdempotencyService, hashPayload };
