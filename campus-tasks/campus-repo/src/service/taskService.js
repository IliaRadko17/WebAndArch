const { randomUUID } = require("crypto");
const { Task } = require("../domain/Task");
const { notFound, forbidden } = require("../domain/errors");

const teacherOnly = (actor) => {
  if (!actor.isTeacher()) throw forbidden("TEACHER_ONLY", "Only teachers can manage tasks");
};

/** Use-cases контексту Tasks: права → валідація → доменна логіка → репозиторій. */
class TaskService {
  constructor(repo, clock = () => new Date()) {
    this.repo = repo;
    this.clock = clock;
  }

  create(actor, input) {
    teacherOnly(actor);
    Task.validate(input);
    const now = this.clock().toISOString();
    const task = new Task({
      id: "t-" + randomUUID().slice(0, 8),
      title: input.title.trim(),
      description: input.description ?? "",
      dueDate: input.dueDate ?? null,
      priority: input.priority ?? "normal",
      authorId: actor.id,
      authorName: actor.name,
      createdAt: now,
      updatedAt: now,
    });
    return this.repo.insert(task);
  }

  list() {
    return this.repo.list();
  }

  get(id) {
    const task = this.repo.get(id);
    if (!task) throw notFound("TASK_NOT_FOUND", `Task ${id} not found`);
    return task;
  }

  /** Завдання, яким actor має право керувати (автор). */
  getManaged(actor, id) {
    teacherOnly(actor);
    const task = this.get(id);
    if (!task.isManagedBy(actor)) throw forbidden("NOT_TASK_OWNER", "Only the task author can do this");
    return task;
  }

  /** PUT/PATCH: оновлює передані поля. */
  update(actor, id, input) {
    const task = this.getManaged(actor, id);
    Task.validate(input, { partial: true });
    for (const k of ["title", "description", "dueDate", "priority"]) {
      if (input[k] !== undefined) task[k] = k === "title" ? input[k].trim() : input[k];
    }
    task.updatedAt = this.clock().toISOString();
    return this.repo.update(task);
  }

  remove(actor, id) {
    this.getManaged(actor, id);
    this.repo.delete(id);
  }
}
module.exports = { TaskService };
