const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

/** Відкриває SQLite (файл або ':memory:'), створює схему та виконує міграції. */
function openDb(file = process.env.DB_PATH || path.join(__dirname, "../../data/app.db")) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      role          TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id          TEXT PRIMARY KEY,
      title       TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      due_date    TEXT,
      priority    TEXT NOT NULL DEFAULT 'normal',
      author_id   TEXT REFERENCES users(id),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS submissions (
      id           TEXT PRIMARY KEY,
      task_id      TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      student_id   TEXT REFERENCES users(id),
      student_name TEXT NOT NULL,
      content      TEXT NOT NULL,
      grade        INTEGER,
      feedback     TEXT,
      graded_at    TEXT,
      graded_by    TEXT REFERENCES users(id),
      created_at   TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key          TEXT PRIMARY KEY,
      request_hash TEXT NOT NULL,
      status       INTEGER NOT NULL,
      body         TEXT NOT NULL,
      created_at   TEXT NOT NULL
    );
  `);
  migrate(db);
  seed(db);
  return db;
}

/**
 * Міграція зі старої схеми (до авторизації): додає відсутні колонки.
 * Ідемпотентна — безпечна для нової й для старої БД.
 */
function migrate(db) {
  const addColumn = (table, column, ddl) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  };
  addColumn("tasks", "author_id", "TEXT REFERENCES users(id)");
  addColumn("submissions", "student_id", "TEXT REFERENCES users(id)");
  addColumn("submissions", "feedback", "TEXT");
  addColumn("submissions", "graded_at", "TEXT");
  addColumn("submissions", "graded_by", "TEXT REFERENCES users(id)");
}

/** Тестові рядки для Практичної 1 (таблиця items). */
function seed(db) {
  const { c } = db.prepare("SELECT COUNT(*) AS c FROM items").get();
  if (c === 0) {
    const ins = db.prepare("INSERT INTO items (name) VALUES (?)");
    ["Web Programming", "Databases", "Software Architecture", "DevOps"].forEach((n) => ins.run(n));
  }
}

module.exports = { openDb };
