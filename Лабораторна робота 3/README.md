# Architecture Lab 3

Рефакторинг checkout backend — практична робота з архітектури ПЗ.

## Запуск

Потрібен Node.js 22.18 або новіший. Встановлювати залежності не потрібно.

```bash
npm test                  # 23 тести (functional + unit)
npm start                 # демо-запуск checkout
npm run check:architecture  # перевірка архітектурних правил
```

## Структура

```text
src/
  checkout/         CheckoutController — orchestration
  orders/           OrderService — order lifecycle
  payments/
    index.ts        публічний API (єдина точка входу для зовнішніх модулів)
    PaymentsService.ts  вибір провайдера, публічний контракт
    PaymentStatus.ts    нормалізований тип статусу
    internal/
      StripeClient.ts   Stripe adapter + mapStripeStatus
      PayPalClient.ts   PayPal adapter + mapPayPalStatus
  inventory/        InventoryService — reserve операція, захист інваріанту
  shared/           calculateTotal — pure function
  notifications/    (реекспортує статус з payments/index)
  reports/          (реекспортує статус з payments/index)
tests/
  checkout.functional.test.ts   стартові тести (збережені без змін)
  paymentStatus.unit.test.ts    рівень 60 — unit tests для mapStripeStatus
  level75.unit.test.ts          рівень 75 — pure calculateTotal, Inventory reserve
  level90.unit.test.ts          рівень 90 — обидва providers, response shape
scripts/
  check-architecture.mjs        fitness functions
REVIEW.md           архітектурний аналіз + prediction + actual impact
DECISIONS.md        журнал рішень (5 рішень + AI review)
ADR-001-payments-boundary.md  рішення про межу Payments модуля
```

## Що виправлено (коротко)

| Проблема | Виправлення |
|---|---|
| 3 копії mapPaymentStatus | Єдиний `mapStripeStatus` у `payments/internal`, реекспорт через `payments/index.ts` |
| Checkout знав про `StripePayload` | `CheckoutController` передає `PaymentRequest` (provider-neutral) |
| OrderService імпортував `StripeClient` | Orders використовує лише `PaymentsService` (public API) |
| StripeClient викликав `markOrderPaid` | StripeClient повертає результат; Orders сам оновлює стан |
| Orders писав у `database.stock` напряму | `InventoryService.reserve()` — єдиний власник stock invariant |
| `calculateTotal` мутувала аргументи і читала globals | Pure function з явними `TaxOptions`; logging — у caller |
| Немає автоматичної перевірки меж | `npm run check:architecture` — 3 правила, ненульовий exit code при порушенні |

## Архітектурні правила (fitness functions)

`npm run check:architecture` перевіряє:
1. Жоден модуль не імпортує `*/internal/*` іншого модуля
2. Orders та Checkout не пишуть до `database.stock` напряму
3. Відсутні dependency cycles у локальних imports
