# Практичні роботи → артефакти проєкту CampusTasks

Рівень виконання кожної практичної — **75 балів** (де є рівні).

| № | Тема | Де в проєкті | Що ще потрібно зробити вручну | Звіт |
|---|---|---|---|---|
| 1 | Клієнт → бекенд → БД, Git | `src/`, `public/index.html` (кнопка **Load items**), таблиця `items` | Гілка → pull request → merge (у власному репозиторії) | [lab01.md](lab01.md) |
| 2 | Бізнес-документ, діаграма, roadmap | `docs/business_doc.md`, `docs/architecture_diagram.png`, `docs/architecture.md`, `docs/roadmap.md` | PR | [lab02.md](lab02.md) |
| 3 | DDD | `docs/domain/` (`entities.md`, `glossary.md`, `context_map.png`), `src/domain/` | PR | [lab03.md](lab03.md) |
| 4 | OpenAPI, ADR, CRUD, тести | `docs/api/openapi.yaml`, `docs/adr/0001–0004`, `src/` (api, service, domain), `test/` | **Скріншот Swagger Editor** → `docs/api/swagger_screenshot.png` | [lab04.md](lab04.md) |
| 5 | Помилки, ідемпотентність, ретраї | `src/api/middleware.js`, `src/service/idempotencyService.js`, `public/lib/` | Зробити демо (див. нижче) | [lab05.md](lab05.md) |
| 6 | Docker (75) | `Dockerfile`, `.dockerignore`, розділ README | **Скріншоти** `hello-world` і запущеного контейнера | [lab06.md](lab06.md) |
| 7 | CI/CD (75) | `.github/workflows/ci.yml`, бейдж у README | Додати посилання на успішний запуск і пакет GHCR | [lab07.md](lab07.md) |
| 8 | Observability (75) | форк `observability-demo`: `docs/my-demo-red-dashboard.json` | Запустити стенд, **скріншоти**, звіт | [lab08.md](lab08.md) |
| 9 | Kubernetes — теорія | `docs/k8s/` (`k8s_scheme.png`, `README.md`) | — | [lab09.md](lab09.md) |
| 10 | Kubernetes — практика (75) | форк `k8s-demo`: `REPORT.md`, `k8s/` | Виконати команди, вставити **реальні виводи** | [lab10.md](lab10.md) |

## Практична 5 — як продемонструвати (Windows PowerShell)

Запуск сервера в режимі «хаосу» і жорсткого ліміту:

```powershell
$env:CHAOS="on"; $env:RATE_LIMIT_MAX="8"; npm start
```

Тепер усі дії потребують входу, тому спершу отримай токени студента й викладача (друге вікно PowerShell):

```powershell
$base = 'http://localhost:8080'
$json = 'application/json'
$t = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType $json -Body (@{ name='Teacher'; email='t@demo.io'; password='password123'; role='teacher'; inviteCode='teacher-demo-code' } | ConvertTo-Json)
$s = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType $json -Body (@{ name='Student'; email='s@demo.io'; password='password123' } | ConvertTo-Json)
$task = Invoke-RestMethod -Method Post -Uri "$base/tasks" -ContentType $json -Headers @{ Authorization = "Bearer $($t.token)" } -Body (@{ title='Lab 5' } | ConvertTo-Json)
$task.id
```

Ідемпотентність: той самий ключ двічі (`curl.exe` показує заголовки відповіді; тіло береться з файлу, щоб не мучитись з лапками):

```powershell
Set-Content body.json "{`"taskId`":`"$($task.id)`",`"content`":`"done`"}"
$IDEM = [guid]::NewGuid().ToString()
$auth = "Authorization: Bearer $($s.token)"
curl.exe -i -X POST "$base/submissions" -H "Content-Type: application/json" -H $auth -H "Idempotency-Key: $IDEM" -H "X-Request-Id: demo-1" -d "@body.json"
curl.exe -i -X POST "$base/submissions" -H "Content-Type: application/json" -H $auth -H "Idempotency-Key: $IDEM" -H "X-Request-Id: demo-2" -d "@body.json"
```

Очікуємо: однаковий `id` у відповідях; у другій — `Idempotent-Replay: true`. Через хаос деякі запити можуть повернути 500/503 — повторіть
(це і є сенс ідемпотентності: повтор безпечний). Без заголовка `Authorization` відповідь буде `401`, а токеном викладача відправити розв'язок не вийде (`403 STUDENT_ONLY`).

У браузері (http://localhost:8080): увійдіть як студент і натисніть **«Подвійний клік (демо)»**: два паралельні запити з одним ключем → однаковий id.
Після 3 поспіль збоїв з'являється банер «Сервіс перевантажено», а кнопки тимчасово вимикаються (degraded mode).
Health-check клієнта обривається через 1 с (`AbortController`).
