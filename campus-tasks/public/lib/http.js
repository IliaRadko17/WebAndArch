import { uuid } from "./uuid.js";

// Практична 5: http-хелпер із таймаутом (AbortController), ретраями (експоненційний backoff + джитер),
// підтримкою Retry-After для 429 та ключами ідемпотентності.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const backoff = (base, attempt, jitter) => base * 2 ** attempt + (jitter ? Math.floor(Math.random() * 100) : 0);

export async function fetchWithResilience(url, opts = {}) {
  const { retry = {}, idempotencyKey, requestId, ...init } = opts;
  const { retries = 2, baseDelayMs = 250, timeoutMs = 3000, jitter = true } = retry;

  const headers = new Headers(init.headers || {});
  if (init.body) headers.set("Content-Type", "application/json");
  if (idempotencyKey) headers.set("Idempotency-Key", idempotencyKey);
  // один X-Request-Id на всі повтори однієї логічної операції — легше шукати в логах
  headers.set("X-Request-Id", requestId ?? uuid());

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, headers, signal: controller.signal });

      if (res.status === 429 && attempt < retries) {
        const waitMs = Number(res.headers.get("Retry-After") || 1) * 1000;
        await sleep(waitMs);
        continue;
      }
      if (res.status >= 500 && attempt < retries) {
        await sleep(backoff(baseDelayMs, attempt, jitter));
        continue;
      }
      return res;
    } catch (e) {
      lastError = e; // мережевий збій або таймаут (AbortError)
      if (attempt < retries) await sleep(backoff(baseDelayMs, attempt, jitter));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError ?? new Error("Request failed");
}

/** Health-check: якщо відповідь довша за 1 с — AbortController скасовує запит. */
export async function checkHealth(baseUrl = "") {
  try {
    const res = await fetchWithResilience(`${baseUrl}/health`, { retry: { retries: 0, timeoutMs: 1000 } });
    return res.ok && (await res.json()).status === "ok";
  } catch {
    return false;
  }
}
