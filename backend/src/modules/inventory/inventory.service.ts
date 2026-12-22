import { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { PeriodQuery, dateRangeFilter } from "../../lib/dates";
import { pageWindow, paginate, parsePage } from "../../lib/pagination";
import { ZERO, assertUnitAllowsQuantity, lineTotal, roundMoney, toDecimal } from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { recordStockTransaction, runStockOperation } from "../transactions";
import { CreateSessionInput } from "./inventory.schema";

const ADJUSTMENT_REASON = "Розбіжність при інвентаризації";

const sessionInclude = {
  user: { select: { id: true, full_name: true } },
  transaction: { select: { id: true } },
  counts: {
    include: { product: { select: { id: true, sku: true, name: true, category: true, unit: true } } },
    orderBy: [{ product: { category: "asc" } }, { product: { name: "asc" } }],
  },
} satisfies Prisma.InventorySessionInclude;

type SessionRecord = Prisma.InventorySessionGetPayload<{ include: typeof sessionInclude }>;

function presentSession(session: SessionRecord) {
  let shortage = ZERO;
  let surplus = ZERO;
  for (const count of session.counts) {
    const value = count.difference.mul(count.price);
    if (value.lessThan(ZERO)) {
      shortage = shortage.add(value.abs());
    } else {
      surplus = surplus.add(value);
    }
  }

  return {
    ...session,
    counts: session.counts.map((count) => ({ ...count, difference_value: lineTotal(count.difference, count.price) })),
    positions: session.counts.length,
    mismatches: session.counts.filter((count) => !count.difference.isZero()).length,
    shortage_value: roundMoney(shortage),
    surplus_value: roundMoney(surplus),
  };
}

export async function createSession(userId: string, input: CreateSessionInput) {
  return runStockOperation(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: input.counts.map((count) => count.product_id) } } });
    const productsById = new Map(products.map((product) => [product.id, product]));

    const counts = input.counts.map((count) => {
      const product = productsById.get(count.product_id);
      if (!product) {
        throw new AppError(400, "Одна з позицій інвентаризації не існує");
      }
      const actual = toDecimal(count.actual_qty);
      assertUnitAllowsQuantity(product, actual);
      const expected = count.expected_qty === undefined ? product.quantity : toDecimal(count.expected_qty);
      return { product, expected, actual, difference: actual.sub(expected) };
    });

    const mismatches = counts.filter((count) => !count.difference.isZero());
    const adjustment =
      mismatches.length > 0
        ? await recordStockTransaction(tx, {
            type: TransactionType.ADJUSTMENT,
            user_id: userId,
            reason: ADJUSTMENT_REASON,
            lines: mismatches.map((count) => ({
              product_id: count.product.id,
              quantity: count.difference,
              price: count.product.purchase_price,
            })),
          })
        : null;

    const session = await tx.inventorySession.create({
      data: {
        user_id: userId,
        note: input.note || null,
        transaction_id: adjustment?.transaction.id ?? null,
        counts: {
          create: counts.map((count) => ({
            product_id: count.product.id,
            expected_qty: count.expected,
            actual_qty: count.actual,
            difference: count.difference,
            price: count.product.purchase_price,
          })),
        },
      },
      include: sessionInclude,
    });

    return { result: presentSession(session), notifications: adjustment?.notifications ?? [] };
  });
}

export async function listSessions(query: PeriodQuery & { page?: string }) {
  const where: Prisma.InventorySessionWhereInput = { created_at: dateRangeFilter(query) };

  const page = parsePage(query.page);
  const [total, sessions] = await Promise.all([
    prisma.inventorySession.count({ where }),
    prisma.inventorySession.findMany({ where, include: sessionInclude, orderBy: { created_at: "desc" }, ...pageWindow(page) }),
  ]);

  return paginate(sessions.map(presentSession), total, page);
}

export async function getSessionById(id: string) {
  const session = await prisma.inventorySession.findUnique({ where: { id }, include: sessionInclude });
  if (!session) {
    throw new AppError(404, "Інвентаризацію не знайдено");
  }
  return presentSession(session);
}
