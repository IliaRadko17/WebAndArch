const fs = require("fs");
const os = require("os");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { openDb } = require("../src/db/db");

test("міграція: стара БД (до авторизації) оновлюється без втрати даних", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ct-")), "old.db");
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
    CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
      due_date TEXT, priority TEXT NOT NULL DEFAULT 'normal', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE submissions (id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      student_name TEXT NOT NULL, content TEXT NOT NULL, grade INTEGER, created_at TEXT NOT NULL);
    CREATE TABLE idempotency_keys (key TEXT PRIMARY KEY, request_hash TEXT NOT NULL, status INTEGER NOT NULL,
      body TEXT NOT NULL, created_at TEXT NOT NULL);
    INSERT INTO tasks VALUES ('t-old', 'Old task', '', NULL, 'normal', '2026-01-01', '2026-01-01');
    INSERT INTO submissions VALUES ('s-old', 't-old', 'Max', 'old answer', NULL, '2026-01-01');
  `);
  old.close();

  const db = openDb(file);
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  expect(cols("tasks")).toContain("author_id");
  expect(cols("submissions")).toEqual(expect.arrayContaining(["student_id", "feedback", "graded_at", "graded_by"]));
  expect(db.prepare("SELECT title FROM tasks WHERE id = 't-old'").get().title).toBe("Old task");
  expect(db.prepare("SELECT content FROM submissions WHERE id = 's-old'").get().content).toBe("old answer");
  db.close();

  expect(() => openDb(file).close()).not.toThrow(); // повторне відкриття ідемпотентне
});
