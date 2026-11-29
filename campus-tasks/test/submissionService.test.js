const { SubmissionService } = require("../src/service/submissionService");
const { Task } = require("../src/domain/Task");
const { teacher, student } = require("./helpers");

function setup() {
  const subs = new Map();
  const task = new Task({ id: "t-1", title: "Lab", authorId: "u-teacher", createdAt: "x", updatedAt: "x" });
  const repo = {
    insert: (s) => (subs.set(s.id, s), s),
    get: (id) => subs.get(id),
    listByTask: (tid) => [...subs.values()].filter((s) => s.taskId === tid),
    listByTaskAndStudent: (tid, sid) => [...subs.values()].filter((s) => s.taskId === tid && s.studentId === sid),
    listByStudent: (sid) => [...subs.values()].filter((s) => s.studentId === sid),
    updateGrade: (s) => s,
    summary: () => ({ submissions: subs.size, graded: 0, averageGrade: null }),
  };
  const taskRepo = { get: (id) => (id === "t-1" ? task : undefined) };
  const fixed = () => new Date("2026-01-01T10:00:00Z");
  return { svc: new SubmissionService(repo, taskRepo, fixed), subs };
}

describe("SubmissionService", () => {
  test("студент відправляє розв'язок: автор береться з користувача", () => {
    const { svc } = setup();
    const s = svc.create(student(), { taskId: "t-1", content: "my answer" });
    expect(s).toMatchObject({ taskId: "t-1", studentId: "u-student", studentName: "Student", grade: null });
    expect(s.status).toBe("submitted");
  });

  test("викладач не може відправляти розв'язки → 403 STUDENT_ONLY", () => {
    const { svc } = setup();
    expect(() => svc.create(teacher(), { taskId: "t-1", content: "x" })).toThrow(
      expect.objectContaining({ status: 403, code: "STUDENT_ONLY" }));
  });

  test("валідація та неіснуюче завдання", () => {
    const { svc } = setup();
    expect(() => svc.create(student(), { taskId: "t-1", content: "  " })).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => svc.create(student(), { taskId: "t-404", content: "x" })).toThrow(
      expect.objectContaining({ status: 404, code: "TASK_NOT_FOUND" }));
  });

  test("оцінювання: оцінка, коментар, хто й коли; статус стає graded", () => {
    const { svc } = setup();
    const s = svc.create(student(), { taskId: "t-1", content: "answer" });
    const g = svc.grade(teacher(), s.id, { grade: 90, feedback: "  Добре  " });
    expect(g).toMatchObject({ grade: 90, feedback: "Добре", gradedBy: "u-teacher", gradedAt: "2026-01-01T10:00:00.000Z" });
    expect(g.status).toBe("graded");
  });

  test("оцінювання: некоректна оцінка → 400, студент → 403, чужий викладач → 403, невідомий розв'язок → 404", () => {
    const { svc } = setup();
    const s = svc.create(student(), { taskId: "t-1", content: "answer" });
    expect(() => svc.grade(teacher(), s.id, { grade: 101 })).toThrow(expect.objectContaining({ status: 400, code: "GRADE_INVALID" }));
    expect(() => svc.grade(teacher(), s.id, { grade: 7.5 })).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => svc.grade(student(), s.id, { grade: 50 })).toThrow(expect.objectContaining({ status: 403, code: "TEACHER_ONLY" }));
    const other = teacher({ id: "u-other", email: "o@x.io" });
    expect(() => svc.grade(other, s.id, { grade: 50 })).toThrow(expect.objectContaining({ status: 403, code: "NOT_TASK_OWNER" }));
    expect(() => svc.grade(teacher(), "s-none", { grade: 50 })).toThrow(expect.objectContaining({ status: 404, code: "SUBMISSION_NOT_FOUND" }));
  });

  test("видимість: студент бачить лише свої розв'язки, автор — усі", () => {
    const { svc } = setup();
    svc.create(student(), { taskId: "t-1", content: "mine" });
    svc.create(student({ id: "u-s2", email: "s2@x.io", name: "S2" }), { taskId: "t-1", content: "theirs" });
    expect(svc.listForTask(student(), "t-1")).toHaveLength(1);
    expect(svc.listForTask(teacher(), "t-1")).toHaveLength(2);
    expect(() => svc.listForTask(teacher({ id: "u-other", email: "o@x.io" }), "t-1")).toThrow(
      expect.objectContaining({ status: 403 }));
  });
});
