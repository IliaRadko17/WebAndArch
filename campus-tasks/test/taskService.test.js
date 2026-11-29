const { TaskService } = require("../src/service/taskService");
const { AppError } = require("../src/domain/errors");
const { teacher, student } = require("./helpers");

// Fake-репозиторій у пам'яті — тестуємо лише логіку service/ без БД
function fakeRepo() {
  const m = new Map();
  return {
    insert: (t) => (m.set(t.id, t), t),
    list: () => [...m.values()],
    get: (id) => m.get(id),
    update: (t) => (m.set(t.id, t), t),
    delete: (id) => m.delete(id),
  };
}
const fixed = () => new Date("2026-01-01T10:00:00Z");

describe("TaskService", () => {
  test("успішне створення викладачем: id, дати та автор", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    const t = svc.create(teacher(), { title: "  Buy milk ", dueDate: "2026-02-01", priority: "high" });
    expect(t.id).toMatch(/^t-/);
    expect(t.title).toBe("Buy milk");
    expect(t.priority).toBe("high");
    expect(t.authorId).toBe("u-teacher");
    expect(t.createdAt).toBe("2026-01-01T10:00:00.000Z");
  });

  test("помилка: студент не може створювати завдання → 403 TEACHER_ONLY", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    expect(() => svc.create(student(), { title: "x" })).toThrow(
      expect.objectContaining({ status: 403, code: "TEACHER_ONLY" }));
  });

  test("помилка: відсутній title → ValidationError TITLE_REQUIRED", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    expect.assertions(4);
    try {
      svc.create(teacher(), { priority: "normal" });
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect(e.status).toBe(400);
      expect(e.code).toBe("TITLE_REQUIRED");
      expect(e.details[0].field).toBe("title");
    }
  });

  test("помилка: невірний priority і дата", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    expect(() => svc.create(teacher(), { title: "x", priority: "urgent" })).toThrow(AppError);
    expect(() => svc.create(teacher(), { title: "x", dueDate: "31/12/2026" })).toThrow(AppError);
  });

  test("get неіснуючого → 404 TASK_NOT_FOUND", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    expect(() => svc.get("t-none")).toThrow(expect.objectContaining({ status: 404, code: "TASK_NOT_FOUND" }));
  });

  test("update змінює лише передані поля та updatedAt", () => {
    let now = new Date("2026-01-01T10:00:00Z");
    const svc = new TaskService(fakeRepo(), () => now);
    const t = svc.create(teacher(), { title: "A" });
    now = new Date("2026-01-02T10:00:00Z");
    const u = svc.update(teacher(), t.id, { priority: "low" });
    expect(u.title).toBe("A");
    expect(u.priority).toBe("low");
    expect(u.updatedAt).toBe("2026-01-02T10:00:00.000Z");
  });

  test("чужий викладач не може змінювати і видаляти завдання → 403 NOT_TASK_OWNER", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    const t = svc.create(teacher(), { title: "A" });
    const other = teacher({ id: "u-other", email: "o@x.io" });
    expect(() => svc.update(other, t.id, { title: "B" })).toThrow(expect.objectContaining({ status: 403, code: "NOT_TASK_OWNER" }));
    expect(() => svc.remove(other, t.id)).toThrow(expect.objectContaining({ status: 403, code: "NOT_TASK_OWNER" }));
  });

  test("remove видаляє, повторне видалення → 404", () => {
    const svc = new TaskService(fakeRepo(), fixed);
    const t = svc.create(teacher(), { title: "A" });
    svc.remove(teacher(), t.id);
    expect(() => svc.remove(teacher(), t.id)).toThrow(expect.objectContaining({ status: 404 }));
  });
});
