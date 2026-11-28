import test from "node:test";
import assert from "node:assert/strict";
import { mapStripeStatus } from "../src/payments/internal/StripeClient.ts";

test("mapStripeStatus: succeeded → paid", () => {
  assert.equal(
    mapStripeStatus({ charge_id: "ch_1", state: "succeeded" }),
    "paid",
  );
});

test("mapStripeStatus: requires_action → processing", () => {
  assert.equal(
    mapStripeStatus({ charge_id: "ch_2", state: "requires_action" }),
    "processing",
  );
});

test("mapStripeStatus: declined → failed", () => {
  assert.equal(
    mapStripeStatus({ charge_id: "ch_3", state: "declined" }),
    "failed",
  );
});

test("mapStripeStatus: unknown state → failed (safe default)", () => {
  // Any unrecognized state must map to 'failed' to avoid exposing unknown states
  // to consumers. This is the safe default: better to reject than silently succeed.
  const result = mapStripeStatus({
    charge_id: "ch_unknown",
    state: "unknown_future_state" as never,
  });
  assert.equal(result, "failed");
});
