import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { CreateProductInput, UpdateProductInput } from "./products.schema";

const withSupplier = {
  supplier: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type ProductWithSupplier = Prisma.ProductGetPayload<{ include: typeof withSupplier }>;

// Гроші зберігаються як Prisma.Decimal — на виході з API конвертуємо в number явно
function serialize(product: ProductWithSupplier) {
  return {
    ...product,
    purchase_price: Number(product.purchase_price),
    selling_price: Number(product.selling_price),
  };
}

export interface ProductQuery {
  search?: string;
  category?: string;
}

export async function listProducts(query: ProductQuery) {
  const where: Prisma.ProductWhereInput = {};

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { sku: { contains: query.search, mode: "insensitive" } },
    ];
  }

  if (query.category) {
    where.category = query.category;
  }

  const products = await prisma.product.findMany({
    where,
    include: withSupplier,
    orderBy: { name: "asc" },
  });

  return products.map(serialize);
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: withSupplier });
  if (!product) {
    throw new AppError(404, "Товар не знайдено");
  }
  return serialize(product);
}

async function ensureSupplierExists(supplierId: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) {
    throw new AppError(400, "Вказаного постачальника не існує");
  }
}

export async function createProduct(input: CreateProductInput) {
  const existing = await prisma.product.findUnique({ where: { sku: input.sku } });
  if (existing) {
    throw new AppError(400, "Товар з таким SKU вже існує");
  }

  if (input.supplier_id) {
    await ensureSupplierExists(input.supplier_id);
  }

  const product = await prisma.product.create({
    data: {
      sku: input.sku,
      name: input.name,
      category: input.category,
      purchase_price: input.purchase_price,
      selling_price: input.selling_price,
      min_threshold: input.min_threshold,
      supplier_id: input.supplier_id ?? null,
    },
    include: withSupplier,
  });

  return serialize(product);
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  const current = await prisma.product.findUnique({ where: { id } });
  if (!current) {
    throw new AppError(404, "Товар не знайдено");
  }

  if (input.sku && input.sku !== current.sku) {
    const existing = await prisma.product.findUnique({ where: { sku: input.sku } });
    if (existing) {
      throw new AppError(400, "Товар з таким SKU вже існує");
    }
  }

  if (input.supplier_id) {
    await ensureSupplierExists(input.supplier_id);
  }

  const product = await prisma.product.update({
    where: { id },
    data: {
      sku: input.sku,
      name: input.name,
      category: input.category,
      purchase_price: input.purchase_price,
      selling_price: input.selling_price,
      min_threshold: input.min_threshold,
      supplier_id: input.supplier_id,
      is_active: input.is_active,
    },
    include: withSupplier,
  });

  return serialize(product);
}
