# Architecture review

> Аналіз виконано до рефакторингу. Для кожної проблеми показано принцип, конкретний рядок коду, практичний ризик і напрям виправлення.

| Principle | Evidence (file:line) | Practical risk | Fix |
|---|---|---|---|
| Information hiding / Low coupling | `src/checkout/CheckoutController.ts:23` — CheckoutController вручну формує `StripePayload` і знає поля `id`, `amount`, `currency`, `metadata` | При зміні provider або payload-формату треба виправляти код у Checkout, хоча Checkout не повинен знати нічого про Stripe | Перенести формування payload всередину Payments; Checkout передає лише абстрактний запит на оплату |
| Dependency direction / Boundary violation | `src/orders/OrderService.ts:4` — Orders імпортує `StripeClient` та `StripePayload` із `payments/internal` | Orders залежить від implementation detail зовнішнього провайдера; зміна Stripe або додавання другого провайдера ламає Orders | Orders повинен викликати публічний API Payments, не знаючи про StripeClient |
| Ownership / Boundary violation | `src/payments/internal/StripeClient.ts:2` — Payments (StripeClient) імпортує `markOrderPaid` із `orders/internal` і напряму мутує Orders-дані | Цикл Orders ↔ Payments: зміна однієї сторони ламає іншу; не можна розуміти логіку Payments без читання Orders | Payments повертає результат оплати в Orders через явний return; Orders сам оновлює свій стан |
| Ownership / Invariant protection | `src/orders/OrderService.ts:22` — OrderService напряму змінює `database.stock` в обхід Inventory-модуля | Правило `available ≥ 0` нічим не захищене; будь-який модуль може обнулити залишок; при зміні логіки Inventory треба шукати всіх таємних клієнтів | Inventory сам захищає свій інваріант через операцію `reserve`; ніхто інший не пише до `database.stock` |
| Local reasoning / Pure function | `src/shared/calculateTotal.ts:11-22` — функція читає глобальний `runtimeConfig`, мутує вхідні `lines` (додає `lineTotal`) та пише у глобальний `auditLog` | Unit test мусить готувати три глобали; виклик непомітно змінює request data; результат функції залежить від hidden state ззовні | Передати `taxRate` і `discountPercent` явно; не мутувати lines; прибрати auditLog зсередини обчислення |
| High cohesion / DRY | `src/orders/mapPaymentStatus.ts`, `src/reports/mapPaymentStatus.ts`, `src/notifications/mapPaymentStatus.ts` — три ідентичні копії функції mapPaymentStatus | При додаванні нового статусу (`processing`) треба виправляти три незалежних файли; легко пропустити один, що дає inconsistency | Одне місце в Payments відповідає за перетворення provider response → нормалізований статус |
| Explicit contract | `src/inventory/StockRepository.ts:9` — `updateAvailable` приймає будь-яке `number`, не перевіряючи `available ≥ 0` | Будь-який виклик може встановити від'ємний залишок; Inventory не є джерелом правди для свого ж інваріанта | StockRepository або Inventory-сервіс перевіряє умову перед записом і кидає помилку якщо порушено |

## Change impact prediction (заповнити до реалізації change request)

**Requirement:** Підтримати другий payment provider і новий нормалізований статус `processing`. Існуючий Checkout API та поведінка `paid`/`failed` не змінюються. Provider-specific деталі не виходять за межі Payments.

**Expected files:**
- `src/payments/` — новий публічний контракт (interface + facade), перенесення та розширення mapPaymentStatus, новий adapter
- `src/orders/OrderService.ts` — прибрати пряму залежність від StripeClient/StripePayload
- `src/checkout/CheckoutController.ts` — прибрати формування StripePayload
- `src/shared/calculateTotal.ts` — зробити pure

**Modules that should not change:**
- `src/reports/` — не повинен знати про провайдерів
- `src/notifications/` — не повинен знати про провайдерів
- Публічний API CheckoutController (response shape) — не змінюється

## Actual impact (заповнити після реалізації)

**Actual files changed:**
- `src/payments/PaymentStatus.ts` — новий (normalized status type)
- `src/payments/PaymentsService.ts` — новий (public Payments API, provider selection)
- `src/payments/index.ts` — новий (re-exports public API for external consumers)
- `src/payments/internal/StripeClient.ts` — змінений (прибрано виклик `markOrderPaid`; додано `mapStripeStatus`)
- `src/payments/internal/PayPalClient.ts` — новий (другий provider adapter)
- `src/orders/OrderService.ts` — змінений (тепер використовує `PaymentsService` та `InventoryService`)
- `src/orders/mapPaymentStatus.ts` — змінений (реекспортує з `payments/index.ts`)
- `src/orders/internal/orderMutations.ts` — більше не використовується (StripeClient не викликає orders/internal)
- `src/inventory/StockRepository.ts` — замінений на `InventoryService` з операцією `reserve`
- `src/checkout/CheckoutController.ts` — змінений (no Stripe types; передає TaxOptions явно)
- `src/shared/calculateTotal.ts` — змінений (pure function, explicit TaxOptions)
- `src/notifications/mapPaymentStatus.ts` — змінений (реекспортує з `payments/index.ts`)
- `src/reports/mapPaymentStatus.ts` — змінений (реекспортує з `payments/index.ts`)
- `scripts/check-architecture.mjs` — новий (architecture fitness functions)
- `tests/paymentStatus.unit.test.ts` — новий
- `tests/level75.unit.test.ts` — новий
- `tests/level90.unit.test.ts` — новий

**Difference from prediction and explanation:**
- Передбачалось, що `reports/` і `notifications/` не зміняться — змінились, але лише в одному рядку (реекспорт замінює дублікат). Це підтверджує прогноз: їхня бізнес-логіка не змінилась.
- `src/orders/internal/orderMutations.ts` залишився у репозиторії, але більше не імпортується — функцію `markOrderPaid` замінив явний return у `PaymentsService`. Файл можна видалити, але залишено для ілюстрації до-/після.
- Fitness functions виявили, що `orders/mapPaymentStatus.ts` і аналоги все ще імпортували з `payments/internal` після першого кроку — довелось ввести `payments/index.ts` як проміжний рівень, чого не було в початковому прогнозі.
