import { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { withLineTotals } from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { CreateSupplierInput, UpdateSupplierInput } from "./suppliers.schema";

const RECENT_DELIVERIES = 20;

const supplierInclude = {
  _count: { select: { products: true, transactions: true } },
} satisfies Prisma.SupplierInclude;

export async function ensureSupplierExists(client: Prisma.TransactionClient, id: string) {
  const supplier = await client.supplier.findUnique({ where: { id }, select: { id: true } });
  if (!supplier) {
    throw new AppError(400, "Вказаного постачальника не існує");
  }
}

export async function listSuppliers(search?: string) {
  const suppliers = await prisma.supplier.findMany({
    where: search ? { name: { contains: search, mode: "insensitive" } } : undefined,
    include: supplierInclude,
    orderBy: { name: "asc" },
  });

  return suppliers.map(({ _count, ...supplier }) => ({
    ...supplier,
    products_count: _count.products,
    deliveries_count: _count.transactions,
  }));
}

export async function getSupplierById(id: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      ...supplierInclude,
      products: {
        where: { is_active: true },
        select: { id: true, sku: true, name: true, unit: true, quantity: true, min_threshold: true },
        orderBy: { name: "asc" },
      },
      transactions: {
        where: { type: TransactionType.INCOMING },
        include: { items: { select: { quantity: true, ordered_quantity: true, price: true } } },
        orderBy: { created_at: "desc" },
        take: RECENT_DELIVERIES,
      },
    },
  });

  if (!supplier) {
    throw new AppError(404, "Постачальника не знайдено");
  }

  const { _count, transactions, ...rest } = supplier;

  return {
    ...rest,
    products_count: _count.products,
    deliveries_count: _count.transactions,
    deliveries: transactions.map((transaction) => {
      const shortItems = transaction.items.filter(
        (item) => item.ordered_quantity !== null && item.quantity.lessThan(item.ordered_quantity),
      ).length;
      return {
        id: transaction.id,
        created_at: transaction.created_at,
        items_count: transaction.items.length,
        short_items: shortItems,
        total_amount: withLineTotals(transaction.items).total_amount,
      };
    }),
  };
}

async function ensureExists(id: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id }, select: { id: true } });
  if (!supplier) {
    throw new AppError(404, "Постачальника не знайдено");
  }
}

export async function createSupplier(input: CreateSupplierInput) {
  return prisma.supplier.create({
    data: { name: input.name, contact_info: input.contact_info ?? null },
  });
}

export async function updateSupplier(id: string, input: UpdateSupplierInput) {
  await ensureExists(id);
  return prisma.supplier.update({
    where: { id },
    data: { name: input.name, contact_info: input.contact_info },
  });
}

export async function deleteSupplier(id: string) {
  await ensureExists(id);

  const [products, transactions, orders] = await Promise.all([
    prisma.product.count({ where: { supplier_id: id } }),
    prisma.transaction.count({ where: { supplier_id: id } }),
    prisma.purchaseOrder.count({ where: { supplier_id: id } }),
  ]);

  if (products + transactions + orders > 0) {
    throw new AppError(409, "Постачальника не можна видалити: є пов'язані позиції, поставки або замовлення");
  }

  await prisma.supplier.delete({ where: { id } });
}
