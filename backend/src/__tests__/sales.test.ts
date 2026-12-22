import { Role, TransactionType, Unit } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { api, bearer, createMenuItem, createProduct, createUser, quantityOf, resetDatabase, TestUser } from "./fixtures";

let barista: TestUser;

beforeEach(async () => {
  await resetDatabase();
  barista = await createUser(Role.BARISTA);
});

afterAll(() => prisma.$disconnect());

async function bubbleTeaSetup() {
  const tea = await createProduct({ unit: Unit.KG, quantity: 1, purchase_price: 600 });
  const milk = await createProduct({ unit: Unit.L, quantity: 10, purchase_price: 40 });
  const cup = await createProduct({ unit: Unit.PCS, quantity: 50, purchase_price: 3.5 });
  const drink = await createMenuItem(110, [
    { product_id: tea.id, quantity: 0.008 },
    { product_id: milk.id, quantity: 0.25 },
    { product_id: cup.id, quantity: 1 },
  ]);
  return { tea, milk, cup, drink };
}

describe("menu", () => {
  it("calculates cost per serving, food cost and available portions from the recipe", async () => {
    const { drink } = await bubbleTeaSetup();

    const response = await api().get(`/menu/${drink.id}`).set(bearer(barista));

    expect(response.status).toBe(200);
    expect(response.body.cost_per_serving).toBeCloseTo(18.3, 2);
    expect(response.body.food_cost_percent).toBeCloseTo(16.6, 1);
    expect(response.body.available_portions).toBe(40);
  });
});

describe("sales", () => {
  it("sale consumes every ingredient by recipe times portions", async () => {
    const { tea, milk, cup, drink } = await bubbleTeaSetup();

    const response = await api()
      .post("/sales")
      .set(bearer(barista))
      .send({ items: [{ menu_item_id: drink.id, quantity: 3 }] });

    expect(response.status).toBe(201);
    expect(await quantityOf(tea.id)).toBeCloseTo(0.976, 3);
    expect(await quantityOf(milk.id)).toBeCloseTo(9.25, 3);
    expect(await quantityOf(cup.id)).toBe(47);
    expect(response.body).toMatchObject({ portions: 3, revenue: 330 });
    expect(response.body.cost).toBeCloseTo(54.9, 2);
  });

  it("sale is recorded as one consumption document priced at cost", async () => {
    const { milk, drink } = await bubbleTeaSetup();

    const response = await api()
      .post("/sales")
      .set(bearer(barista))
      .send({ items: [{ menu_item_id: drink.id, quantity: 2 }] });

    const transaction = await prisma.transaction.findUniqueOrThrow({
      where: { id: response.body.transaction_id },
      include: { items: true },
    });
    const milkLine = transaction.items.find((item) => item.product_id === milk.id)!;
    expect(transaction.type).toBe(TransactionType.CONSUMPTION);
    expect(transaction.items).toHaveLength(3);
    expect(milkLine.quantity.toNumber()).toBe(0.5);
    expect(milkLine.price.toNumber()).toBe(40);
  });

  it("sale is rejected and nothing changes when one ingredient is short", async () => {
    const { tea, milk, drink } = await bubbleTeaSetup();
    await prisma.product.update({ where: { id: milk.id }, data: { quantity: 0.4 } });

    const response = await api()
      .post("/sales")
      .set(bearer(barista))
      .send({ items: [{ menu_item_id: drink.id, quantity: 2 }] });

    expect(response.status).toBe(409);
    expect(response.body.error).toContain(milk.name);
    expect(await quantityOf(tea.id)).toBe(1);
    expect(await prisma.sale.count()).toBe(0);
  });

  it("preview lists required and available quantities and blocks submit on shortage", async () => {
    const { cup, drink } = await bubbleTeaSetup();
    await prisma.product.update({ where: { id: cup.id }, data: { quantity: 1 } });

    const response = await api()
      .post("/sales/preview")
      .set(bearer(barista))
      .send({ items: [{ menu_item_id: drink.id, quantity: 2 }] });

    const cupLine = response.body.ingredients.find((line: { product_id: string }) => line.product_id === cup.id);
    expect(response.status).toBe(200);
    expect(response.body.can_submit).toBe(false);
    expect(cupLine).toMatchObject({ required: 2, available: 1, enough: false });
  });

  it("only one of two parallel sales of the last portion succeeds", async () => {
    const { cup, drink } = await bubbleTeaSetup();
    await prisma.product.update({ where: { id: cup.id }, data: { quantity: 1 } });
    const sell = () =>
      api()
        .post("/sales")
        .set(bearer(barista))
        .send({ items: [{ menu_item_id: drink.id, quantity: 1 }] });

    const statuses = (await Promise.all([sell(), sell()])).map((response) => response.status).sort();

    expect(statuses).toEqual([201, 409]);
    expect(await quantityOf(cup.id)).toBe(0);
  });

  it("deficit notification is created once and closed after restock", async () => {
    const supplier = await prisma.supplier.create({ data: { name: "Молочка" } });
    const milk = await createProduct({ unit: Unit.L, quantity: 1, min_threshold: 0.6, par_level: 2, supplier_id: supplier.id });
    const drink = await createMenuItem(90, [{ product_id: milk.id, quantity: 0.25 }]);
    const sell = () =>
      api()
        .post("/sales")
        .set(bearer(barista))
        .send({ items: [{ menu_item_id: drink.id, quantity: 1 }] });

    await sell();
    await sell();
    const unreadAfterSales = await prisma.notification.count({ where: { product_id: milk.id, is_read: false } });
    await api()
      .post("/transactions/incoming")
      .set(bearer(barista))
      .send({ supplier_id: supplier.id, items: [{ product_id: milk.id, ordered_quantity: 2, quantity: 2 }] })
      .expect(201);

    expect(unreadAfterSales).toBe(1);
    expect(await prisma.notification.count({ where: { product_id: milk.id, is_read: false } })).toBe(0);
  });

  it("inactive drink cannot be sold", async () => {
    const { drink } = await bubbleTeaSetup();
    await prisma.menuItem.update({ where: { id: drink.id }, data: { is_active: false } });

    const response = await api()
      .post("/sales")
      .set(bearer(barista))
      .send({ items: [{ menu_item_id: drink.id, quantity: 1 }] });

    expect(response.status).toBe(400);
  });
});
