# Практична 6 — Docker

## Мета

Упакувати сервіс у контейнер, що запускається однаково на будь-якому комп'ютері.

## Що зроблено

- [`Dockerfile`](../../Dockerfile) і [`.dockerignore`](../../.dockerignore) для сервісу CampusTasks API.
- Порт сервісу: **8080**. Додано `HEALTHCHECK` через `GET /health`.

## Перевірка встановлення Docker

```bash
docker version
docker run hello-world
```

![hello-world](../screenshots/docker-hello-world.png)

*Вивід `docker run hello-world` (рядок Hello from Docker!).*

## Dockerfile: що робить кожна частина

| Інструкція | Навіщо |
|---|---|
| `FROM node:22-bookworm-slim` | базовий образ із Node 22 (Debian slim) |
| `WORKDIR /app` | робоча папка в контейнері |
| `COPY package*.json ./` + `RUN npm ci --omit=dev` | спершу залежності: цей шар кешується, поки `package.json` не змінився; без dev-залежностей |
| `COPY . .` | код застосунку (зайве відсікає `.dockerignore`) |
| `ENV PORT=8080 DB_PATH=/app/data/app.db` | налаштування за замовчуванням |
| `EXPOSE 8080` | документує порт |
| `HEALTHCHECK …` | Docker періодично перевіряє `GET /health` |
| `CMD ["node","src/server.js"]` | команда запуску |

`.dockerignore` не пускає в образ `node_modules`, `.git`, `.github`, `docs`, `test`, локальні БД та секрети: образ менший, збірка швидша, нічого зайвого не потрапляє всередину.

## Збірка й запуск

```bash
docker build -t campus-tasks-api:1.0.0 .
docker run --name campus-tasks --rm -d -p 8080:8080 campus-tasks-api:1.0.0
docker ps
curl http://localhost:8080/health      # {"status":"ok"}
docker logs campus-tasks
docker stop campus-tasks
```

![docker run](../screenshots/docker-run.png)

*Контейнер у `docker ps` та відповідь `/health` (`{"status":"ok"}`).*

## Висновок

Сервіс запускається однією командою в ізольованому контейнері й доступний на порту 8080; шар залежностей кешується, тому повторні збірки швидкі.
