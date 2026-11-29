# ci-cd-demo (мій форк)

Навчальний мінімальний проєкт для практики з CI у GitHub Actions: функція `sum` + Jest-тести.

## Локальний запуск

Потрібен Node.js ≥ 18 (у CI використовується 20).

```bash
git clone https://github.com/<мій-логін>/ci-cd-demo.git
cd ci-cd-demo
npm ci
npm test            # звичайний запуск тестів
npm run test:ci     # тести + coverage (папка coverage/)
```

## CI (`.github/workflows/ci.yml`)

Запускається на **push** (будь-яка гілка) і **pull_request**. Кроки:

1. `actions/checkout`
2. `actions/setup-node` (Node 20) з кешем залежностей npm
3. `npm ci`
4. `npm run test:ci` — Jest із coverage
5. `actions/upload-artifact` — завантаження `coverage/` як артефакту запуску

Тести: [`test/sum.test.js`](test/sum.test.js) — додавання чисел та помилка на нечислових аргументах.

## Посилання

- Успішний запуск CI: _<вставте посилання на Actions run>_
