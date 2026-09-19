import request from "supertest";
import app from "../app";
import { prisma } from "../lib/prisma";

let token: string;
let supplierId: string;

async function createProduct(sku: string, quantity: number, minThreshold = 0) {
  const product = await prisma.product.create({
    data: {
      sku,
      name: `Товар ${sku}`,
      category: "Тест",
      purchase_price: 100,
      selling_price: 130,
      quantity,
      min_threshold: minThreshold,
    },
  });
  return product.id;
}

beforeAll(async () => {
  // Дедуплікація стану: тестова база може лишитись брудною після падіння
  await prisma.notification.deleteMany();
  await prisma.inventoryCheck.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.user.deleteMany();

  const response = await request(app).post("/auth/register").send({
    full_name: "Test Manager",
    email: "tests@example.com",
    password: "test1234",
    role: "MANAGER",
  });
  token = response.body.token;

  const supplier = await prisma.supplier.create({ data: { name: "Тестовий постачальник" } });
  supplierId = supplier.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Рейтинг постачальника", () => {
  it("рахує відсоток виконання при недопоставці", async () => {
    const productId = await createProduct("RATING-1", 0);

    await request(app)
      .post("/transactions/incoming")
      .set("Authorization", `Bearer ${token}`)
      .send({
        supplier_id: supplierId,
        items: [{ product_id: productId, ordered_quantity: 10, quantity: 8 }],
      })
      .expect(201);

    const supplier = await prisma.supplier.findUniqueOrThrow({ where: { id: supplierId } });
    expect(supplier.rating).toBeCloseTo(80, 5);
  });

  it("перераховує рейтинг по всіх поставках разом, а не лише за останньою", async () => {
    const productId = await createProduct("RATING-2", 0);

    // Друга поставка виконана повністю: разом (8+10)/(10+10) = 90%
    await request(app)
      .post("/transactions/incoming")
      .set("Authorization", `Bearer ${token}`)
      .send({
        supplier_id: supplierId,
        items: [{ product_id: productId, ordered_quantity: 10, quantity: 10 }],
      })
      .expect(201);

    const supplier = await prisma.supplier.findUniqueOrThrow({ where: { id: supplierId } });
    expect(supplier.rating).toBeCloseTo(90, 5);
  });

  it("збільшує залишок рівно на фактично прийняту кількість", async () => {
    const productId = await createProduct("RATING-3", 5);

    await request(app)
      .post("/transactions/incoming")
      .set("Authorization", `Bearer ${token}`)
      .send({
        supplier_id: supplierId,
        items: [{ product_id: productId, ordered_quantity: 12, quantity: 7 }],
      })
      .expect(201);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(12);
  });
});

describe("Атомарне зменшення залишку", () => {
  it("відхиляє продаж, більший за залишок, не змінюючи кількість", async () => {
    const productId = await createProduct("STOCK-1", 5);

    const response = await request(app)
      .post("/transactions/outgoing")
      .set("Authorization", `Bearer ${token}`)
      .send({ client_name: "Клієнт", items: [{ product_id: productId, quantity: 10 }] })
      .expect(400);

    expect(response.body.error).toMatch(/Недостатньо залишку/);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(5);
  });

  it("відкочує всю накладну, якщо хоча б один рядок не проходить", async () => {
    const okProductId = await createProduct("STOCK-2", 10);
    const failProductId = await createProduct("STOCK-3", 1);

    await request(app)
      .post("/transactions/outgoing")
      .set("Authorization", `Bearer ${token}`)
      .send({
        client_name: "Клієнт",
        items: [
          { product_id: okProductId, quantity: 2 },
          { product_id: failProductId, quantity: 99 },
        ],
      })
      .expect(400);

    // Перший рядок не має списатись, накладна не має зберегтись
    const okProduct = await prisma.product.findUniqueOrThrow({ where: { id: okProductId } });
    expect(okProduct.quantity).toBe(10);

    const items = await prisma.transactionItem.count({ where: { product_id: okProductId } });
    expect(items).toBe(0);
  });

  it("при одночасному продажі останньої одиниці проходить лише одна операція", async () => {
    const productId = await createProduct("STOCK-4", 1);

    const sale = () =>
      request(app)
        .post("/transactions/outgoing")
        .set("Authorization", `Bearer ${token}`)
        .send({ client_name: "Паралельний клієнт", items: [{ product_id: productId, quantity: 1 }] });

    const results = await Promise.all([sale(), sale()]);
    const statuses = results.map((result) => result.status).sort();

    expect(statuses).toEqual([201, 400]);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(0);
  });

  it("створює сповіщення, коли залишок падає до порогу, і не дублює його", async () => {
    const productId = await createProduct("STOCK-5", 10, 5);

    await request(app)
      .post("/transactions/outgoing")
      .set("Authorization", `Bearer ${token}`)
      .send({ client_name: "Клієнт", items: [{ product_id: productId, quantity: 6 }] })
      .expect(201);

    expect(await prisma.notification.count({ where: { product_id: productId } })).toBe(1);

    await request(app)
      .post("/transactions/outgoing")
      .set("Authorization", `Bearer ${token}`)
      .send({ client_name: "Клієнт", items: [{ product_id: productId, quantity: 1 }] })
      .expect(201);

    expect(await prisma.notification.count({ where: { product_id: productId } })).toBe(1);
  });
});

describe("Інвентаризація", () => {
  it("створює ADJUSTMENT і вирівнює залишок при розбіжності", async () => {
    const productId = await createProduct("INV-1", 20);

    const response = await request(app)
      .post("/inventory/checks")
      .set("Authorization", `Bearer ${token}`)
      .send({ product_id: productId, actual_qty: 17 })
      .expect(201);

    expect(response.body.expected_qty).toBe(20);
    expect(response.body.actual_qty).toBe(17);
    expect(response.body.difference).toBe(-3);
    expect(response.body.transaction_id).toBeTruthy();

    const adjustment = await prisma.transaction.findUniqueOrThrow({
      where: { id: response.body.transaction_id },
      include: { items: true },
    });
    expect(adjustment.type).toBe("ADJUSTMENT");
    expect(adjustment.items).toHaveLength(1);
    // ADJUSTMENT застосовує до залишку саме actual_qty (розділ 4.1 plan.md)
    expect(adjustment.items[0].quantity).toBe(17);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(17);
  });

  it("не створює транзакцію, коли розбіжності немає", async () => {
    const productId = await createProduct("INV-2", 8);
    const before = await prisma.transaction.count({ where: { type: "ADJUSTMENT" } });

    const response = await request(app)
      .post("/inventory/checks")
      .set("Authorization", `Bearer ${token}`)
      .send({ product_id: productId, actual_qty: 8 })
      .expect(201);

    expect(response.body.difference).toBe(0);
    expect(response.body.transaction_id).toBeNull();

    expect(await prisma.transaction.count({ where: { type: "ADJUSTMENT" } })).toBe(before);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(8);
  });

  it("піднімає залишок при надлишку", async () => {
    const productId = await createProduct("INV-3", 4);

    const response = await request(app)
      .post("/inventory/checks")
      .set("Authorization", `Bearer ${token}`)
      .send({ product_id: productId, actual_qty: 9 })
      .expect(201);

    expect(response.body.difference).toBe(5);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity).toBe(9);
  });
});
