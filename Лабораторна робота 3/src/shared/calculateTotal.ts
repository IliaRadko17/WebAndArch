export type CartLine = {
  productId: string;
  unitPrice: number;
  quantity: number;
  lineTotal?: number;
};

export type TaxOptions = {
  taxRate: number;
  discountPercent: number;
};

/**
 * Calculates the order total.
 *
 * Pure function: all inputs are explicit, input lines are not mutated,
 * no side effects (no globals read, no logging performed here).
 *
 * Side effects such as audit logging belong at the orchestration layer
 * (caller's responsibility after receiving the result).
 */
export function calculateTotal(lines: CartLine[], options: TaxOptions): number {
  let subtotal = 0;

  for (const line of lines) {
    subtotal += line.unitPrice * line.quantity;
  }

  const discounted = subtotal * (1 - options.discountPercent / 100);
  return Number((discounted * (1 + options.taxRate)).toFixed(2));
}
