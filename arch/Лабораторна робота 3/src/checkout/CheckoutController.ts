import { calculateTotal, type CartLine } from "../shared/calculateTotal.ts";
import { OrderService } from "../orders/OrderService.ts";
import { auditLog, runtimeConfig } from "../config.ts";
import type { PaymentRequest } from "../payments/PaymentsService.ts";

export type CheckoutRequest = {
  orderId: string;
  paymentToken: string;
  currency: string;
  lines: CartLine[];
};

export class CheckoutController {
  private readonly orders: OrderService;

  constructor(orders = new OrderService()) {
    this.orders = orders;
  }

  async checkout(request: CheckoutRequest) {
    // Pure calculation — globals are read at the orchestration boundary, not inside the function.
    const total = calculateTotal(request.lines, {
      taxRate: runtimeConfig.taxRate,
      discountPercent: runtimeConfig.discountPercent,
    });

    // Audit side-effect belongs to the orchestration layer, not inside calculateTotal.
    auditLog.push(`total_calculated:${total}`);

    // Provider-neutral payment request; no Stripe-specific fields here.
    const paymentRequest: PaymentRequest = {
      paymentToken: request.paymentToken,
      amountMinorUnits: Math.round(total * 100),
      currency: request.currency,
      orderId: request.orderId,
    };

    const order = await this.orders.placeOrder(
      request.orderId,
      request.lines,
      total,
      paymentRequest,
    );

    return {
      orderId: order.id,
      status: order.status,
      total: order.total,
      paymentStatus: order.paymentStatus,
    };
  }
}
