const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const { openDb } = require("./db/db");
const { ItemRepository } = require("./repository/itemRepository");
const { UserRepository } = require("./repository/userRepository");
const { TaskRepository } = require("./repository/taskRepository");
const { SubmissionRepository } = require("./repository/submissionRepository");
const { IdempotencyRepository } = require("./repository/idempotencyRepository");
const { TaskService } = require("./service/taskService");
const { SubmissionService } = require("./service/submissionService");
const { IdempotencyService } = require("./service/idempotencyService");
const { AuthService } = require("./service/authService");
const { PasswordService } = require("./service/passwordService");
const { TokenService } = require("./service/tokenService");
const { buildRouter } = require("./api/routes");
const { requestId, rateLimit, chaos, errorHandler, notFoundHandler } = require("./api/middleware");

const isProd = () => process.env.NODE_ENV === "production";

/**
 * Збирає застосунок (composition root). Усе, що залежить від середовища, можна підмінити (тести).
 * JWT_SECRET: у production обов'язковий; у розробці без нього генерується випадковий (токени не переживають рестарт).
 * TEACHER_INVITE_CODE: код для реєстрації викладача; у розробці за замовчуванням 'teacher-demo-code',
 * у production без явного значення реєстрація викладачів вимкнена.
 */
function createApp({
  db = openDb(),
  rateMax = Number(process.env.RATE_LIMIT_MAX || 100),
  authRateMax = Number(process.env.AUTH_RATE_LIMIT_MAX || 20),
  chaosOn = process.env.CHAOS === "on",
  jwtSecret = process.env.JWT_SECRET,
  tokenTtlSeconds = Number(process.env.JWT_TTL_SECONDS || 8 * 3600),
  teacherInviteCode = process.env.TEACHER_INVITE_CODE ?? (isProd() ? "" : "teacher-demo-code"),
} = {}) {
  if (!jwtSecret) {
    if (isProd()) throw new Error("JWT_SECRET must be set in production");
    jwtSecret = crypto.randomBytes(32).toString("hex");
    if (process.env.NODE_ENV !== "test") {
      console.warn(JSON.stringify({ level: "warn", msg: "JWT_SECRET is not set: using a random secret (tokens are invalidated on restart)" }));
    }
  }

  const userRepo = new UserRepository(db);
  const taskRepo = new TaskRepository(db);
  const deps = {
    itemRepo: new ItemRepository(db),
    taskService: new TaskService(taskRepo),
    submissionService: new SubmissionService(new SubmissionRepository(db), taskRepo),
    idempotencyService: new IdempotencyService(new IdempotencyRepository(db)),
    authService: new AuthService({
      userRepo,
      passwords: new PasswordService(),
      tokens: new TokenService(jwtSecret, { ttlSeconds: tokenTtlSeconds }),
      teacherInviteCode,
    }),
    authRateMax,
  };

  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ exposedHeaders: ["X-Request-Id", "Retry-After", "Idempotent-Replay"] }));
  app.use(express.json());
  app.use(requestId);
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => process.env.NODE_ENV !== "test" &&
      console.log(JSON.stringify({ level: "info", msg: "http", method: req.method, path: req.originalUrl,
        status: res.statusCode, ms: Date.now() - start, requestId: req.rid })));
    next();
  });
  app.use(express.static(path.join(__dirname, "../public")));
  app.use(rateLimit({ max: rateMax }));
  app.use(chaos(chaosOn));
  app.use(buildRouter(deps));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
