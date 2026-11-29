const express = require("express");
const { AppError } = require("../domain/errors");
const { wrap, authenticate, rateLimit } = require("./middleware");

/** Контролери: приймають запит → викликають service → повертають відповідь за контрактом OpenAPI. */
function buildRouter({ itemRepo, taskService, submissionService, idempotencyService, authService, authRateMax = 20 }) {
  const r = express.Router();
  const auth = authenticate(authService);
  const authLimiter = rateLimit({ windowMs: 60_000, max: authRateMax });

  // ---------- службові ----------
  r.get("/health", (_req, res) => res.json({ status: "ok" }));
  r.get("/items", (_req, res) => res.json(itemRepo.list())); // Практична 1

  // ---------- Identity: реєстрація, вхід ----------
  r.post("/auth/register", authLimiter, wrap(async (req, res) => {
    res.status(201).json(await authService.register(req.body));
  }));
  r.post("/auth/login", authLimiter, wrap(async (req, res) => {
    res.json(await authService.login(req.body));
  }));
  r.get("/auth/me", auth, (req, res) => res.json(req.user.toPublic()));

  // ---------- Tasks (Практична 4): читання — всім автентифікованим, зміни — викладач-автор ----------
  r.post("/tasks", auth, (req, res) => {
    const key = req.get("Idempotency-Key");
    const exec = () => ({ status: 201, body: taskService.create(req.user, req.body) });
    if (!key) {
      const { status, body } = exec();
      return res.status(status).json(body);
    }
    const out = idempotencyService.run(`tasks:${req.user.id}:${key}`, req.body, exec);
    res.setHeader("Idempotent-Replay", String(out.replayed));
    res.status(out.status).json(out.body);
  });
  r.get("/tasks", auth, (_req, res) => res.json(taskService.list()));
  r.get("/tasks/:id", auth, (req, res) => res.json(taskService.get(req.params.id)));
  const update = (req, res) => res.json(taskService.update(req.user, req.params.id, req.body));
  r.put("/tasks/:id", auth, update);
  r.patch("/tasks/:id", auth, update);
  r.delete("/tasks/:id", auth, (req, res) => {
    taskService.remove(req.user, req.params.id);
    res.status(204).end();
  });

  // ---------- Submissions: студент відправляє (ідемпотентно), викладач оцінює ----------
  r.post("/submissions", auth, (req, res) => {
    const key = req.get("Idempotency-Key");
    if (!key) {
      throw new AppError(400, "ValidationError", "IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header is required");
    }
    const out = idempotencyService.run(`submissions:${req.user.id}:${key}`, req.body, () => ({
      status: 201,
      body: submissionService.create(req.user, req.body),
    }));
    res.setHeader("Idempotent-Replay", String(out.replayed));
    res.status(out.status).json({ ...out.body, requestId: req.rid });
  });
  r.get("/submissions/mine", auth, (req, res) => res.json(submissionService.listMine(req.user)));
  r.put("/submissions/:id/grade", auth, (req, res) =>
    res.json(submissionService.grade(req.user, req.params.id, req.body)));
  r.get("/tasks/:id/submissions", auth, (req, res) =>
    res.json(submissionService.listForTask(req.user, req.params.id)));
  r.get("/tasks/:id/summary", auth, (req, res) => res.json(submissionService.summary(req.user, req.params.id)));

  return r;
}
module.exports = { buildRouter };
