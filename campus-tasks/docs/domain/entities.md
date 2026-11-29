# Сутності домену CampusTasks

## Піддомени

| Піддомен | Тип | Сутності |
|---|---|---|
| Identity (Користувачі) | Підтримуючий | `User` (облікові дані, ролі, токени) |
| Tasks (Завдання) | Ключовий (core) | `Task` |
| Submissions (Розв'язки) | Ключовий (core) | `Submission`, `Grade` (оцінка й коментар) |
| Notifications (майбутнє) | Підтримуючий | `Reminder` |

## Сутності та атрибути

### User
| Поле | Тип | Опис |
|---|---|---|
| id | string (`u-xxxxxxxx`) | Ідентифікатор |
| name | string ≤ 100 | Ім'я |
| email | string | Унікальний, зберігається в нижньому регістрі |
| role | `student` \| `teacher` | Роль; визначає права |
| passwordHash | string | Хеш scrypt із сіллю; **ніколи не повертається в API** і не входить у доменний клас |
| createdAt | datetime | Час реєстрації |

Методи: `isTeacher()`, `isStudent()`, `canCreateTasks()`, `toPublic()`, `User.validateRegistration(input)`.

### Task
| Поле | Тип | Опис |
|---|---|---|
| id | string (`t-xxxxxxxx`) | Ідентифікатор |
| title | string ≤ 120 | Назва (обов'язкова) |
| description | string | Опис |
| dueDate | date \| null | Дедлайн `YYYY-MM-DD` |
| priority | `low` \| `normal` \| `high` | Пріоритет |
| authorId | string \| null | Викладач-автор (null лише для записів, створених до появи авторизації) |
| createdAt / updatedAt | datetime | Службові мітки часу |

Методи: `Task.validate(input)`, `isOverdue(today)`, `isManagedBy(user)` (лише викладач-автор).

### Submission
| Поле | Тип | Опис |
|---|---|---|
| id | string (`s-xxxxxxxx`) | Ідентифікатор |
| taskId | string | Завдання, до якого належить розв'язок |
| studentId / studentName | string | Автор (береться з токена, а не з тіла запиту) |
| content | string ≤ 10000 | Текст відповіді |
| grade | int 0..100 \| null | Оцінка (інваріант: ціле число 0–100) |
| feedback | string ≤ 1000 \| null | Коментар викладача |
| gradedAt / gradedBy | datetime / string | Коли й ким оцінено |
| status | `submitted` \| `graded` | Виводиться з наявності оцінки |
| createdAt | datetime | Час відправки |

Методи: `Submission.validate(input)`, `validateGrade(input)`, `setGrade(value)`, `applyGrade({ grade, feedback, gradedBy, at })`.

## Зв'язки

- `Task` 1 — N `Submission` (розв'язок завжди належить одному завданню; видалення завдання видаляє розв'язки).
- `User(teacher)` створює `Task` і є його автором; `User(student)` створює `Submission`.
- `User(teacher)`-автор завдання оцінює `Submission` до цього завдання.

## Матриця прав

| Дія | Студент | Викладач-автор | Інший викладач |
|---|---|---|---|
| Переглянути завдання | так | так | так |
| Створити завдання | ні | так | так (власне) |
| Змінити/видалити завдання | ні | так | ні |
| Відправити розв'язок | так | ні | ні |
| Бачити розв'язки завдання | лише свої | всі | ні |
| Оцінити розв'язок | ні | так | ні |
