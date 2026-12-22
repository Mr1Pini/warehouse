import { Role } from "@prisma/client";
import { ean13CheckDigit, ean13Modules, isValidEan13 } from "../lib/ean13";
import { prisma } from "../lib/prisma";
import { api, bearer, createProduct, createUser, resetDatabase, TestUser } from "./fixtures";

const EAN13_MODULES = 95;

let manager: TestUser;

beforeEach(async () => {
  await resetDatabase();
  manager = await createUser(Role.MANAGER);
});

afterAll(() => prisma.$disconnect());

function binaryParser(res: NodeJS.ReadableStream, callback: (error: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on("data", (chunk: Buffer) => chunks.push(chunk));
  res.on("end", () => callback(null, Buffer.concat(chunks)));
}

describe("EAN-13", () => {
  it.each([
    ["400638133393", 1],
    ["482000100629", 2],
    ["590123412345", 7],
  ])("check digit of %s is %i", (data, expected) => {
    expect(ean13CheckDigit(data)).toBe(expected);
  });

  it("encodes a valid code into 95 modules with guard bars", () => {
    const modules = ean13Modules("4006381333931");

    expect(modules).toHaveLength(EAN13_MODULES);
    expect(modules.startsWith("101")).toBe(true);
    expect(modules.slice(45, 50)).toBe("01010");
    expect(modules.endsWith("101")).toBe(true);
  });

  it("rejects a code with a wrong check digit", () => {
    expect(isValidEan13("4006381333932")).toBe(false);
  });
});

describe("internal barcodes", () => {
  it("assigns sequential in-store codes to products without one", async () => {
    const milk = await createProduct();
    const tea = await createProduct();

    const first = await api().post(`/products/${milk.id}/barcode`).set(bearer(manager));
    const second = await api().post(`/products/${tea.id}/barcode`).set(bearer(manager));

    expect(first.status).toBe(200);
    expect(first.body.barcode).toBe("2000000000015");
    expect(second.body.barcode).toBe("2000000000022");
    expect(isValidEan13(second.body.barcode)).toBe(true);
  });

  it("ignores foreign codes that only share the in-store prefix", async () => {
    await createProduct({ barcode: "20009999999999" });
    const milk = await createProduct();

    const response = await api().post(`/products/${milk.id}/barcode`).set(bearer(manager));

    expect(response.status).toBe(200);
    expect(response.body.barcode).toBe("2000000000015");
  });

  it("keeps an existing barcode", async () => {
    const syrup = await createProduct({ barcode: "4820001005554" });

    const response = await api().post(`/products/${syrup.id}/barcode`).set(bearer(manager));

    expect(response.status).toBe(409);
  });

  it("barista cannot assign codes", async () => {
    const barista = await createUser(Role.BARISTA);
    const milk = await createProduct();

    const response = await api().post(`/products/${milk.id}/barcode`).set(bearer(barista));

    expect(response.status).toBe(403);
  });
});

describe("label sheet", () => {
  it("prints labels for the chosen products as a PDF", async () => {
    const syrup = await createProduct({ barcode: "4820001005554" });

    const response = await api()
      .get(`/reports/labels/export?product_ids=${syrup.id}&copies=3`)
      .set(bearer(manager))
      .buffer(true)
      .parse(binaryParser);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("application/pdf");
    expect((response.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
  }, 60_000);

  it("skips products whose barcode is not EAN-13 when printing the whole range", async () => {
    await createProduct({ barcode: "12345678" });
    await createProduct({ barcode: "4820001005554" });

    const response = await api()
      .get("/reports/labels/export")
      .set(bearer(manager))
      .buffer(true)
      .parse(binaryParser);

    expect(response.status).toBe(200);
    expect((response.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
  }, 60_000);

  it("refuses a chosen product whose barcode is not EAN-13", async () => {
    const shortCode = await createProduct({ barcode: "12345678" });

    const response = await api().get(`/reports/labels/export?product_ids=${shortCode.id}`).set(bearer(manager));

    expect(response.status).toBe(400);
    expect(response.body.error).toContain(shortCode.name);
  });

  it.each([
    ["no product has a barcode", "", 400],
    ["too many copies", "?copies=500", 400],
  ])("refuses when %s", async (_case, query, status) => {
    await createProduct();

    const response = await api().get(`/reports/labels/export${query}`).set(bearer(manager));

    expect(response.status).toBe(status);
  });
});
