# Практична 4 — контракт API, ADR, CRUD, тести

## Мета

Описати API до реалізації (OpenAPI), зафіксувати архітектурні рішення (ADR), реалізувати CRUD і покрити логіку тестами.

## Що зроблено

- Контракт: [`docs/api/openapi.yaml`](../api/openapi.yaml) — валідний OpenAPI 3.0.3: ресурси, DTO, коди відповідей, єдиний формат помилки.
- ADR:
  - [0001 — модульний моноліт](../adr/0001-architecture-style.md): чому не мікросервіси;
  - [0002 — шарова архітектура](../adr/0002-layered-architecture.md): `api → service → domain` + `repository`, заборонені зв'язки;
  - [0003 — стиль API та модель помилок](../adr/0003-api-style-and-error-model.md);
  - [0004 — автентифікація та авторизація](../adr/0004-authentication-and-authorization.md): JWT, scrypt, ролі, правила доступу.
- Реалізація CRUD `/tasks`, `GET /health`, а також реєстрації/входу (`/auth/*`), відправки й оцінювання розв'язків за контрактом.
- Тести: [`test/`](../../test/) — юніт-тести service-шару (успішний і помилковий сценарії, права за ролями), доменні, безпекові (JWT, паролі), міграція БД та API-тести.

## Скріншот контракту

![Swagger Editor](../api/swagger_screenshot.png)

*Swagger Editor: ліворуч `openapi.yaml`, праворуч відрендерена документація CampusTasks API без помилок.*

## Ендпоінти

| Метод | Шлях | Хто | Успіх | Помилки |
|---|---|---|---|---|
| GET | `/health` | усі | 200 | — |
| POST | `/auth/register` | усі | 201 | 400, 403, 409 |
| POST | `/auth/login` | усі | 200 | 401 |
| GET | `/auth/me` | автентифікований | 200 | 401 |
| POST | `/tasks` | викладач | 201 | 400, 401, 403 |
| GET | `/tasks`, `/tasks/{id}` | автентифікований | 200 | 401, 404 |
| PUT / PATCH / DELETE | `/tasks/{id}` | викладач-автор | 200 / 204 | 400, 401, 403, 404 |
| POST | `/submissions` | студент | 201 | 400, 401, 403, 404, 422 |
| GET | `/submissions/mine` | студент | 200 | 401, 403 |
| GET | `/tasks/{id}/submissions` | студент (свої), викладач-автор (усі) | 200 | 401, 403, 404 |
| PUT | `/submissions/{id}/grade` | викладач-автор | 200 | 400, 401, 403, 404 |
| GET | `/tasks/{id}/summary` | викладач-автор | 200 | 401, 403, 404 |

## Архітектура коду

```
src/
  api/          роути й middleware
  service/      use-cases
  domain/       сутності й інваріанти
  repository/   SQL
```

`api/` не звертається до БД напряму; `domain/` не залежить від решти шарів (див. ADR 0002).

## Тести

```bash
npm test
```

Очікуваний результат: `Test Suites: 7 passed`, `Tests: 62 passed`.

