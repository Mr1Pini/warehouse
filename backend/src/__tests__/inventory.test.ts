import { Role, TransactionType, Unit } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { api, bearer, createProduct, createUser, quantityOf, resetDatabase, TestUser } from "./fixtures";

let barista: TestUser;

beforeEach(async () => {
  await resetDatabase();
  barista = await createUser(Role.BARISTA);
});

afterAll(() => prisma.$disconnect());

describe("inventory", () => {
  it("records every mismatch in one adjustment and aligns stock with the count", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 10, purchase_price: 40 });
    const cups = await createProduct({ unit: Unit.PCS, quantity: 100, purchase_price: 3 });
    const tea = await createProduct({ unit: Unit.KG, quantity: 1.2 });

    const response = await api()
      .post("/inventory/sessions")
      .set(bearer(barista))
      .send({
        counts: [
          { product_id: milk.id, actual_qty: 9.5 },
          { product_id: cups.id, actual_qty: 104 },
          { product_id: tea.id, actual_qty: 1.2 },
        ],
      });

    const adjustment = await prisma.transaction.findUniqueOrThrow({
      where: { id: response.body.transaction.id },
      include: { items: true },
    });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ positions: 3, mismatches: 2, shortage_value: 20, surplus_value: 12 });
    expect(adjustment.type).toBe(TransactionType.ADJUSTMENT);
    expect(adjustment.items.map((item) => item.quantity.toNumber()).sort()).toEqual([-0.5, 4]);
    expect(await quantityOf(milk.id)).toBe(9.5);
    expect(await quantityOf(cups.id)).toBe(104);
  });

  it("count without mismatches creates no stock document", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 10 });

    const response = await api()
      .post("/inventory/sessions")
      .set(bearer(barista))
      .send({ counts: [{ product_id: milk.id, actual_qty: 10 }] });

    expect(response.status).toBe(201);
    expect(response.body.transaction).toBeNull();
    expect(await prisma.transaction.count()).toBe(0);
  });

  it("count against an earlier snapshot keeps sales made while counting", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 8 });
    const cups = await createProduct({ unit: Unit.PCS, quantity: 95 });

    const response = await api()
      .post("/inventory/sessions")
      .set(bearer(barista))
      .send({
        counts: [
          { product_id: milk.id, expected_qty: 10, actual_qty: 10 },
          { product_id: cups.id, expected_qty: 100, actual_qty: 98 },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ positions: 2, mismatches: 1 });
    expect(await quantityOf(milk.id)).toBe(8);
    expect(await quantityOf(cups.id)).toBe(93);
  });

  it("same product twice in one count is rejected", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 10 });

    const response = await api()
      .post("/inventory/sessions")
      .set(bearer(barista))
      .send({
        counts: [
          { product_id: milk.id, actual_qty: 9 },
          { product_id: milk.id, actual_qty: 8 },
        ],
      });

    expect(response.status).toBe(400);
  });
});
