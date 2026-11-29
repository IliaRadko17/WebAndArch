const { validationError } = require("./errors");

const PRIORITIES = ["low", "normal", "high"];

/**
 * Task — завдання, яке викладач видає студентам (контекст "Tasks").
 * Інваріанти: непорожній title (≤ 120), коректна дата YYYY-MM-DD, priority ∈ PRIORITIES.
 * authorId — викладач, що створив завдання (null лише для старих записів до появи авторизації).
 */
class Task {
  constructor({ id, title, description = "", dueDate = null, priority = "normal", authorId = null,
    authorName = null, createdAt, updatedAt }) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.dueDate = dueDate;
    this.priority = priority;
    this.authorId = authorId;
    this.authorName = authorName;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  /** Перевірка вхідних полів. partial=true — для PATCH (поля необов'язкові). */
  static validate(input, { partial = false } = {}) {
    const details = [];
    const has = (k) => input && input[k] !== undefined;

    if (!partial || has("title")) {
      if (typeof input?.title !== "string" || input.title.trim() === "") {
        details.push({ field: "title", message: "Title is required" });
      } else if (input.title.length > 120) {
        details.push({ field: "title", message: "Title must be at most 120 characters" });
      }
    }
    if (has("description") && typeof input.description !== "string") {
      details.push({ field: "description", message: "Description must be a string" });
    }
    if (has("dueDate") && input.dueDate !== null) {
      const ok = typeof input.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) &&
        !Number.isNaN(Date.parse(input.dueDate));
      if (!ok) details.push({ field: "dueDate", message: "dueDate must be YYYY-MM-DD" });
    }
    if (has("priority") && !PRIORITIES.includes(input.priority)) {
      details.push({ field: "priority", message: `priority must be one of: ${PRIORITIES.join(", ")}` });
    }
    if (details.length) {
      const code = details[0].field === "title" ? "TITLE_REQUIRED" : "VALIDATION_FAILED";
      throw validationError(code, details);
    }
  }

  /** Прострочене завдання? */
  isOverdue(today = new Date()) {
    return Boolean(this.dueDate) && new Date(this.dueDate) < new Date(today.toISOString().slice(0, 10));
  }

  /** Чи може цей користувач змінювати/видаляти завдання: лише автор (старі записи без автора — будь-який викладач). */
  isManagedBy(user) {
    return user.isTeacher() && (this.authorId === null || this.authorId === user.id);
  }
}

module.exports = { Task, PRIORITIES };
