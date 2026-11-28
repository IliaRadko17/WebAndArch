/**
 * Public exports of the Payments module.
 *
 * Consumers outside this module import only from here.
 * `payments/internal/*` is off-limits to other modules.
 */
export type { PaymentStatus } from "./PaymentStatus.ts";
export type { PaymentRequest, PaymentResult } from "./PaymentsService.ts";
export { PaymentsService } from "./PaymentsService.ts";

/**
 * Re-export the authoritative Stripe status mapper as a public utility.
 * Other modules (orders, reports, notifications) use this instead of importing from internal.
 */
export { mapStripeStatus } from "./internal/StripeClient.ts";
