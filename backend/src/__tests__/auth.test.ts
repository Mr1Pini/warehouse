import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { api, bearer, createUser, resetDatabase } from "./fixtures";

beforeEach(resetDatabase);

afterAll(() => prisma.$disconnect());

describe("auth", () => {
  it("login with valid credentials returns a token that opens /auth/me", async () => {
    const manager = await createUser(Role.MANAGER);

    const response = await api().get("/auth/me").set(bearer(manager));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ email: manager.email, role: Role.MANAGER });
  });

  it("login with a wrong password is rejected with 401", async () => {
    const manager = await createUser(Role.MANAGER);

    const response = await api().post("/auth/login").send({ email: manager.email, password: "wrong-password" });

    expect(response.status).toBe(401);
  });

  it("public registration no longer exists", async () => {
    const response = await api()
      .post("/auth/register")
      .send({ full_name: "Хакер", email: "hacker@test.ua", password: "12345678", role: "ADMIN" });

    expect(response.status).toBe(404);
    expect(await prisma.user.count({ where: { email: "hacker@test.ua" } })).toBe(0);
  });

  it("token of a deactivated user stops working immediately", async () => {
    const barista = await createUser(Role.BARISTA);
    await prisma.user.update({ where: { id: barista.id }, data: { is_active: false } });

    const response = await api().get("/products").set(bearer(barista));

    expect(response.status).toBe(401);
  });

  it("role change applies to an already issued token", async () => {
    const manager = await createUser(Role.MANAGER);
    await prisma.user.update({ where: { id: manager.id }, data: { role: Role.BARISTA } });

    const response = await api()
      .post("/suppliers")
      .set(bearer(manager))
      .send({ name: "Новий постачальник" });

    expect(response.status).toBe(403);
  });

  it("admin cannot deactivate themselves", async () => {
    const admin = await createUser(Role.ADMIN);

    const response = await api().patch(`/users/${admin.id}`).set(bearer(admin)).send({ is_active: false });

    expect(response.status).toBe(400);
  });
});

describe("role-based access", () => {
  const cases: [Role, string, string, number][] = [
    [Role.BARISTA, "post", "/products", 403],
    [Role.BARISTA, "post", "/menu", 403],
    [Role.BARISTA, "get", "/analytics/summary", 403],
    [Role.BARISTA, "get", "/analytics/stock-forecast", 200],
    [Role.BARISTA, "get", "/reports/stock/export?format=excel", 403],
    [Role.BARISTA, "post", "/purchase-orders/generate", 403],
    [Role.BARISTA, "get", "/purchase-orders/suggestions", 200],
    [Role.MANAGER, "get", "/users", 403],
    [Role.MANAGER, "get", "/reports/personnel/export", 403],
    [Role.MANAGER, "get", "/analytics/summary", 200],
    [Role.ADMIN, "get", "/users", 200],
  ];

  it.each(cases)("%s %s %s responds %i", async (role, method, path, status) => {
    const user = await createUser(role);

    const response = await (method === "post" ? api().post(path).send({}) : api().get(path)).set(bearer(user));

    expect(response.status).toBe(status);
  });

  it("request without a token is rejected with 401", async () => {
    const response = await api().get("/products");

    expect(response.status).toBe(401);
  });
});
