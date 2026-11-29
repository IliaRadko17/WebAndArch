# Практична 9 — теоретична схема CampusTasks у Kubernetes

Схема: [`k8s_scheme.png`](k8s_scheme.png) (джерело: [`../diagrams/k8s.dot`](../diagrams/k8s.dot)).

## Сервіс

**CampusTasks API** — Node.js/Express-сервіс трекера завдань: викладач створює завдання, студенти відправляють розв'язки
(ідемпотентний `POST /submissions`). Користувачі — студенти та викладачі, які працюють через веб-клієнт.

## Опис дизайну

Сервіс `campus-tasks-api` живе в namespace `campus-tasks`; його Deployment запускає образ `campus-tasks-api:1.0.0` у двох Pod-ах (2 репліки — базова відмовостійкість: якщо один Pod впаде, другий обслуговує запити, а ReplicaSet створить заміну). Трафік приходить на домен `campus-tasks.example.com`: DNS веде на Load Balancer, той передає запит в Ingress, який за Host і Path `/` маршрутизує його до Service `campus-tasks-api` (ClusterIP, порт 80 → 8080), а Service розподіляє запити між Pod-ами. Конфігурація (`PORT`, `DB_PATH`, `RATE_LIMIT_MAX`) надходить з ConfigMap, секрети (`JWT_SECRET`, код запрошення викладача) — з Secret. Код лежить у git-репозиторії, після `git push` pipeline CI/CD (GitHub Actions) проганяє lint і тести, збирає Docker-образ і публікує його в GHCR як `ghcr.io/<user>/campus-tasks-api:1.0.0`. Pod-и завантажують цей образ із registry під час старту.

> Примітка: поки БД — файл SQLite усередині Pod-а, реальне розгортання має бути з 1 реплікою (кожна репліка мала б власну окрему БД). Дві репліки зі схеми стають коректними після міграції на окремий PostgreSQL (див. roadmap). Маніфести для цього етапу — у папці [`k8s/`](../../k8s/) у корені репозиторію.

## Шлях запиту

Client → DNS → Load Balancer → Ingress → Service → Pod.
