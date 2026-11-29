# Практична 6: контейнеризація CampusTasks (Node.js)
# Частина 1 — середовище: Node 22 (SQLite вбудований у Node: node:sqlite, нічого не компілюється)
FROM node:22-bookworm-slim
WORKDIR /app

# Частина 2 — залежності й запуск
# Спочатку лише package*.json — Docker кешує цей шар, поки залежності не змінились
COPY package*.json ./
RUN npm ci --omit=dev

# Код застосунку (зайве відсікає .dockerignore)
COPY . .

ENV PORT=8080 \
    DB_PATH=/app/data/app.db
EXPOSE 8080

# Перевірка живості через GET /health
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://localhost:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
