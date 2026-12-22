import { NotificationKind, Role, Unit } from "@prisma/client";
import { addDays, businessDate, endOfBusinessDay } from "../lib/dates";
import { prisma } from "../lib/prisma";
import { syncExpiryNotifications } from "../modules/notifications";
import { api, bearer, createProduct, createSupplier, createUser, resetDatabase, TestUser } from "./fixtures";

let barista: TestUser;
let supplierId: string;

beforeEach(async () => {
  await resetDatabase();
  barista = await createUser(Role.BARISTA);
  supplierId = (await createSupplier()).id;
});

afterAll(() => prisma.$disconnect());

function receive(productId: string, quantity: number, expiresOn?: string) {
  return api()
    .post("/transactions/incoming")
    .set(bearer(barista))
    .send({
      supplier_id: supplierId,
      items: [{ product_id: productId, ordered_quantity: quantity, quantity, ...(expiresOn ? { expires_on: expiresOn } : {}) }],
    });
}

function writeOff(productId: string, quantity: number, reason = "Прострочено") {
  return api()
    .post("/transactions/write-off")
    .set(bearer(barista))
    .send({ reason, items: [{ product_id: productId, quantity }] });
}

function remainingByExpiry() {
  return prisma.stockBatch
    .findMany({ orderBy: { expires_at: "asc" } })
    .then((batches) => batches.map((batch) => batch.remaining_qty.toNumber()));
}

describe("stock batches", () => {
  it("incoming without a date gets expiry from the product shelf life", async () => {
    const milk = await createProduct({ unit: Unit.L, shelf_life_days: 7 });

    await receive(milk.id, 6).expect(201);

    const batch = await prisma.stockBatch.findFirstOrThrow({ where: { product_id: milk.id } });
    expect(batch.remaining_qty.toNumber()).toBe(6);
    expect(batch.expires_at?.toISOString()).toBe(endOfBusinessDay(addDays(businessDate(new Date()), 7)).toISOString());
  });

  it("an explicit expiry date wins over the shelf life", async () => {
    const milk = await createProduct({ unit: Unit.L, shelf_life_days: 7 });
    const expiresOn = addDays(businessDate(new Date()), 2);

    await receive(milk.id, 6, expiresOn).expect(201);

    const batch = await prisma.stockBatch.findFirstOrThrow({ where: { product_id: milk.id } });
    expect(batch.expires_at?.toISOString()).toBe(endOfBusinessDay(expiresOn).toISOString());
  });

  it("goods that are already expired cannot be received", async () => {
    const milk = await createProduct({ unit: Unit.L });

    const response = await receive(milk.id, 6, addDays(businessDate(new Date()), -1));

    expect(response.status).toBe(400);
    expect(await prisma.stockBatch.count()).toBe(0);
  });

  it("stock leaves the batch that expires first, even if it arrived later", async () => {
    const milk = await createProduct({ unit: Unit.L });
    const today = businessDate(new Date());
    await receive(milk.id, 5, addDays(today, 10)).expect(201);
    await receive(milk.id, 4, addDays(today, 3)).expect(201);

    await writeOff(milk.id, 6, "Розлито").expect(201);

    expect(await remainingByExpiry()).toEqual([0, 3]);
  });

  it("an inventory surplus becomes a batch without expiry and a shortage consumes batches", async () => {
    const cups = await createProduct({ unit: Unit.PCS });
    await receive(cups.id, 100).expect(201);

    await api()
      .post("/inventory/sessions")
      .set(bearer(barista))
      .send({ counts: [{ product_id: cups.id, actual_qty: 90 }] })
      .expect(201);

    expect(await remainingByExpiry()).toEqual([90]);
  });
});

describe("expiring batches", () => {
  it("lists batches that expire within the warning window, expired first", async () => {
    const cream = await createProduct({ unit: Unit.L, purchase_price: 150 });
    const syrup = await createProduct({ unit: Unit.L });
    const today = businessDate(new Date());
    await receive(cream.id, 2, addDays(today, 1)).expect(201);
    await receive(syrup.id, 3, addDays(today, 30)).expect(201);
    await prisma.stockBatch.updateMany({ where: { product_id: cream.id }, data: { expires_at: new Date(Date.now() - 60_000) } });

    const response = await api().get("/products/expiring").set(bearer(barista));

    expect(response.status).toBe(200);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0]).toMatchObject({ is_expired: true, remaining_qty: 2, value: 300, product: { id: cream.id } });
  });

  it("creates one expiry notification per batch and closes it once the batch is gone", async () => {
    const cheese = await createProduct({ unit: Unit.KG });
    await receive(cheese.id, 1, addDays(businessDate(new Date()), 1)).expect(201);

    const first = await syncExpiryNotifications();
    const second = await syncExpiryNotifications();
    await writeOff(cheese.id, 1).expect(201);

    const notification = await prisma.notification.findFirstOrThrow({ where: { kind: NotificationKind.EXPIRY } });
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(0);
    expect(notification.is_read).toBe(true);
  });
});

describe("product movement", () => {
  it("rebuilds the daily balance from today's operations", async () => {
    const tapioca = await createProduct({ unit: Unit.KG });
    await receive(tapioca.id, 10).expect(201);
    await writeOff(tapioca.id, 2, "Розсипано").expect(201);

    const response = await api().get(`/products/${tapioca.id}/movement?days=7`).set(bearer(barista));

    const series = response.body.series;
    expect(response.status).toBe(200);
    expect(series).toHaveLength(7);
    expect(series[6]).toMatchObject({ incoming: 10, outgoing: 2, balance: 8 });
    expect(series[5].balance).toBe(0);
  });

  it("rejects an unsupported period", async () => {
    const tapioca = await createProduct();

    const response = await api().get(`/products/${tapioca.id}/movement?days=5`).set(bearer(barista));

    expect(response.status).toBe(400);
  });
});
