import { PurchaseOrderStatus, Role, TransactionType, Unit } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { api, bearer, createProduct, createSupplier, createUser, quantityOf, resetDatabase, TestUser } from "./fixtures";

let manager: TestUser;

beforeEach(async () => {
  await resetDatabase();
  manager = await createUser(Role.MANAGER);
});

afterAll(() => prisma.$disconnect());

async function lowStockSetup() {
  const supplier = await createSupplier();
  const milk = await createProduct({ unit: Unit.L, quantity: 12.4, min_threshold: 15, par_level: 60, purchase_price: 42, supplier_id: supplier.id });
  const cups = await createProduct({ unit: Unit.PCS, quantity: 100.5, min_threshold: 150, par_level: 600, supplier_id: supplier.id });
  const tea = await createProduct({ unit: Unit.KG, quantity: 3, min_threshold: 0.5, par_level: 2, supplier_id: supplier.id });
  return { supplier, milk, cups, tea };
}

describe("purchase orders", () => {
  it("suggestions top stock up to par level and round pieces up", async () => {
    const { supplier, milk, cups, tea } = await lowStockSetup();

    const response = await api().get("/purchase-orders/suggestions").set(bearer(manager));

    const group = response.body.find((entry: { supplier: { id: string } }) => entry.supplier?.id === supplier.id);
    const byProduct = new Map(group.items.map((item: { product_id: string; suggested_quantity: number }) => [item.product_id, item.suggested_quantity]));
    expect(byProduct.get(milk.id)).toBe(47.6);
    expect(byProduct.get(cups.id)).toBe(500);
    expect(byProduct.has(tea.id)).toBe(false);
  });

  it("suggestions are grouped by supplier name with products lacking a supplier last", async () => {
    const tea = await createSupplier("Чайна лавка");
    const dairy = await createSupplier("Абрикос молочний");
    await createProduct({ quantity: 0, par_level: 1, supplier_id: tea.id });
    await createProduct({ quantity: 0, par_level: 1 });
    await createProduct({ quantity: 0, par_level: 1, supplier_id: dairy.id });

    const response = await api().get("/purchase-orders/suggestions").set(bearer(manager));

    const names = response.body.map((group: { supplier: { name: string } | null }) => group.supplier?.name ?? null);
    expect(names).toEqual(["Абрикос молочний", "Чайна лавка", null]);
  });

  it("an order number beyond the database range is reported as not found", async () => {
    const response = await api().get("/purchase-orders/99999999999").set(bearer(manager));

    expect(response.status).toBe(404);
  });

  it("generate creates a draft once and refuses to duplicate open orders", async () => {
    await lowStockSetup();

    const first = await api().post("/purchase-orders/generate").set(bearer(manager)).send({});
    const second = await api().post("/purchase-orders/generate").set(bearer(manager)).send({});

    expect(first.status).toBe(201);
    expect(first.body).toHaveLength(1);
    expect(first.body[0].status).toBe(PurchaseOrderStatus.DRAFT);
    expect(second.status).toBe(409);
  });

  it("receiving an order books incoming with ordered and actual quantities and closes it", async () => {
    const { supplier, milk, cups } = await lowStockSetup();
    const [order] = (await api().post("/purchase-orders/generate").set(bearer(manager)).send({})).body;
    const barista = await createUser(Role.BARISTA);

    const response = await api()
      .post(`/purchase-orders/${order.id}/receive`)
      .set(bearer(barista))
      .send({ items: [{ product_id: milk.id, quantity: 40 }, { product_id: cups.id, quantity: 500 }] });

    const closed = await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: order.id } });
    const updatedSupplier = await prisma.supplier.findUniqueOrThrow({ where: { id: supplier.id } });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ type: TransactionType.INCOMING, purchase_order: { id: order.id } });
    expect(closed.status).toBe(PurchaseOrderStatus.RECEIVED);
    expect(await quantityOf(milk.id)).toBe(52.4);
    expect(updatedSupplier.rating).toBeCloseTo((540 / 547.6) * 100, 1);
  });

  it("an order cannot be received twice", async () => {
    const { milk } = await lowStockSetup();
    const [order] = (await api().post("/purchase-orders/generate").set(bearer(manager)).send({})).body;
    const receive = () =>
      api()
        .post(`/purchase-orders/${order.id}/receive`)
        .set(bearer(manager))
        .send({ items: [{ product_id: milk.id, quantity: 10 }] });

    const statuses = (await Promise.all([receive(), receive()])).map((response) => response.status).sort();

    expect(statuses).toEqual([201, 409]);
    expect(await quantityOf(milk.id)).toBe(22.4);
  });

  it("sent order can no longer be edited", async () => {
    const { milk } = await lowStockSetup();
    const [order] = (await api().post("/purchase-orders/generate").set(bearer(manager)).send({})).body;
    await api().post(`/purchase-orders/${order.id}/send`).set(bearer(manager)).expect(200);

    const response = await api()
      .patch(`/purchase-orders/${order.id}`)
      .set(bearer(manager))
      .send({ items: [{ product_id: milk.id, quantity: 1 }] });

    expect(response.status).toBe(409);
  });
});
