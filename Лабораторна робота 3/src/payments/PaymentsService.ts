import type { PaymentStatus } from "./PaymentStatus.ts";
import { StripeClient, mapStripeStatus } from "./internal/StripeClient.ts";
import { PayPalClient, mapPayPalStatus } from "./internal/PayPalClient.ts";

/**
 * Payment request — provider-neutral contract used by Checkout / Orders.
 * No provider-specific fields are exposed here.
 */
export type PaymentRequest = {
  /** Opaque provider token received from the client. */
  paymentToken: string;
  /** Amount in the smallest currency unit (e.g. kopecks for UAH). */
  amountMinorUnits: number;
  currency: string;
  orderId: string;
  /** Optional: selects the payment provider. Defaults to "stripe". */
  provider?: "stripe" | "paypal";
};

/**
 * Payment result — the only thing consumers outside Payments need to know.
 */
export type PaymentResult = {
  status: PaymentStatus;
  /** Internal provider reference, stored for audit purposes. */
  providerRef: string;
};

/**
 * Public Payments API.
 *
 * Checkout and Orders interact exclusively with this class.
 * Everything in payments/internal is an implementation detail.
 */
export class PaymentsService {
  private readonly stripe: StripeClient;
  private readonly paypal: PayPalClient;

  constructor(stripe = new StripeClient(), paypal = new PayPalClient()) {
    this.stripe = stripe;
    this.paypal = paypal;
  }

  async authorize(request: PaymentRequest): Promise<PaymentResult> {
    const provider = request.provider ?? "stripe";

    if (provider === "paypal") {
      const payload = {
        token: request.paymentToken,
        amount_cents: request.amountMinorUnits,
        currency_code: request.currency,
        reference: request.orderId,
      };
      const response = await this.paypal.captureOrder(payload);
      return {
        status: mapPayPalStatus(response),
        providerRef: response.capture_id,
      };
    }

    // Default: Stripe
    const stripePayload = {
      id: request.paymentToken,
      amount: request.amountMinorUnits,
      currency: request.currency,
      metadata: { orderId: request.orderId },
    };
    const response = await this.stripe.createCharge(stripePayload);
    return {
      status: mapStripeStatus(response),
      providerRef: response.charge_id,
    };
  }
}
