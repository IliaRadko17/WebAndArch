# Decision log

> Кожен запис: 80–120 слів. Назва принципу без причинно-наслідкового пояснення не зараховується.

---

## Decision 1: Єдине місце маппінгу payment status

**Problem:** `mapPaymentStatus` дублювалась у `orders/`, `reports/` та `notifications/` — три ідентичні файли з однаковою логікою перетворення Stripe-стану.

**Evidence:** `src/orders/mapPaymentStatus.ts`, `src/reports/mapPaymentStatus.ts`, `src/notifications/mapPaymentStatus.ts` — повні дублікати.

**Decision:** Авторитетний маппер `mapStripeStatus` живе в `payments/internal/StripeClient.ts`; зовнішні модулі реекспортують його через `payments/index.ts`.

**Why:** При додаванні нового статусу (`processing`) достатньо змінити одне місце; неможливо отримати inconsistency між модулями.

**Alternative:** Shared util у `src/shared/`.

**Why rejected:** `shared/` не має чіткого власника і погіршує dependency direction — усі модулі стають залежними від спільного файлу, який змінює будь-хто.

**Trade-off:** Маппер тепер прив'язаний до Payments; якщо з'явиться потреба у provider-agnostic маппінгу без Payments, знадобиться рефакторинг.

**Verification:** Unit tests у `tests/paymentStatus.unit.test.ts` перевіряють paid, processing, failed та unknown-стан.

---

## Decision 2: Pure функція calculateTotal

**Problem:** `calculateTotal` читала глобальний `runtimeConfig`, мутувала вхідні `lines` (додавала `lineTotal`) та писала в глобальний `auditLog` — три приховані side effects.

**Evidence:** `src/shared/calculateTotal.ts:11-22` — `runtimeConfig`, `line.lineTotal =`, `auditLog.push`.

**Decision:** Функція приймає `TaxOptions` явним аргументом, не мутує lines і не логує. Audit logging виконується в `CheckoutController` після отримання результату.

**Why:** Unit test більше не потребує підготовки трьох глобалів; результат залежить лише від аргументів; виклик не має прихованих наслідків.

**Alternative:** Залишити мутацію `lineTotal` для зручності.

**Why rejected:** Мутація вхідного масиву — неочевидний контракт; тест не може відокремити calculation від side effect.

**Trade-off:** Caller повинен явно передати taxRate і discountPercent; незначне збільшення бойлерплейту в CheckoutController.

**Verification:** `tests/level75.unit.test.ts` — тест "does not mutate input lines" та "deterministic result".

---

## Decision 3: Inventory ownership — операція reserve

**Problem:** `OrderService` напряму писав у `database.stock`, обходячи Inventory-модуль. Invariant `available >= 0` ніким не захищався.

**Evidence:** `src/orders/OrderService.ts:22` (оригінал) — `database.stock.set(...)` всередині Orders.

**Decision:** `InventoryService.reserve()` — єдиний метод для зменшення залишків. Він валідує всі рядки до першого запису (all-or-nothing) і кидає помилку якщо будь-який продукт недоступний.

**Why:** Зміна правила резервування (наприклад, soft-reserve або окрема БД) потребує змін лише в Inventory.

**Alternative:** StockRepository з перевіркою в сеттері.

**Why rejected:** Repository-рівень занадто низький для доменного правила; all-or-nothing потребує перегляду всіх рядків разом.

**Trade-off:** `reserve` є атомарним лише в рамках in-memory Map; при переході на реальну БД потрібна транзакція.

**Verification:** `tests/level75.unit.test.ts` — "throws on insufficient stock without partial mutation".

---

## Decision 4: Публічний контракт Payments + видалення циклу Orders ↔ Payments

**Problem:** `StripeClient` імпортував `markOrderPaid` з `orders/internal` і мутував Orders-дані безпосередньо. `OrderService` імпортував `StripeClient` з `payments/internal`. Утворювався dependency cycle.

**Evidence:** `src/payments/internal/StripeClient.ts:2`, `src/orders/OrderService.ts:4` (оригінал).

**Decision:** `PaymentsService` (публічний API) приймає `PaymentRequest` і повертає `PaymentResult`. `OrderService` використовує лише цей контракт. `StripeClient` більше не знає про Orders.

**Why:** Кожен модуль змінюється незалежно; напрям залежності: Checkout → Orders → Payments (односпрямований).

**Alternative:** Event/callback для зворотного виклику з Payments до Orders.

**Why rejected:** Надлишкова складність для синхронного flow; не усуває coupling, лише перекладає його на event bus.

**Trade-off:** `PaymentsService` координує вибір провайдера; при зростанні числа провайдерів клас може стати God Object.

**Verification:** `npm run check:architecture` перевіряє відсутність cross-module internal imports та циклів.

---

## Decision 5: Другий payment provider (PayPal adapter)

**Problem:** Потрібно підтримати другий provider без змін у Checkout, Orders, Reports або Notifications.

**Evidence:** Завдання change request у практичній роботі 3 (рівень 90).

**Decision:** `PayPalClient` та `mapPayPalStatus` реалізовані в `payments/internal/PayPalClient.ts`. `PaymentsService` отримує необов'язковий параметр `provider` у `PaymentRequest` і делегує до відповідного internal adapter. Consumers нічого не знають про провайдера.

**Why:** Вибір провайдера — implementation detail Payments; consumers публікують лише токен і суму.

**Alternative:** Передати adapter як залежність у конструктор `PaymentsService`.

**Why rejected:** Для навчального контексту це ускладнює DI без реальної переваги; provider enum у request є достатньо явним контрактом.

**Trade-off:** `PaymentsService` містить if/else по провайдеру. При трьох і більше провайдерах варто перейти на Strategy/Registry.

**Verification:** `tests/level90.unit.test.ts` — paid, processing, failed для обох adapters; response shape не містить provider-specific полів.

