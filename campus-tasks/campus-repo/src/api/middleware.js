const { randomUUID } = require("crypto");
const { AppError } = require("../domain/errors");

/** Обгортка для async-обробників Express 4: помилки з Promise потрапляють в errorHandler. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Автентифікація: Authorization: Bearer <JWT> → req.user (доменний User). */
function authenticate(authService) {
  return (req, _res, next) => {
    try {
      req.user = authService.authenticate(req.get("Authorization"));
      next();
    } catch (e) {
      next(e);
    }
  };
}

/** X-Request-Id: беремо від клієнта або генеруємо; повертаємо у кожній відповіді. */
function requestId(req, res, next) {
  req.rid = req.get("X-Request-Id") || randomUUID();
  res.setHeader("X-Request-Id", req.rid);
  next();
}

/** Простий rate-limit по IP з Retry-After (Практична 5). */
function rateLimit({ windowMs = 10_000, max = 100 } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    if (req.path === "/health") return next();
    const ip = req.ip || req.socket.remoteAddress || "local";
    const now = Date.now();
    const b = buckets.get(ip);
    const state = b && now - b.ts < windowMs ? { count: b.count + 1, ts: b.ts } : { count: 1, ts: now };
    buckets.set(ip, state);
    if (state.count > max) {
      const retryAfter = Math.max(1, Math.ceil((state.ts + windowMs - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: "too_many_requests", code: "RATE_LIMITED", details: null, requestId: req.rid,
      });
    }
    next();
  };
}

/** Імітація затримок і 5xx для демонстрації ретраїв. Вмикається CHAOS=on. /health не чіпає. */
function chaos(enabled) {
  return async (req, res, next) => {
    if (!enabled || req.path === "/health" || !req.path.startsWith("/submissions")) return next();
    const r = Math.random();
    if (r < 0.15) await new Promise((ok) => setTimeout(ok, 1200 + Math.random() * 800));
    if (r > 0.8) {
      const unavailable = Math.random() < 0.5;
      return res.status(unavailable ? 503 : 500).json({
        error: unavailable ? "unavailable" : "unexpected", code: null, details: null, requestId: req.rid,
      });
    }
    next();
  };
}

/** Єдиний формат помилки: { error, code, details, requestId } */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: err.error, code: err.code, details: err.details, requestId: req.rid,
    });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "ValidationError", code: "INVALID_JSON", details: null, requestId: req.rid });
  }
  console.error(JSON.stringify({ level: "error", requestId: req.rid, msg: err.message, stack: err.stack }));
  res.status(500).json({ error: "InternalError", code: "INTERNAL", details: null, requestId: req.rid });
}

const notFoundHandler = (req, res) =>
  res.status(404).json({ error: "NotFound", code: "ROUTE_NOT_FOUND", details: null, requestId: req.rid });

module.exports = { wrap, authenticate, requestId, rateLimit, chaos, errorHandler, notFoundHandler };
