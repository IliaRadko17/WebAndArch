const { Task } = require("../domain/Task");

const toTask = (r) =>
  r && new Task({ id: r.id, title: r.title, description: r.description, dueDate: r.due_date,
    priority: r.priority, authorId: r.author_id, authorName: r.author_name,
    createdAt: r.created_at, updatedAt: r.updated_at });

const SELECT = `SELECT t.*, u.name AS author_name FROM tasks t LEFT JOIN users u ON u.id = t.author_id`;

class TaskRepository {
  constructor(db) {
    this.db = db;
  }
  insert(t) {
    this.db.prepare(
      `INSERT INTO tasks (id,title,description,due_date,priority,author_id,created_at,updated_at)
       VALUES (@id,@title,@description,@dueDate,@priority,@authorId,@createdAt,@updatedAt)`
    ).run({ id: t.id, title: t.title, description: t.description, dueDate: t.dueDate ?? null,
      priority: t.priority, authorId: t.authorId ?? null, createdAt: t.createdAt, updatedAt: t.updatedAt });
    return t;
  }
  list() {
    return this.db.prepare(`${SELECT} ORDER BY t.created_at DESC, t.id`).all().map(toTask);
  }
  get(id) {
    return toTask(this.db.prepare(`${SELECT} WHERE t.id = ?`).get(id));
  }
  update(t) {
    this.db.prepare(
      `UPDATE tasks SET title=@title, description=@description, due_date=@dueDate,
       priority=@priority, updated_at=@updatedAt WHERE id=@id`
    ).run({ id: t.id, title: t.title, description: t.description, dueDate: t.dueDate ?? null,
      priority: t.priority, updatedAt: t.updatedAt });
    return t;
  }
  delete(id) {
    return this.db.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes > 0;
  }
}
module.exports = { TaskRepository };
