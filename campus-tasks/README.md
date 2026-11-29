# CampusTasks

![CI/CD](https://github.com/<OWNER>/<REPO>/actions/workflows/ci.yml/badge.svg)

Трекер завдань для студентів і викладачів: викладач створює завдання й оцінює розв'язки, студенти відправляють розв'язки й бачать оцінки.
Доступ захищений входом (JWT) і ролями студент / викладач.
Навчальний проєкт, що проходить шлях **клієнт → бекенд → БД → Docker → CI/CD → Observability → Kubernetes**.

> Замініть `<OWNER>/<REPO>` у бейджі на ваші дані (наприклад, `maxim/campus-tasks`).

## Швидкий старт (локально)

Потрібен Node.js ≥ 22.13 (SQLite вбудований у Node, окремі бібліотеки й компілятори не потрібні).

```bash
npm install
npm start            # http://localhost:8080
npm test             # юніт- та API-тести
npm run lint
```

Відкрийте http://localhost:8080. Кнопка **Load items** працює без входу; для решти потрібна реєстрація.

### Швидка перевірка за ролями

1. **Викладач.** Вкладка «Реєстрація» → роль «Викладач» → код запрошення `teacher-demo-code` (значення за замовчуванням у розробці) → створіть завдання.
2. Вийдіть. **Студент.** Зареєструйтеся з роллю «Студент» → оберіть завдання → відправте розв'язок (кнопка «Подвійний клік» показує ідемпотентність).
3. Вийдіть і увійдіть як викладач → «Розв'язки» біля завдання → виставте оцінку 0–100 та коментар.
4. Увійдіть як студент → у «Мої розв'язки» видно оцінку й коментар.

### Ролі та права

| Дія | Студент | Викладач-автор | Інший викладач |
|---|---|---|---|
| Переглядати завдання | ✓ | ✓ | ✓ |
| Створювати завдання | — | ✓ | ✓ (власні) |
| Змінювати й видаляти завдання | — | ✓ | — |
| Відправляти розв'язки | ✓ | — | — |
| Бачити розв'язки завдання | лише свої | усі | — |
| Оцінювати розв'язки | — | ✓ | — |

Рішення описано в [ADR 0004](docs/adr/0004-authentication-and-authorization.md).

Змінні середовища:

| Змінна | За замовчуванням | Опис |
|---|---|---|
| `PORT` | `8080` | Порт сервера |
| `DB_PATH` | `data/app.db` | Файл SQLite |
| `RATE_LIMIT_MAX` | `100` | Макс. запитів з одного IP за 10 с (далі 429 + `Retry-After`) |
| `AUTH_RATE_LIMIT_MAX` | `20` | Макс. спроб входу/реєстрації з одного IP за хвилину |
| `JWT_SECRET` | випадковий при старті | Секрет підпису токенів. **У production обов'язковий** (без нього сервіс не стартує); без нього в розробці токени втрачають чинність після перезапуску |
| `JWT_TTL_SECONDS` | `28800` (8 год) | Термін дії токена |
| `TEACHER_INVITE_CODE` | `teacher-demo-code` (лише в розробці) | Код для реєстрації викладача; у production без явного значення реєстрація викладачів вимкнена |
| `NODE_ENV` | — | `production` вмикає суворі правила для секретів |
| `CHAOS` | _(вимкнено)_ | `on` — імітація затримок і 5xx на `/submissions` (демо ретраїв) |

## API документація

Контракт: [`docs/api/openapi.yaml`](docs/api/openapi.yaml) (перевірено в [Swagger Editor](https://editor.swagger.io/)).

![Swagger Editor](docs/api/swagger_screenshot.png)

Основні ендпоінти:

| Група | Ендпоінти |
|---|---|
| Службові (без входу) | `GET /health`, `GET /items` |
| Автентифікація | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Завдання | `GET /tasks`, `GET /tasks/{id}`; лише викладач-автор: `POST /tasks`, `PUT|PATCH|DELETE /tasks/{id}` |
| Розв'язки | студент: `POST /submissions` (ідемпотентний, потрібен `Idempotency-Key`), `GET /submissions/mine`; `GET /tasks/{id}/submissions` (студент — свої, викладач-автор — усі) |
| Оцінювання | викладач-автор: `PUT /submissions/{id}/grade`, `GET /tasks/{id}/summary` |

Захищені ендпоінти вимагають заголовка `Authorization: Bearer <token>` (токен повертають `/auth/login` та `/auth/register`).

Усі помилки мають єдиний формат `{ error, code, details, requestId }`, кожна відповідь містить `X-Request-Id`.

## Архітектура

Модульний моноліт: `api/ → service/ → domain/` + `repository/` (див. [ADR](docs/adr/)).

```
src/
  api/          роути, middleware (автентифікація, requestId, rate-limit, chaos, обробка помилок)
  service/      use-cases (auth, tasks, submissions, оцінювання, ідемпотентність, паролі, токени)
  domain/       сутності та інваріанти (Task, Submission, User)
  repository/   SQL (SQLite через вбудований node:sqlite)
public/         клієнт (HTML + JS: вхід за ролями, fetchWithResilience, ідемпотентні ключі, degraded mode)
docs/           бізнес-документ, діаграми, DDD, ADR, OpenAPI, roadmap
test/           юніт-тести service/domain + API-тести
```

Документація: [бізнес-документ](docs/business_doc.md) · [діаграма](docs/architecture_diagram.png) ·
[архітектура: пояснення блоків](docs/architecture.md) · [roadmap](docs/roadmap.md) · [домен](docs/domain/) · [ADR](docs/adr/) · [Kubernetes-схема](docs/k8s/).

## Docker (Практична 6)

Перевірка встановлення Docker:

```bash
docker version
docker run hello-world      # очікуємо "Hello from Docker!"
```

Збірка й запуск сервісу:

```bash
docker build -t campus-tasks-api:1.0.0 .
docker run --name campus-tasks --rm -d -p 8080:8080 campus-tasks-api:1.0.0
docker logs -f campus-tasks
curl http://localhost:8080/health     # {"status":"ok"}
docker stop campus-tasks
```

Файли: [`Dockerfile`](Dockerfile), [`.dockerignore`](.dockerignore). Сервіс доступний на порту **8080**.
Щоб зберігати дані між запусками: `-v campus-data:/app/data`. Щоб токени переживали перезапуск контейнера, передайте власний секрет: `-e JWT_SECRET=<довге-випадкове-значення>`; код запрошення викладача (`-e TEACHER_INVITE_CODE=...`) за замовчуванням `teacher-demo-code`.

Скріншоти: `docs/screenshots/docker-hello-world.png`, `docs/screenshots/docker-run.png`.

## CI/CD (Практична 7)

Workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

1. **test** (на кожен push і PR): checkout → Node 22 з кешем npm → `npm ci` → lint → тести з coverage → артефакт `coverage` + Job Summary.
2. **docker** (лише `main` або тег `vX.Y.Z`, після зеленого `test`): збірка образу сервісу `api` і публікація в **GHCR**:
   `ghcr.io/<owner>/<repo>-api:<tag>`, теги `sha-<commit>`, `latest` (main), `X.Y.Z` (для тегів `vX.Y.Z`).

Додатково: `permissions` мінімальні (`packages: write` лише у job `docker`), `concurrency` з `cancel-in-progress`,
`timeout-minutes`, [Dependabot](.github/dependabot.yml). Style points: семантичне тегування (`vX.Y.Z` + `sha-`), Job Summary, Dependabot, посилений контроль permissions/concurrency.

Запуск образу з GHCR:

```bash
docker pull ghcr.io/<owner>/<repo>-api:latest
docker run --rm -p 8080:8080 ghcr.io/<owner>/<repo>-api:latest
```

## Спостережуваність і Kubernetes (Практичні 8–10)

- Практична 8 (Grafana/Loki/Tempo): дашборд `my-demo-red-dashboard.json` у форку `observability-demo`.
- Практична 9: теоретична схема — [`docs/k8s/`](docs/k8s/).
- Бонус: маніфести самого CampusTasks — [`k8s/`](k8s/).
- Практична 10: маніфести та звіт — у форку `k8s-demo`.

Покроковий опис кожної практичної: [`docs/labs/README.md`](docs/labs/README.md).
