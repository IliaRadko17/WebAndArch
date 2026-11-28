/**
 * Normalized payment status exposed to the rest of the system.
 * All provider-specific status names stay inside payments/internal.
 */
export type PaymentStatus = "paid" | "processing" | "failed";
