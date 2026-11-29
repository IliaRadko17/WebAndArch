const { validationError } = require("./errors");

const ROLES = ["student", "teacher"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** User — учасник системи (контекст "Identity"). Пароль у домені не зберігається: лише хеш у репозиторії. */
class User {
  constructor({ id, name, email, role, createdAt }) {
    if (!ROLES.includes(role)) throw new Error(`Unknown role: ${role}`);
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;
    this.createdAt = createdAt;
  }

  isTeacher() {
    return this.role === "teacher";
  }
  isStudent() {
    return this.role === "student";
  }
  canCreateTasks() {
    return this.isTeacher();
  }

  /** Безпечне представлення для відповіді API (без пароля/хешу). */
  toPublic() {
    return { id: this.id, name: this.name, email: this.email, role: this.role, createdAt: this.createdAt };
  }

  static normalizeEmail(email) {
    return typeof email === "string" ? email.trim().toLowerCase() : email;
  }

  /** Валідація даних реєстрації. */
  static validateRegistration(input) {
    const details = [];
    if (typeof input?.name !== "string" || !input.name.trim()) {
      details.push({ field: "name", message: "Name is required" });
    } else if (input.name.trim().length > 100) {
      details.push({ field: "name", message: "Name must be at most 100 characters" });
    }
    const email = User.normalizeEmail(input?.email);
    if (typeof email !== "string" || !EMAIL_RE.test(email) || email.length > 254) {
      details.push({ field: "email", message: "A valid email is required" });
    }
    if (typeof input?.password !== "string" || input.password.length < 8) {
      details.push({ field: "password", message: "Password must be at least 8 characters" });
    } else if (input.password.length > 128) {
      details.push({ field: "password", message: "Password must be at most 128 characters" });
    }
    if (input?.role !== undefined && !ROLES.includes(input.role)) {
      details.push({ field: "role", message: `role must be one of: ${ROLES.join(", ")}` });
    }
    if (details.length) throw validationError("REGISTRATION_INVALID", details);
  }
}

module.exports = { User, ROLES };
