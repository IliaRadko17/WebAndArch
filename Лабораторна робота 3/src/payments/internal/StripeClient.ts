import type { PaymentStatus } from "../PaymentStatus.ts";

export type StripePayload = {
  id: string;
  amount: number;
  currency: string;
  metadata: { orderId: string };
};

export type StripeResponse = {
  charge_id: string;
  state: "succeeded" | "requires_action" | "declined";
};

export class StripeClient {
  async createCharge(payload: StripePayload): Promise<StripeResponse> {
    const state = payload.id.startsWith("fail_") ? "declined" : "succeeded";
    return { charge_id: `ch_${payload.id}`, state };
  }
}

/**
 * Maps Stripe-specific response state to the normalized PaymentStatus.
 * This is the single source of truth for Stripe → system status translation.
 */
export function mapStripeStatus(response: StripeResponse): PaymentStatus {
  if (response.state === "succeeded") return "paid";
  if (response.state === "requires_action") return "processing";
  return "failed";
}
