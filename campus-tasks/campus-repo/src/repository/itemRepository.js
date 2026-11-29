/** Практична 1: простий репозиторій таблиці items(id, name). */
class ItemRepository {
  constructor(db) {
    this.db = db;
  }
  list() {
    return this.db.prepare("SELECT id, name FROM items ORDER BY id").all();
  }
}
module.exports = { ItemRepository };
