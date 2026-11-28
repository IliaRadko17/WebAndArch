import test from "node:test";
import assert from "node:assert/strict";
import { mapPayPalStatus } from "../src/payments/internal/PayPalClient.ts";
import { PaymentsService } from "../src/payments/PaymentsService.ts";
import { CheckoutController } from "../src/checkout/CheckoutController.ts";
import { database, resetDatabase } from "../src/database.ts";
import { auditLog, runtimeConfig } from "../src/config.ts";

// ── PayPal status mapping ────────────────────────────────────────────────────

test("mapPayPalStatus: COMPLETED → paid", () => {
  assert.equal(mapPayPalStatus({ capture_id: "pp_1", outcome: "COMPLETED" }), "paid");
});

test("mapPayPalStatus: PENDING_REVIEW → processing", () => {
  assert.equal(mapPayPalStatus({ capture_id: "pp_2", outcome: "PENDING_REVIEW" }), "processing");
});

test("mapPayPalStatus: DENIED → failed", () => {
  assert.equal(mapPayPalStatus({ capture_id: "pp_3", outcome: "DENIED" }), "failed");
});

// ── PaymentsService: provider switching ─────────────────────────────────────

test("PaymentsService: Stripe paid", async () => {
  const svc = new PaymentsService();
  const result = await svc.authorize({
    paymentToken: "tok_valid",
    amountMinorUnits: 10000,
    currency: "UAH",
    orderId: "o1",
    provider: "stripe",
  });
  assert.equal(result.status, "paid");
});

test("PaymentsService: Stripe failed", async () => {
  const svc = new PaymentsService();
  const result = await svc.authorize({
    paymentToken: "fail_card",
    amountMinorUnits: 10000,
    currency: "UAH",
    orderId: "o2",
    provider: "stripe",
  });
  assert.equal(result.status, "failed");
});

test("PaymentsService: PayPal paid", async () => {
  const svc = new PaymentsService();
  const result = await svc.authorize({
    paymentToken: "tok_valid",
    amountMinorUnits: 10000,
    currency: "UAH",
    orderId: "o3",
    provider: "paypal",
  });
  assert.equal(result.status, "paid");
});

test("PaymentsService: PayPal processing", async () => {
  const svc = new PaymentsService();
  const result = await svc.authorize({
    paymentToken: "review_tok",
    amountMinorUnits: 10000,
    currency: "UAH",
    orderId: "o4",
    provider: "paypal",
  });
  assert.equal(result.status, "processing");
});

test("PaymentsService: PayPal failed", async () => {
  const svc = new PaymentsService();
  const result = await svc.authorize({
    paymentToken: "decline_tok",
    amountMinorUnits: 10000,
    currency: "UAH",
    orderId: "o5",
    provider: "paypal",
  });
  assert.equal(result.status, "failed");
});

// ── Checkout: provider-specific details do not leak into response ─────────────

test.beforeEach(() => {
  resetDatabase();
  auditLog.length = 0;
  runtimeConfig.taxRate = 0.2;
  runtimeConfig.discountPercent = 0;
  database.stock.set("book", { productId: "book", available: 5 });
});

test("Checkout response is stable regardless of provider", async () => {
  const response = await new CheckoutController().checkout({
    orderId: "order-90",
    paymentToken: "tok_valid",
    currency: "UAH",
    lines: [{ productId: "book", unitPrice: 100, quantity: 1 }],
  });

  // Only normalized fields in the public response — no Stripe or PayPal fields
  const keys = Object.keys(response).sort();
  assert.deepEqual(keys, ["orderId", "paymentStatus", "status", "total"]);
  assert.ok(!("charge_id" in response));
  assert.ok(!("capture_id" in response));
});
