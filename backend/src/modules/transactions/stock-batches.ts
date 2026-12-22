import { Prisma } from "@prisma/client";
import { addDays, businessDate, endOfBusinessDay } from "../../lib/dates";
import { ZERO } from "../../lib/quantities";

export interface NewBatch {
  product: { id: string; shelf_life_days: number | null };
  quantity: Prisma.Decimal;
  transactionItemId: string;
  expiresOn?: string;
}

export function resolveExpiry(receivedAt: Date, shelfLifeDays: number | null, expiresOn?: string): Date | null {
  if (expiresOn) {
    return endOfBusinessDay(expiresOn);
  }
  if (shelfLifeDays === null) {
    return null;
  }
  return endOfBusinessDay(addDays(businessDate(receivedAt), shelfLifeDays));
}

export async function addBatch(tx: Prisma.TransactionClient, batch: NewBatch) {
  const receivedAt = new Date();
  await tx.stockBatch.create({
    data: {
      product_id: batch.product.id,
      transaction_item_id: batch.transactionItemId,
      initial_qty: batch.quantity,
      remaining_qty: batch.quantity,
      received_at: receivedAt,
      expires_at: resolveExpiry(receivedAt, batch.product.shelf_life_days, batch.expiresOn),
    },
  });
}

export async function consumeBatches(tx: Prisma.TransactionClient, productId: string, quantity: Prisma.Decimal) {
  const batches = await tx.stockBatch.findMany({
    where: { product_id: productId, remaining_qty: { gt: 0 } },
    orderBy: [{ expires_at: { sort: "asc", nulls: "last" } }, { received_at: "asc" }],
  });

  let left = quantity;
  for (const batch of batches) {
    if (left.lessThanOrEqualTo(ZERO)) {
      return;
    }
    const taken = Prisma.Decimal.min(batch.remaining_qty, left);
    await tx.stockBatch.update({ where: { id: batch.id }, data: { remaining_qty: batch.remaining_qty.sub(taken) } });
    left = left.sub(taken);
  }
}
