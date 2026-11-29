# Архітектура CampusTasks — пояснення блоків діаграми

Діаграма: [`architecture_diagram.png`](architecture_diagram.png) (джерело: [`diagrams/architecture.dot`](diagrams/architecture.dot)).
Суцільні стрілки — те, що реалізовано (разом із автентифікацією й ролями); пунктирні жовті блоки — модулі з [roadmap](roadmap.md).

![Архітектура](architecture_diagram.png)

## Реалізовані блоки

| Блок | Що це означає |
|---|---|
| **Client** | Веб-сторінка в браузері (`public/`: HTML + JavaScript). Показує форми входу й реєстрації, інтерфейс за роллю (викладач створює завдання та оцінює, студент відправляє розв'язки й бачить оцінки), кнопку **Load items**. Зберігає токен у `sessionStorage` і додає його до запитів. Містить `fetchWithResilience`: таймаут, ретраї з backoff, повагу до `Retry-After`, ідемпотентні ключі та degraded mode. |
| **Backend API** | Сервер на Node.js + Express (`src/`). Приймає HTTP/JSON-запити за контрактом OpenAPI, перевіряє дані, виконує бізнес-логіку й повертає відповіді в єдиному форматі. Усередині поділений на шари `api → service → domain` (+ `repository`), див. [ADR 0002](adr/0002-layered-architecture.md). Містить модуль **Identity**: реєстрація, вхід, видача й перевірка JWT, ролі `student` / `teacher`, правила доступу ([ADR 0004](adr/0004-authentication-and-authorization.md)). |
| **Database** | SQLite-файл. Таблиці `items` (демо з Практичної 1), `users` (хеші паролів), `tasks`, `submissions` (з оцінками), `idempotency_keys` (результати ідемпотентних запитів); стару схему оновлює автоматична міграція. Доступ лише з Backend через SQL у `repository/`. |
| **Стрілка Client → Backend** | HTTP/JSON, REST-контракт [`api/openapi.yaml`](api/openapi.yaml), заголовок `Authorization: Bearer <JWT>`. |
| **Стрілка Backend → Database** | SQL-запити (вбудований у Node модуль node:sqlite). |

## Майбутні модулі (за roadmap)

| Блок | Що це означатиме |
|---|---|
| **Notifications** | Сповіщення про дедлайни завдань: Backend публікує події (наприклад, «наближається дедлайн»), а модуль надсилає нагадування. |
| **Observability** | Збір метрик, логів і трейсів (OpenTelemetry → Grafana / Loki / Tempo) для моніторингу здоров'я та швидкодії сервісу. |
