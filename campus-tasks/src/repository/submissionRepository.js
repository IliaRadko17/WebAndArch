const { Submission } = require("../domain/Submission");

const toSub = (r) =>
  r && new Submission({ id: r.id, taskId: r.task_id, taskTitle: r.task_title ?? null, studentId: r.student_id,
    studentName: r.student_name, content: r.content, grade: r.grade, feedback: r.feedback,
    gradedAt: r.graded_at, gradedBy: r.graded_by, createdAt: r.created_at });

const SELECT = `SELECT s.*, t.title AS task_title FROM submissions s JOIN tasks t ON t.id = s.task_id`;

class SubmissionRepository {
  constructor(db) {
    this.db = db;
  }
  insert(s) {
    this.db.prepare(
      `INSERT INTO submissions (id,task_id,student_id,student_name,content,grade,feedback,graded_at,graded_by,created_at)
       VALUES (@id,@taskId,@studentId,@studentName,@content,@grade,@feedback,@gradedAt,@gradedBy,@createdAt)`
    ).run({ id: s.id, taskId: s.taskId, studentId: s.studentId ?? null, studentName: s.studentName,
      content: s.content, grade: s.grade ?? null, feedback: s.feedback ?? null, gradedAt: s.gradedAt ?? null,
      gradedBy: s.gradedBy ?? null, createdAt: s.createdAt });
    return s;
  }
  get(id) {
    return toSub(this.db.prepare(`${SELECT} WHERE s.id = ?`).get(id));
  }
  listByTask(taskId) {
    return this.db.prepare(`${SELECT} WHERE s.task_id = ? ORDER BY s.created_at, s.id`).all(taskId).map(toSub);
  }
  listByTaskAndStudent(taskId, studentId) {
    return this.db.prepare(`${SELECT} WHERE s.task_id = ? AND s.student_id = ? ORDER BY s.created_at, s.id`)
      .all(taskId, studentId).map(toSub);
  }
  listByStudent(studentId) {
    return this.db.prepare(`${SELECT} WHERE s.student_id = ? ORDER BY s.created_at DESC, s.id`)
      .all(studentId).map(toSub);
  }
  updateGrade(s) {
    this.db.prepare(
      `UPDATE submissions SET grade=@grade, feedback=@feedback, graded_at=@gradedAt, graded_by=@gradedBy WHERE id=@id`
    ).run({ id: s.id, grade: s.grade, feedback: s.feedback ?? null, gradedAt: s.gradedAt, gradedBy: s.gradedBy });
    return s;
  }
  /** Підсумок по завданню: кількість розв'язків, оцінених і середній бал. */
  summary(taskId) {
    const r = this.db.prepare(
      `SELECT COUNT(*) AS total, COUNT(grade) AS graded, AVG(grade) AS avg FROM submissions WHERE task_id = ?`
    ).get(taskId);
    return { submissions: r.total, graded: r.graded, averageGrade: r.avg === null ? null : Math.round(r.avg * 10) / 10 };
  }
}
module.exports = { SubmissionRepository };
