import { Role, Unit } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { api, bearer, createProduct, createSupplier, createUser, quantityOf, resetDatabase, TestUser } from "./fixtures";

let manager: TestUser;

beforeEach(async () => {
  await resetDatabase();
  manager = await createUser(Role.MANAGER);
});

afterAll(() => prisma.$disconnect());

function receive(supplierId: string, items: object[]) {
  return api().post("/transactions/incoming").set(bearer(manager)).send({ supplier_id: supplierId, items });
}

describe("incoming", () => {
  it("increases stock by the received quantity and updates the purchase price", async () => {
    const supplier = await createSupplier();
    const syrup = await createProduct({ unit: Unit.L, quantity: 0.5, purchase_price: 280 });

    const response = await receive(supplier.id, [
      { product_id: syrup.id, ordered_quantity: 2, quantity: 1.5, price: 295.5 },
    ]);

    const updated = await prisma.product.findUniqueOrThrow({ where: { id: syrup.id } });
    expect(response.status).toBe(201);
    expect(updated.quantity.toNumber()).toBe(2);
    expect(updated.purchase_price.toNumber()).toBe(295.5);
  });

  it("supplier rating is received share over all deliveries", async () => {
    const supplier = await createSupplier();
    const tapioca = await createProduct();

    await receive(supplier.id, [{ product_id: tapioca.id, ordered_quantity: 10, quantity: 8 }]).expect(201);
    const afterFirst = await prisma.supplier.findUniqueOrThrow({ where: { id: supplier.id } });
    await receive(supplier.id, [{ product_id: tapioca.id, ordered_quantity: 10, quantity: 10 }]).expect(201);
    const afterSecond = await prisma.supplier.findUniqueOrThrow({ where: { id: supplier.id } });

    expect(afterFirst.rating).toBe(80);
    expect(afterSecond.rating).toBe(90);
  });

  it.each([
    [Unit.PCS, 2.5, 400],
    [Unit.KG, 0.0005, 400],
    [Unit.KG, 0.125, 201],
  ])("%s quantity %d responds %i", async (unit, quantity, status) => {
    const supplier = await createSupplier();
    const product = await createProduct({ unit });

    const response = await receive(supplier.id, [{ product_id: product.id, ordered_quantity: 1, quantity }]);

    expect(response.status).toBe(status);
  });
});

describe("write-off", () => {
  it("rolls back the whole document when one line exceeds stock", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 5 });
    const cream = await createProduct({ unit: Unit.L, quantity: 0.2 });

    const response = await api()
      .post("/transactions/write-off")
      .set(bearer(manager))
      .send({
        reason: "Закінчився термін придатності",
        items: [
          { product_id: milk.id, quantity: 1 },
          { product_id: cream.id, quantity: 0.5 },
        ],
      });

    expect(response.status).toBe(409);
    expect(await quantityOf(milk.id)).toBe(5);
    expect(await quantityOf(cream.id)).toBe(0.2);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it("requires a reason", async () => {
    const milk = await createProduct({ unit: Unit.L, quantity: 5 });

    const response = await api()
      .post("/transactions/write-off")
      .set(bearer(manager))
      .send({ reason: " ", items: [{ product_id: milk.id, quantity: 1 }] });

    expect(response.status).toBe(400);
  });
});

describe("products", () => {
  it("new product starts with zero stock regardless of input", async () => {
    const response = await api().post("/products").set(bearer(manager)).send({
      sku: "MILK-1",
      name: "Молоко",
      category: "Молочне",
      unit: "L",
      purchase_price: 42,
      min_threshold: 10,
      par_level: 40,
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ quantity: 0, status: "DEFICIT" });
  });

  it("par level below threshold is rejected", async () => {
    const response = await api().post("/products").set(bearer(manager)).send({
      sku: "MILK-2",
      name: "Молоко",
      category: "Молочне",
      unit: "L",
      purchase_price: 42,
      min_threshold: 10,
      par_level: 5,
    });

    expect(response.status).toBe(400);
  });

  it("unit cannot change once the product has operations", async () => {
    const supplier = await createSupplier();
    const milk = await createProduct({ unit: Unit.L });
    await receive(supplier.id, [{ product_id: milk.id, ordered_quantity: 1, quantity: 1 }]).expect(201);

    const response = await api().patch(`/products/${milk.id}`).set(bearer(manager)).send({ unit: "PCS" });

    expect(response.status).toBe(409);
  });

  it("barcode lookup finds the product for the scanner", async () => {
    await createProduct({ barcode: "4820000123456" });

    const response = await api().get("/products/barcode/4820000123456").set(bearer(manager));

    expect(response.status).toBe(200);
    expect(response.body.barcode).toBe("4820000123456");
  });
});

describe("exports", () => {
  it("stock report downloads as an Excel workbook", async () => {
    await createProduct({ quantity: 3 });

    const response = await api().get("/reports/stock/export?format=excel").set(bearer(manager));

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("spreadsheetml");
  });

  it("author downloads their own write-off as a PDF document", async () => {
    const barista = await createUser(Role.BARISTA);
    const milk = await createProduct({ unit: Unit.L, quantity: 5 });
    const writeOff = await api()
      .post("/transactions/write-off")
      .set(bearer(barista))
      .send({ reason: "Розлито або пошкоджено", items: [{ product_id: milk.id, quantity: 0.5 }] });

    const response = await api()
      .get(`/transactions/${writeOff.body.id}/export?format=pdf`)
      .set(bearer(barista))
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("application/pdf");
    expect((response.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
  }, 60_000);

  it("barista cannot download a document created by someone else", async () => {
    const supplier = await createSupplier();
    const milk = await createProduct({ unit: Unit.L });
    const incoming = await receive(supplier.id, [{ product_id: milk.id, ordered_quantity: 1, quantity: 1 }]);
    const barista = await createUser(Role.BARISTA);

    const response = await api()
      .get(`/transactions/${incoming.body.id}/export?format=excel`)
      .set(bearer(barista));

    expect(response.status).toBe(403);
  });
});
