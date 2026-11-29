# Roadmap CampusTasks

| Тиждень | Ціль | Результат |
|---|---|---|
| 1 | Базовий клієнт → бекенд → БД | `GET /items`, сторінка з кнопкою «Load items» |
| 2 | Бізнес-документ, архітектурна діаграма, roadmap | `docs/business_doc.md`, `docs/architecture_diagram.png` |
| 3 | Domain-Driven Design | піддомени, глосарій, context map, класи `Task`/`Submission`/`User` |
| 4 | Контракт API та CRUD | `openapi.yaml`, ADR 0001–0003, CRUD `/tasks`, `/health`, юніт-тести |
| 4+ | Автентифікація, ролі, оцінювання | реєстрація/вхід (JWT), ролі студент/викладач, оцінки й коментарі, ADR 0004 |
| 5 | Стійкість до помилок | ідемпотентний `POST /submissions`, `X-Request-Id`, ретраї, `Retry-After`, degraded mode |
| 6 | Docker | `Dockerfile`, `.dockerignore`, запуск у контейнері |
| 7 | CI/CD | GitHub Actions: lint → test → build → публікація образу в GHCR |
| 8 | Observability | метрики/логи/трейси, RED-дашборд у Grafana |
| 9 | Kubernetes (теорія) | схема розгортання: Ingress → Service → Pods, git → CI/CD → registry |
| 10 | Kubernetes (практика) | Deployment, Service, ConfigMap/Secret, Ingress у Minikube |

## Далі (після семестру)

- Міграція SQLite → PostgreSQL, `docker-compose` (web + api + db), після чого кілька реплік у Kubernetes.
- Refresh-токени, відкликання токенів, вихід на всіх пристроях, відновлення пароля.
- Роль адміністратора й керування користувачами.
- Сповіщення про дедлайни (модуль Notifications), прикріплення файлів до розв'язків.
