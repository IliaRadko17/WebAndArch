import { database } from "../database.ts";

export type ReserveLine = { productId: string; quantity: number };

/**
 * Inventory module — single owner of stock data and the `available >= 0` invariant.
 *
 * No other module reads or writes `database.stock` directly.
 */
export class InventoryService {
  /**
   * Atomically reserves the requested quantities for all lines.
   *
   * Either all lines are reserved, or none are (all-or-nothing).
   * Throws if any product is unavailable or stock is insufficient.
   */
  reserve(lines: ReserveLine[]): void {
    // Validate all lines first — no partial mutations
    for (const line of lines) {
      const row = database.stock.get(line.productId);
      if (!row || row.available < line.quantity) {
        throw new Error(`Insufficient stock for ${line.productId}`);
      }
    }

    // Apply all decrements only after full validation
    for (const line of lines) {
      const row = database.stock.get(line.productId)!;
      database.stock.set(line.productId, {
        productId: line.productId,
        available: row.available - line.quantity,
      });
    }
  }
}
