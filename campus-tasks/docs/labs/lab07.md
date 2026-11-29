# Практична 7 — CI/CD (GitHub Actions)

## Мета

Автоматично перевіряти кожну зміну (lint, тести) та публікувати образ сервісу в container registry.

## Що зроблено

Workflow [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml):

| Job | Коли | Кроки |
|---|---|---|
| `lint + test` | кожен push і pull request | checkout → Node 22 з кешем npm → `npm ci` → `npm run lint` → `npm run test:ci` (coverage) → підсумок покриття в Job Summary → артефакт `coverage` |
| `build & push image (GHCR)` | push у `main` або тег `vX.Y.Z`, лише після зеленого `lint + test` | buildx → login у GHCR → теги → збірка й публікація образу |

Образ: `ghcr.io/iliaradko17/webandarch-api`. Теги: `sha-<commit>`, `latest` (для `main`), `X.Y.Z` (для тегів `vX.Y.Z`).

Додатково: мінімальні `permissions` (`packages: write` лише в job публікації), `concurrency` зі скасуванням застарілих запусків, `timeout-minutes`, [Dependabot](../../../.github/dependabot.yml).

## Посилання для здачі

| Що | Посилання |
|---|---|
| Репозиторій | https://github.com/IliaRadko17/WebAndArch/tree/main/campus-tasks |
| Успішний запуск CI/CD | https://github.com/IliaRadko17/WebAndArch/actions/workflows/ci.yml |
| Пакет образу в GHCR | https://github.com/users/IliaRadko17/packages/container/package/webandarch-api |

Бейдж статусу є на початку [`README.md`](../../README.md).


*Вкладка Actions: зелений запуск CI/CD (скріншот за бажанням).*

## Запуск опублікованого образу

```bash
docker pull ghcr.io/iliaradko17/webandarch-api:latest
docker run --rm -p 8080:8080 ghcr.io/iliaradko17/webandarch-api:latest
```

## Форк ci-cd-demo (базовий рівень)

| Що | Посилання |
|---|---|
| Мій форк `ci-cd-demo` | https://github.com/IliaRadko17/ci-cd-demo |
| Успішний запуск CI у форку | [https://github.com/IliaRadko17/ci-cd-demo/actions](https://github.com/IliaRadko17/WebAndArch/actions/runs/46253413204) |

У форку оновлено `ci.yml`: тригери push і pull_request, Node 20 з кешем, `npm ci`, тести з coverage, `upload-artifact`; додано `README` із кроками локального запуску.

## Висновок

Кожна зміна автоматично перевіряється, а готовий образ потрапляє в registry без ручних кроків; образи мають відстежувані теги за комітом і версією.
