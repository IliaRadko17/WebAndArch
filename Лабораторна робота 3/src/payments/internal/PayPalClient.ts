import type { PaymentStatus } from "../PaymentStatus.ts";

export type PayPalPayload = {
  token: string;
  amount_cents: number;
  currency_code: string;
  reference: string;
};

export type PayPalResponse = {
  capture_id: string;
  outcome: "COMPLETED" | "PENDING_REVIEW" | "DENIED";
};

export class PayPalClient {
  async captureOrder(payload: PayPalPayload): Promise<PayPalResponse> {
    // Deterministic stub: "decline_" prefix triggers DENIED, "review_" triggers PENDING_REVIEW.
    let outcome: PayPalResponse["outcome"] = "COMPLETED";
    if (payload.token.startsWith("decline_")) outcome = "DENIED";
    else if (payload.token.startsWith("review_")) outcome = "PENDING_REVIEW";
    return { capture_id: `paypal_${payload.token}`, outcome };
  }
}

/**
 * Maps PayPal-specific outcome to the normalized PaymentStatus.
 */
export function mapPayPalStatus(response: PayPalResponse): PaymentStatus {
  if (response.outcome === "COMPLETED") return "paid";
  if (response.outcome === "PENDING_REVIEW") return "processing";
  return "failed";
}
