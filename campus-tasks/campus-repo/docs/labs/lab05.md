# Практична 5 — помилки, ідемпотентність, ретраї

## Мета

Зробити взаємодію клієнта й сервера стійкою до збоїв: єдиний формат помилок, безпечні повтори, таймаути, обмеження частоти запитів.

## Що зроблено

| Можливість | Сервер | Клієнт |
|---|---|---|
| Єдиний формат помилки `{ error, code, details, requestId }` | [`src/api/middleware.js`](../../src/api/middleware.js) | [`public/app.js`](../../public/app.js) показує `requestId`, а для відомих кодів — зрозуміле повідомлення |
| `X-Request-Id` у кожній відповіді | `requestId` middleware | [`public/lib/http.js`](../../public/lib/http.js): один id на всі повтори |
| Ідемпотентний `POST /submissions` (`Idempotency-Key`) | [`src/service/idempotencyService.js`](../../src/service/idempotencyService.js), таблиця `idempotency_keys` | [`public/lib/idempotency.js`](../../public/lib/idempotency.js): один payload → один ключ |
| Rate limit: 429 + `Retry-After` | `rateLimit` middleware | клієнт чекає `Retry-After` і повторює |
| Таймаут і ретраї з backoff + джитер | — | `fetchWithResilience` (`AbortController`) |
| Імітація збоїв (`CHAOS=on`) | `chaos` middleware (затримки, 500/503) | ретраї на 5xx |
| Health-check з обривом через 1 с | `GET /health` | `checkHealth()` |
| Degraded mode після серії збоїв | — | банер «Сервіс перевантажено», кнопки вимкнено, повторна перевірка |

## Правила ідемпотентності

- Той самий ключ і те саме тіло → повертається збережений результат, нового запису немає (заголовок `Idempotent-Replay: true`).
- Той самий ключ з іншим тілом → `422 IDEMPOTENCY_KEY_REUSED`.
- Ключі розділені по користувачах: ключ студента не може «відтворити» чужу операцію (на сервері ключ зберігається як `submissions:<id користувача>:<ключ>`).
- Немає заголовка → `400 IDEMPOTENCY_KEY_REQUIRED`.
- Результат зберігається в БД, тому переживає перезапуск сервера.

## Як перевірити

Запуск у режимі збоїв: `$env:CHAOS="on"; $env:RATE_LIMIT_MAX="8"; npm start`. Покрокові команди (PowerShell: отримання токенів і `curl.exe`) — у [`docs/labs/README.md`](README.md).

У браузері (після входу як студент): кнопка **«Подвійний клік (демо)»** відправляє два паралельні запити з одним ключем. Очікуваний результат: обидві відповіді 201 з однаковим `id`, у БД один запис.

![Подвійний клік](../screenshots/lab05-double-click.png)

*Результат демо: однаковий `id` у двох відповідях (скріншот за бажанням).*

Автоматична перевірка: [`test/api.test.js`](../../test/api.test.js) (паралельні запити з одним ключем, 429, формат помилок) і [`test/idempotency.test.js`](../../test/idempotency.test.js).

## Висновок

Повтор запиту безпечний, бо операція ідемпотентна; клієнт не зависає (таймаут), не штурмує сервер (backoff, `Retry-After`) і коректно поводиться при тривалих збоях (degraded mode).
