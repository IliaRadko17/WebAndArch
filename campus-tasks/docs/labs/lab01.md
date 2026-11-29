# Практична 1 — клієнт → бекенд → БД, Git

## Мета

Зібрати мінімальний ланцюжок «браузер → HTTP API → база даних» і освоїти роботу з Git через гілки та pull request.

## Що зроблено

- **Backend:** Node.js + Express, ендпоінт `GET /items` повертає рядки таблиці `items(id, name)` — [`src/api/routes.js`](../../src/api/routes.js), [`src/repository/itemRepository.js`](../../src/repository/itemRepository.js).
- **БД:** SQLite; таблиця `items` створюється при старті й заповнюється 4 тестовими рядками — [`src/db/db.js`](../../src/db/db.js).
- **Клієнт:** сторінка з кнопкою **Load items**, яка робить `GET /items` і виводить список — [`public/index.html`](../../public/index.html), [`public/app.js`](../../public/app.js).
- **Git:** репозиторій на GitHub, початкова структура проєкту, подальші зміни через гілки й pull request (див. нижче).

## Як запустити

```bash
npm install
npm start          # http://localhost:8080
```

Відповідь `GET /items`:

```json
[{"id":1,"name":"Web Programming"},{"id":2,"name":"Databases"},{"id":3,"name":"Software Architecture"},{"id":4,"name":"DevOps"}]
```

## Результат

![Load items](../screenshots/lab01-load-items.png)

*Сторінка http://localhost:8080 після натискання **Load items**: список із чотирьох рядків із БД.*

## Git: гілки та pull request

Репозиторій: https://github.com/IliaRadko17/WebAndArch/tree/main/campus-tasks

| Гілка | Що додано | Pull request |
|---|---|---|
| `main` | початкова структура (`.gitignore`, README) | — |
| `lab1-4-5-backend-client` | backend, клієнт, CRUD, стійкість | — |
| `fix/ci-and-docs` | CI у корені репозиторію, lint, jest, документація | [PR #1](https://github.com/IliaRadko17/WebAndArch/pull/1) |

## Висновок

Створено працюючий ланцюжок клієнт → бекенд → БД. Робота з Git через окремі гілки та pull request дозволяє переглядати зміни перед об'єднанням у `main`.
