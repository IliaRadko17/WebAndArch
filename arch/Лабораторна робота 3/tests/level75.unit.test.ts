import test from "node:test";
import assert from "node:assert/strict";
import { calculateTotal } from "../src/shared/calculateTotal.ts";
import { InventoryService } from "../src/inventory/StockRepository.ts";
import { CheckoutController } from "../src/checkout/CheckoutController.ts";
import { database, resetDatabase } from "../src/database.ts";
import { auditLog, runtimeConfig } from "../src/config.ts";

// ── calculateTotal: pure function ──────────────────────────────────────────

test("calculateTotal: does not mutate input lines", () => {
  const lines = [{ productId: "a", unitPrice: 100, quantity: 2 }];
  const linesBefore = JSON.stringify(lines);
  calculateTotal(lines, { taxRate: 0.2, discountPercent: 0 });
  assert.equal(JSON.stringify(lines), linesBefore, "input lines must not be mutated");
});

test("calculateTotal: returns deterministic result from explicit inputs", () => {
  const lines = [{ productId: "a", unitPrice: 100, quantity: 2 }];
  const result1 = calculateTotal(lines, { taxRate: 0.2, discountPercent: 0 });
  const result2 = calculateTotal(lines, { taxRate: 0.2, discountPercent: 0 });
  assert.equal(result1, result2);
  assert.equal(result1, 240);
});

test("calculateTotal: different tax options produce different results", () => {
  const lines = [{ productId: "a", unitPrice: 100, quantity: 1 }];
  const r1 = calculateTotal(lines, { taxRate: 0.1, discountPercent: 0 });
  const r2 = calculateTotal(lines, { taxRate: 0.2, discountPercent: 0 });
  assert.notEqual(r1, r2);
});

test("calculateTotal: discount reduces total", () => {
  const lines = [{ productId: "a", unitPrice: 100, quantity: 1 }];
  const withDiscount = calculateTotal(lines, { taxRate: 0.2, discountPercent: 10 });
  const withoutDiscount = calculateTotal(lines, { taxRate: 0.2, discountPercent: 0 });
  assert.ok(withDiscount < withoutDiscount);
});

// ── Inventory: reserve is all-or-nothing ────────────────────────────────────

test.beforeEach(() => {
  resetDatabase();
  auditLog.length = 0;
  runtimeConfig.taxRate = 0.2;
  runtimeConfig.discountPercent = 0;
  database.stock.set("book", { productId: "book", available: 5 });
  database.stock.set("pen", { productId: "pen", available: 2 });
});

test("Inventory.reserve: reduces available on success", () => {
  const inv = new InventoryService();
  inv.reserve([{ productId: "book", quantity: 3 }]);
  assert.equal(database.stock.get("book")?.available, 2);
});

test("Inventory.reserve: throws on insufficient stock without partial mutation", () => {
  const inv = new InventoryService();
  // book=5 (ok), pen=2 but we request 10 → should fail without touching book
  assert.throws(
    () => inv.reserve([
      { productId: "book", quantity: 3 },
      { productId: "pen", quantity: 10 },
    ]),
    /Insufficient stock/,
  );
  // book must NOT have been changed — all-or-nothing
  assert.equal(database.stock.get("book")?.available, 5, "book stock must not be partially reserved");
});

// ── Checkout: stable public response ──────────────────────────────────────

test("Checkout public response shape is stable after refactoring", async () => {
  database.stock.set("book", { productId: "book", available: 5 });
  const response = await new CheckoutController().checkout({
    orderId: "order-stable",
    paymentToken: "tok_valid",
    currency: "UAH",
    lines: [{ productId: "book", unitPrice: 100, quantity: 2 }],
  });

  assert.ok("orderId" in response);
  assert.ok("status" in response);
  assert.ok("total" in response);
  assert.ok("paymentStatus" in response);
  assert.equal(response.status, "confirmed");
  assert.equal(response.paymentStatus, "paid");
});
