/** Зберігання результатів POST за Idempotency-Key (переживає рестарт сервера). */
class IdempotencyRepository {
  constructor(db) {
    this.db = db;
  }
  find(key) {
    return this.db.prepare("SELECT * FROM idempotency_keys WHERE key = ?").get(key);
  }
  save(key, requestHash, status, body) {
    this.db.prepare(
      "INSERT OR IGNORE INTO idempotency_keys (key,request_hash,status,body,created_at) VALUES (?,?,?,?,?)"
    ).run(key, requestHash, status, JSON.stringify(body), new Date().toISOString());
  }
}
module.exports = { IdempotencyRepository };
