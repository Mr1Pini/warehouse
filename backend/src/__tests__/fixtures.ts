import http from "http";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role, Unit } from "@prisma/client";
import app from "../app";
import { prisma } from "../lib/prisma";

const TEST_PASSWORD = "test-password";
const FAST_BCRYPT_ROUNDS = 4;

const LOOPBACK = "127.0.0.1";

let sequence = 0;
let baseUrl: string | undefined;

export function startTestServer(): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.once("error", reject);
    server.listen(0, LOOPBACK, () => {
      const address = server.address();
      baseUrl = typeof address === "object" && address ? `http://${LOOPBACK}:${address.port}` : undefined;
      resolve(server);
    });
  });
}

export function api() {
  if (!baseUrl) {
    throw new Error("Тестовий сервер не запущено");
  }
  return request(baseUrl);
}

function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${sequence}`;
}

export async function resetDatabase() {
  await prisma.notification.deleteMany();
  await prisma.stockBatch.deleteMany();
  await prisma.inventoryCount.deleteMany();
  await prisma.inventorySession.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.recipeItem.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
}

export async function createUser(role: Role): Promise<TestUser> {
  const email = `${nextId(role.toLowerCase())}@test.ua`;
  const user = await prisma.user.create({
    data: {
      full_name: `Тест ${role}`,
      email,
      role,
      password_hash: await bcrypt.hash(TEST_PASSWORD, FAST_BCRYPT_ROUNDS),
    },
  });
  const response = await api().post("/auth/login").send({ email, password: TEST_PASSWORD }).expect(200);
  return { id: user.id, email, token: response.body.token };
}

export function bearer(user: TestUser) {
  return { Authorization: `Bearer ${user.token}` };
}

export async function createSupplier(name = nextId("Постачальник")) {
  return prisma.supplier.create({ data: { name } });
}

export interface ProductOverrides {
  unit?: Unit;
  quantity?: number;
  purchase_price?: number;
  min_threshold?: number;
  par_level?: number;
  supplier_id?: string | null;
  barcode?: string;
  shelf_life_days?: number;
}

export async function createProduct(overrides: ProductOverrides = {}) {
  const sku = nextId("SKU");
  return prisma.product.create({
    data: {
      sku,
      name: `Інгредієнт ${sku}`,
      category: "Тест",
      unit: overrides.unit ?? Unit.KG,
      quantity: overrides.quantity ?? 0,
      purchase_price: overrides.purchase_price ?? 100,
      min_threshold: overrides.min_threshold ?? 0,
      par_level: overrides.par_level ?? overrides.min_threshold ?? 0,
      supplier_id: overrides.supplier_id ?? null,
      barcode: overrides.barcode ?? null,
      shelf_life_days: overrides.shelf_life_days ?? null,
    },
  });
}

export async function createMenuItem(price: number, recipe: { product_id: string; quantity: number }[]) {
  return prisma.menuItem.create({
    data: { name: nextId("Напій"), category: "Тест", price, recipe: { create: recipe } },
  });
}

export async function quantityOf(productId: string): Promise<number> {
  const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  return product.quantity.toNumber();
}
