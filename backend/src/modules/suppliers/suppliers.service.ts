import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { CreateSupplierInput, UpdateSupplierInput } from "./suppliers.schema";

export async function listSuppliers(search?: string) {
  return prisma.supplier.findMany({
    where: search ? { name: { contains: search, mode: "insensitive" } } : undefined,
    orderBy: { name: "asc" },
  });
}

export async function getSupplierById(id: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id } });
  if (!supplier) {
    throw new AppError(404, "Постачальника не знайдено");
  }
  return supplier;
}

export async function createSupplier(input: CreateSupplierInput) {
  return prisma.supplier.create({
    data: { name: input.name, contact_info: input.contact_info ?? null },
  });
}

export async function updateSupplier(id: string, input: UpdateSupplierInput) {
  await getSupplierById(id);

  return prisma.supplier.update({
    where: { id },
    data: { name: input.name, contact_info: input.contact_info },
  });
}

export async function deleteSupplier(id: string) {
  await getSupplierById(id);

  const [productCount, transactionCount] = await Promise.all([
    prisma.product.count({ where: { supplier_id: id } }),
    prisma.transaction.count({ where: { supplier_id: id } }),
  ]);

  if (productCount > 0 || transactionCount > 0) {
    throw new AppError(400, "Неможливо видалити постачальника: є пов'язані товари або транзакції");
  }

  await prisma.supplier.delete({ where: { id } });
}
