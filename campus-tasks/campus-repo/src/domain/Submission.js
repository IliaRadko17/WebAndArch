const { validationError } = require("./errors");

/** Submission — відправлена студентом відповідь на завдання (контекст "Submissions"). */
class Submission {
  constructor({ id, taskId, taskTitle = null, studentId = null, studentName, content, grade = null,
    feedback = null, gradedAt = null, gradedBy = null, createdAt }) {
    this.id = id;
    this.taskId = taskId;
    this.taskTitle = taskTitle;
    this.studentId = studentId;
    this.studentName = studentName;
    this.content = content;
    this.grade = grade;
    this.feedback = feedback;
    this.gradedAt = gradedAt;
    this.gradedBy = gradedBy;
    this.createdAt = createdAt;
  }

  /** Статус виводиться з оцінки: submitted → graded. */
  get status() {
    return this.grade === null ? "submitted" : "graded";
  }

  toJSON() {
    const { taskTitle, ...rest } = this;
    return { ...rest, ...(taskTitle !== null ? { taskTitle } : {}), status: this.status };
  }

  static validate(input) {
    const details = [];
    if (typeof input?.taskId !== "string" || !input.taskId) details.push({ field: "taskId", message: "taskId is required" });
    if (typeof input?.content !== "string" || !input.content.trim()) {
      details.push({ field: "content", message: "content is required" });
    } else if (input.content.length > 10000) {
      details.push({ field: "content", message: "content must be at most 10000 characters" });
    }
    if (details.length) throw validationError("SUBMISSION_INVALID", details);
  }

  /** Перевірка оцінки 0..100 (ціле) і коментаря (необов'язковий, ≤ 1000 символів). */
  static validateGrade(input) {
    const details = [];
    if (!Number.isInteger(input?.grade) || input.grade < 0 || input.grade > 100) {
      details.push({ field: "grade", message: "grade must be an integer 0..100" });
    }
    if (input?.feedback !== undefined && input.feedback !== null) {
      if (typeof input.feedback !== "string") details.push({ field: "feedback", message: "feedback must be a string" });
      else if (input.feedback.length > 1000) details.push({ field: "feedback", message: "feedback must be at most 1000 characters" });
    }
    if (details.length) throw validationError("GRADE_INVALID", details);
  }

  /** Виставлення оцінки 0..100 (інваріант домену). */
  setGrade(value) {
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      throw validationError("GRADE_OUT_OF_RANGE", [{ field: "grade", message: "grade must be an integer 0..100" }]);
    }
    this.grade = value;
  }

  /** Оцінювання викладачем: оцінка + коментар + хто й коли оцінив. */
  applyGrade({ grade, feedback = null, gradedBy, at }) {
    this.setGrade(grade);
    this.feedback = feedback && feedback.trim() ? feedback.trim() : null;
    this.gradedBy = gradedBy;
    this.gradedAt = at;
  }
}

module.exports = { Submission };
