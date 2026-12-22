import { Role } from "@prisma/client";
import { addDays, startOfBusinessDay } from "../lib/dates";
import { prisma } from "../lib/prisma";
import { api, bearer, createUser, resetDatabase, TestUser } from "./fixtures";

const OVERSIZED_BODY_LENGTH = 2 * 1024 * 1024;
const DEFAULT_PERIOD_DAYS = 30;

let manager: TestUser;

beforeEach(async () => {
  await resetDatabase();
  manager = await createUser(Role.MANAGER);
});

afterAll(() => prisma.$disconnect());

describe("request validation", () => {
  it("a JSON body over the size limit is rejected with 413 and an error message", async () => {
    const response = await api()
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a@test.ua", password: "x".repeat(OVERSIZED_BODY_LENGTH) }));

    expect(response.status).toBe(413);
    expect(response.body.error).toEqual(expect.any(String));
  });

  it.each([
    ["/products?status=BROKEN"],
    ["/transactions?type=BROKEN"],
    ["/purchase-orders?status=BROKEN"],
    ["/analytics/sales-trend?groupBy=month"],
    ["/reports/stock/export?format=csv"],
  ])("%s is rejected with 400", async (path) => {
    const response = await api().get(path).set(bearer(manager));

    expect(response.status).toBe(400);
  });
});

describe("cyrillic search", () => {
  it.each([
    ["/products", "сироп"],
    ["/suppliers", "молочний"],
    ["/menu", "тигр"],
  ])("%s finds names regardless of letter case for %s", async (path, search) => {
    await prisma.supplier.create({ data: { name: "ТОВ «Молочний Двір»" } });
    await prisma.product.create({ data: { sku: "SYR-CASE", name: "Сироп карамель", category: "Сиропи", unit: "L", quantity: 0, purchase_price: 100, min_threshold: 0, par_level: 0 } });
    await prisma.menuItem.create({ data: { name: "Тигрове молоко", category: "Молочний чай", price: 120 } });

    const response = await api().get(path).query({ search }).set(bearer(manager));

    expect(response.status).toBe(200);
    const rows: unknown[] = Array.isArray(response.body) ? response.body : response.body.items;
    expect(rows).toHaveLength(1);
  });
});

describe("analytics period", () => {
  it("with only an end date the window covers 30 whole business days", async () => {
    const lastDay = "2026-12-16";

    const response = await api().get(`/analytics/sales-trend?to=${lastDay}`).set(bearer(manager));

    expect(response.status).toBe(200);
    expect(response.body.from).toBe(startOfBusinessDay(addDays(lastDay, -(DEFAULT_PERIOD_DAYS - 1))).toISOString());
    expect(response.body.points).toHaveLength(DEFAULT_PERIOD_DAYS);
  });
});
