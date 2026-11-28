import { database } from "../database.ts";
import type { CartLine } from "../shared/calculateTotal.ts";
import { PaymentsService, type PaymentRequest } from "../payments/PaymentsService.ts";
import { InventoryService } from "../inventory/StockRepository.ts";

export class OrderService {
  private readonly payments: PaymentsService;
  private readonly inventory: InventoryService;

  constructor(
    payments = new PaymentsService(),
    inventory = new InventoryService(),
  ) {
    this.payments = payments;
    this.inventory = inventory;
  }

  async placeOrder(
    orderId: string,
    lines: CartLine[],
    total: number,
    paymentRequest: PaymentRequest,
  ) {
    // Inventory owns the reservation and its invariant; Orders does not touch stock directly.
    this.inventory.reserve(lines.map((l) => ({ productId: l.productId, quantity: l.quantity })));

    database.orders.set(orderId, { id: orderId, status: "created", total });

    // Payments public API — no Stripe details here.
    const paymentResult = await this.payments.authorize(paymentRequest);
    const paymentStatus = paymentResult.status;

    const order = database.orders.get(orderId)!;
    order.paymentStatus = paymentStatus;
    order.status = paymentStatus === "paid" ? "confirmed" : "payment_pending";
    return { ...order };
  }
}


