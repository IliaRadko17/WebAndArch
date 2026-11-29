const { Task } = require("../src/domain/Task");
const { Submission } = require("../src/domain/Submission");
const { User } = require("../src/domain/User");
const { teacher, student } = require("./helpers");

test("Task.isOverdue", () => {
  const t = new Task({ id: "t-1", title: "x", dueDate: "2026-01-01" });
  expect(t.isOverdue(new Date("2026-02-01T00:00:00Z"))).toBe(true);
  expect(t.isOverdue(new Date("2025-12-01T00:00:00Z"))).toBe(false);
});

test("Task.isManagedBy: автор, інший викладач, студент, старий запис без автора", () => {
  const t = new Task({ id: "t-1", title: "x", authorId: "u-teacher" });
  expect(t.isManagedBy(teacher())).toBe(true);
  expect(t.isManagedBy(teacher({ id: "u-other" }))).toBe(false);
  expect(t.isManagedBy(student())).toBe(false);
  expect(new Task({ id: "t-2", title: "legacy" }).isManagedBy(teacher({ id: "u-any" }))).toBe(true);
});

test("Submission.setGrade: інваріант 0..100", () => {
  const s = new Submission({ id: "s-1", taskId: "t-1", studentName: "A", content: "x" });
  expect(s.status).toBe("submitted");
  s.setGrade(95);
  expect(s.grade).toBe(95);
  expect(s.status).toBe("graded");
  expect(() => s.setGrade(101)).toThrow();
  expect(() => s.setGrade(-1)).toThrow();
});

test("Submission.applyGrade: коментар обрізається, порожній стає null", () => {
  const s = new Submission({ id: "s-1", taskId: "t-1", studentName: "A", content: "x" });
  s.applyGrade({ grade: 70, feedback: "   ", gradedBy: "u-1", at: "2026-01-01T00:00:00Z" });
  expect(s.feedback).toBeNull();
});

test("User: ролі та права", () => {
  expect(teacher().canCreateTasks()).toBe(true);
  expect(student().canCreateTasks()).toBe(false);
  expect(() => new User({ id: "u-3", name: "X", email: "x@x.io", role: "admin" })).toThrow();
});

test("User.toPublic не містить пароля, validateRegistration перевіряє поля", () => {
  expect(Object.keys(teacher().toPublic()).sort()).toEqual(["createdAt", "email", "id", "name", "role"]);
  expect(() => User.validateRegistration({ name: "A", email: "bad", password: "short" })).toThrow(
    expect.objectContaining({ code: "REGISTRATION_INVALID" }));
  expect(() => User.validateRegistration({ name: "A", email: "a@b.co", password: "longenough1" })).not.toThrow();
});
