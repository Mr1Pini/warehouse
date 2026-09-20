import type { ZodTypeAny } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { loginSchema, registerSchema } from "../modules/auth/auth.schema";
import { createUserSchema, updateUserSchema } from "../modules/users/users.schema";
import { createSupplierSchema, updateSupplierSchema } from "../modules/suppliers/suppliers.schema";
import { createProductSchema, updateProductSchema } from "../modules/products/products.schema";
import {
  createIncomingSchema,
  createOutgoingSchema,
  createWriteOffSchema,
} from "../modules/transactions/transactions.schema";
import { createCheckSchema } from "../modules/inventory/inventory.schema";

type Role = "ADMIN" | "MANAGER" | "STOREKEEPER";
const ALL_ROLES: Role[] = ["ADMIN", "MANAGER", "STOREKEEPER"];
const MANAGERS: Role[] = ["ADMIN", "MANAGER"];

// Схеми тіл запитів генеруються з тих самих zod-схем, що валідують запити в
// роутах (middleware validate) — тому документація не може розійтись з реальною
// валідацією. .strict() у схемах транзакцій перетворюється на
// additionalProperties: false.
function fromZod(schema: ZodTypeAny): Record<string, unknown> {
  const json = zodToJsonSchema(schema, { target: "openApi3", $refStrategy: "none" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const nullable = (schema: Record<string, unknown>) => ({ ...schema, nullable: true });
const str = { type: "string" };
const int = { type: "integer" };
const num = { type: "number" };
const bool = { type: "boolean" };
const uuid = { type: "string", format: "uuid" };
const dateTime = { type: "string", format: "date-time" };
const arrayOf = (items: unknown) => ({ type: "array", items });

const json = (schema: unknown, example?: unknown) => ({
  "application/json": { schema, ...(example !== undefined ? { example } : {}) },
});

const errorDescriptions: Record<number, string> = {
  400: "Помилка валідації вхідних даних або порушення бізнес-правила",
  401: "Токен відсутній, недійсний або прострочений",
  403: "Роль користувача не має доступу до цієї дії",
  404: "Запис не знайдено",
  409: "Конфлікт стану",
};

const idParam = {
  name: "id",
  in: "path",
  required: true,
  description: "Ідентифікатор запису (UUID)",
  schema: uuid,
};

const query = (name: string, description: string, schema: Record<string, unknown> = str, required = false) => ({
  name,
  in: "query",
  required,
  description,
  schema,
});

const pageParam = query("page", "Номер сторінки (по 20 записів на сторінці), за замовчуванням 1", { type: "integer", minimum: 1, default: 1 });
const fromParam = query("from", "Початок періоду: YYYY-MM-DD або ISO-дата (включно)");
const toParam = query("to", "Кінець періоду: YYYY-MM-DD (включно до кінця доби) або ISO-дата");

interface OpOptions {
  tag: string;
  summary: string;
  description?: string;
  /** undefined = публічний ендпоінт; інакше — ролі, яким дозволено виклик */
  roles?: Role[];
  parameters?: unknown[];
  body?: { schema: unknown; example?: unknown };
  ok: { status?: string; description: string; content?: unknown };
  errors?: number[];
}

function op(o: OpOptions) {
  const errors = new Set<number>(o.errors ?? []);
  if (o.roles) {
    errors.add(401);
    if (o.roles.length < ALL_ROLES.length) errors.add(403);
  }
  if (o.body) errors.add(400);

  const responses: Record<string, unknown> = {
    [o.ok.status ?? "200"]: { description: o.ok.description, ...(o.ok.content ? { content: o.ok.content } : {}) },
  };
  for (const code of [...errors].sort()) {
    responses[String(code)] = { description: errorDescriptions[code], content: json(ref("Error")) };
  }

  const access = o.roles
    ? `**Доступ:** ${o.roles.join(", ")}`
    : "**Доступ:** публічний (токен не потрібен)";

  return {
    tags: [o.tag],
    summary: o.summary,
    description: [o.description, access].filter(Boolean).join("\n\n"),
    ...(o.roles ? {} : { security: [] }),
    "x-roles": o.roles ?? [],
    ...(o.parameters ? { parameters: o.parameters } : {}),
    ...(o.body
      ? { requestBody: { required: true, content: json(o.body.schema, o.body.example) } }
      : {}),
    responses,
  };
}

const paged = (item: unknown, extra: Record<string, unknown> = {}) => ({
  type: "object",
  properties: {
    items: arrayOf(item),
    total: int,
    ...extra,
    page: int,
    page_size: int,
    total_pages: int,
  },
});

const PDF = "application/pdf";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const binary = (mime: string) => ({ [mime]: { schema: { type: "string", format: "binary" } } });
const formatParam = (values: string[], required = true) =>
  query("format", `Формат файлу: ${values.join(" або ")}`, { type: "string", enum: values }, required);

const trendResponse = (label: string) => ({
  type: "object",
  description: label,
  properties: {
    group_by: { type: "string", enum: ["day", "week"] },
    from: dateTime,
    to: dateTime,
    total_revenue: num,
    total_units: int,
    points: arrayOf({
      type: "object",
      properties: { period: { type: "string", description: "Дата (для тижня — понеділок)" }, revenue: num, units: int, orders: int },
    }),
  },
});

const trendParams = [
  fromParam,
  toParam,
  query("groupBy", "Групування: по днях або по тижнях", { type: "string", enum: ["day", "week"], default: "day" }),
];

const schemas = {
  Error: { type: "object", properties: { error: str }, required: ["error"], example: { error: "Недостатньо залишку" } },
  Role: { type: "string", enum: ALL_ROLES },
  TransactionType: { type: "string", enum: ["INCOMING", "OUTGOING", "WRITE_OFF", "ADJUSTMENT"] },
  User: {
    type: "object",
    properties: { id: uuid, full_name: str, email: str, role: ref("Role"), is_active: bool, created_at: dateTime },
  },
  AuthResponse: {
    type: "object",
    properties: {
      token: { type: "string", description: "JWT з payload { userId, role }" },
      user: { type: "object", properties: { id: uuid, full_name: str, email: str, role: ref("Role") } },
    },
  },
  Supplier: {
    type: "object",
    properties: {
      id: uuid,
      name: str,
      contact_info: nullable(str),
      rating: nullable({ type: "number", description: "% виконання поставок; перераховується автоматично після кожного приходу" }),
      created_at: dateTime,
    },
  },
  Product: {
    type: "object",
    properties: {
      id: uuid,
      sku: str,
      name: str,
      category: str,
      purchase_price: num,
      selling_price: num,
      quantity: { type: "integer", description: "Поточний залишок — змінюється лише операціями, вручну не редагується" },
      min_threshold: { type: "integer", description: "Поріг дефіциту" },
      supplier_id: nullable(uuid),
      supplier: nullable({ type: "object", properties: { id: uuid, name: str } }),
      is_active: bool,
      created_at: dateTime,
      updated_at: dateTime,
    },
  },
  TransactionItem: {
    type: "object",
    properties: {
      id: uuid,
      transaction_id: uuid,
      product_id: uuid,
      ordered_quantity: nullable({ type: "integer", description: "Лише для приходу" }),
      quantity: { type: "integer", description: "Фактична кількість" },
      price: { type: "number", description: "Знімок ціни на момент операції" },
      total: num,
      product: { type: "object", properties: { id: uuid, sku: str, name: str, category: str } },
    },
  },
  Transaction: {
    type: "object",
    properties: {
      id: uuid,
      user_id: uuid,
      type: ref("TransactionType"),
      client_name: nullable(str),
      supplier_id: nullable(uuid),
      reason: nullable(str),
      created_at: dateTime,
      user: { type: "object", properties: { id: uuid, full_name: str, email: str } },
      supplier: nullable({ type: "object", properties: { id: uuid, name: str } }),
      items: arrayOf(ref("TransactionItem")),
      total_amount: num,
      inventory_check: nullable({
        type: "object",
        description: "Лише в GET /transactions/{id} для коригувань (ADJUSTMENT)",
        properties: { expected_qty: int, actual_qty: int, difference: int },
      }),
    },
  },
  InventoryCheck: {
    type: "object",
    properties: {
      id: uuid,
      product_id: uuid,
      user_id: uuid,
      expected_qty: int,
      actual_qty: int,
      difference: int,
      transaction_id: nullable({ ...uuid, description: "Заповнено лише якщо була розбіжність" }),
      created_at: dateTime,
      product: { type: "object", properties: { id: uuid, sku: str, name: str, category: str } },
      user: { type: "object", properties: { id: uuid, full_name: str } },
      transaction: nullable({ type: "object", properties: { id: uuid, type: ref("TransactionType"), created_at: dateTime } }),
    },
  },
  Notification: {
    type: "object",
    properties: {
      id: uuid,
      product_id: uuid,
      message: str,
      is_read: bool,
      created_at: dateTime,
      product: { type: "object", properties: { id: uuid, sku: str, name: str, quantity: int, min_threshold: int } },
    },
  },
  TransactionPage: paged(ref("Transaction")),
  InventoryCheckPage: paged(ref("InventoryCheck")),
  NotificationPage: paged(ref("Notification"), { unread_count: int }),
  LoginBody: fromZod(loginSchema),
  RegisterBody: fromZod(registerSchema),
  CreateUserBody: fromZod(createUserSchema),
  UpdateUserBody: fromZod(updateUserSchema),
  CreateSupplierBody: fromZod(createSupplierSchema),
  UpdateSupplierBody: fromZod(updateSupplierSchema),
  CreateProductBody: fromZod(createProductSchema),
  UpdateProductBody: fromZod(updateProductSchema),
  CreateIncomingBody: fromZod(createIncomingSchema),
  CreateOutgoingBody: fromZod(createOutgoingSchema),
  CreateWriteOffBody: fromZod(createWriteOffSchema),
  CreateCheckBody: fromZod(createCheckSchema),
};

const description = `
REST API системи управління складським обліком та аналізу товарообігу.

## Автентифікація

1. Отримайте токен: \`POST /auth/login\` (або \`POST /auth/register\`).
2. Натисніть **Authorize** угорі й вставте значення поля \`token\` (без слова Bearer).
3. Усі захищені запити передають заголовок \`Authorization: Bearer <token>\`.

Токен — JWT із payload \`{ userId, role }\`. Без токена захищені маршрути повертають **401**, з токеном, але забороненою роллю — **403** (перевірка ролі виконується до бізнес-логіки).

## Ролі доступу (RBAC)

| Дія | ADMIN | MANAGER | STOREKEEPER |
|---|:---:|:---:|:---:|
| Керування користувачами | ✅ | ❌ | ❌ |
| Товари / постачальники: запис | ✅ | ✅ | ❌ (лише перегляд) |
| Прихід / продаж / списання | ✅ | ✅ | ✅ |
| Інвентаризація | ✅ | ✅ | ✅ |
| Аналітика | ✅ | ✅ | ❌ |
| Зведені звіти (PDF/Excel) | ✅ | ✅ | ❌ |
| Звіт по персоналу | ✅ | ❌ | ❌ |
| Експорт накладної | ✅ | ✅ | лише власні |

## Особливості

- Усі операції, що змінюють залишок, виконуються **атомарно** в одній транзакції БД; продаж/списання більше за залишок повертає **400** і не змінює даних.
- Користувачі та товари не видаляються фізично — деактивуються через \`PATCH\` з \`is_active: false\`.
- Гроші повертаються числами (\`number\`), дати — у форматі ISO 8601.
- Помилки мають вигляд \`{ "error": "текст" }\`.
`.trim();

const tags = [
  { name: "Auth", description: "Реєстрація й вхід, видача JWT" },
  { name: "Users", description: "Керування користувачами (лише ADMIN)" },
  { name: "Suppliers", description: "Постачальники та їхній рейтинг" },
  { name: "Products", description: "Каталог товарів, пошук і фільтри" },
  { name: "Transactions", description: "Складські операції: прихід, продаж, списання, журнал накладних" },
  { name: "Inventory", description: "Інвентаризація й автоматичні коригування залишків" },
  { name: "Notifications", description: "Сповіщення про дефіцит за пороговими значеннями" },
  { name: "Analytics", description: "Товарообіг, динаміка, маржа, неліквід (ADMIN/MANAGER)" },
  { name: "Reports", description: "Експорт звітів і накладних у PDF/Excel" },
  { name: "System", description: "Службові ендпоінти" },
];

const paths = {
  "/health": {
    get: op({
      tag: "System",
      summary: "Перевірка працездатності",
      ok: { description: "Сервіс працює", content: json({ type: "object", properties: { status: { type: "string", example: "ok" } } }) },
    }),
  },

  "/auth/register": {
    post: op({
      tag: "Auth",
      summary: "Реєстрація користувача",
      description: "Створює обліковий запис, пароль зберігається як bcrypt-хеш. Одразу повертає JWT.",
      body: {
        schema: ref("RegisterBody"),
        example: { full_name: "Іван Петренко", email: "ivan@example.com", password: "test1234", role: "MANAGER" },
      },
      ok: { status: "201", description: "Користувача створено", content: json(ref("AuthResponse")) },
      errors: [409],
    }),
  },
  "/auth/login": {
    post: op({
      tag: "Auth",
      summary: "Вхід (отримання JWT)",
      description: "Деактивований користувач увійти не може.",
      body: { schema: ref("LoginBody"), example: { email: "admin@test.com", password: "test1234" } },
      ok: { description: "Токен видано", content: json(ref("AuthResponse")) },
      errors: [401],
    }),
  },

  "/users": {
    get: op({
      tag: "Users",
      summary: "Список користувачів",
      roles: ["ADMIN"],
      ok: { description: "Користувачі (без password_hash)", content: json(arrayOf(ref("User"))) },
    }),
    post: op({
      tag: "Users",
      summary: "Створити користувача",
      roles: ["ADMIN"],
      body: { schema: ref("CreateUserBody") },
      ok: { status: "201", description: "Користувача створено", content: json(ref("User")) },
    }),
  },
  "/users/{id}": {
    get: op({
      tag: "Users",
      summary: "Отримати користувача",
      roles: ["ADMIN"],
      parameters: [idParam],
      ok: { description: "Користувач", content: json(ref("User")) },
      errors: [404],
    }),
    patch: op({
      tag: "Users",
      summary: "Редагувати / деактивувати користувача",
      description: "Усі поля необов'язкові. Деактивація — `is_active: false` (фізичного видалення немає).",
      roles: ["ADMIN"],
      parameters: [idParam],
      body: { schema: ref("UpdateUserBody"), example: { is_active: false } },
      ok: { description: "Оновлений користувач", content: json(ref("User")) },
      errors: [404],
    }),
  },

  "/suppliers": {
    get: op({
      tag: "Suppliers",
      summary: "Список постачальників",
      roles: ALL_ROLES,
      parameters: [query("search", "Пошук за назвою (без урахування регістру)")],
      ok: { description: "Постачальники", content: json(arrayOf(ref("Supplier"))) },
    }),
    post: op({
      tag: "Suppliers",
      summary: "Створити постачальника",
      description: "Поле `rating` вручну не задається — воно рахується автоматично з приходів.",
      roles: MANAGERS,
      body: { schema: ref("CreateSupplierBody") },
      ok: { status: "201", description: "Постачальника створено", content: json(ref("Supplier")) },
    }),
  },
  "/suppliers/{id}": {
    get: op({
      tag: "Suppliers",
      summary: "Отримати постачальника",
      roles: ALL_ROLES,
      parameters: [idParam],
      ok: { description: "Постачальник", content: json(ref("Supplier")) },
      errors: [404],
    }),
    patch: op({
      tag: "Suppliers",
      summary: "Редагувати постачальника",
      roles: MANAGERS,
      parameters: [idParam],
      body: { schema: ref("UpdateSupplierBody") },
      ok: { description: "Оновлений постачальник", content: json(ref("Supplier")) },
      errors: [404],
    }),
    delete: op({
      tag: "Suppliers",
      summary: "Видалити постачальника",
      description: "Заборонено, якщо є пов'язані товари або транзакції — щоб не ламати історію накладних.",
      roles: MANAGERS,
      parameters: [idParam],
      ok: { status: "204", description: "Видалено" },
      errors: [400, 404],
    }),
  },

  "/products": {
    get: op({
      tag: "Products",
      summary: "Список товарів",
      roles: ALL_ROLES,
      parameters: [
        query("search", "Пошук за назвою або SKU (без урахування регістру)"),
        query("category", "Точний збіг категорії"),
      ],
      ok: { description: "Товари (разом з неактивними)", content: json(arrayOf(ref("Product"))) },
    }),
    post: op({
      tag: "Products",
      summary: "Створити товар",
      description:
        "SKU унікальний (дубль → 400). Початковий залишок завжди 0 — залишок змінюється лише складськими операціями.",
      roles: MANAGERS,
      body: {
        schema: ref("CreateProductBody"),
        example: { sku: "SKU-001", name: "Ноутбук Lenovo", category: "Ноутбуки", purchase_price: 24000, selling_price: 31200, min_threshold: 5 },
      },
      ok: { status: "201", description: "Товар створено", content: json(ref("Product")) },
    }),
  },
  "/products/{id}": {
    get: op({
      tag: "Products",
      summary: "Отримати товар",
      roles: ALL_ROLES,
      parameters: [idParam],
      ok: { description: "Товар", content: json(ref("Product")) },
      errors: [404],
    }),
    patch: op({
      tag: "Products",
      summary: "Редагувати / деактивувати товар",
      description: "Деактивація — `is_active: false`. Залишок (`quantity`) через цей ендпоінт змінити неможливо.",
      roles: MANAGERS,
      parameters: [idParam],
      body: { schema: ref("UpdateProductBody"), example: { is_active: false } },
      ok: { description: "Оновлений товар", content: json(ref("Product")) },
      errors: [404],
    }),
  },

  "/transactions": {
    get: op({
      tag: "Transactions",
      summary: "Журнал накладних",
      description: "Пагінація по 20 записів, нові першими. Фільтри комбінуються.",
      roles: ALL_ROLES,
      parameters: [
        query("type", "Тип операції", ref("TransactionType")),
        fromParam,
        toParam,
        query("search", "Пошук за постачальником, клієнтом або причиною"),
        query("product_id", "Лише накладні, що містять цей товар", uuid),
        pageParam,
      ],
      ok: { description: "Сторінка накладних", content: json(ref("TransactionPage")) },
      errors: [400],
    }),
  },
  "/transactions/incoming": {
    post: op({
      tag: "Transactions",
      summary: "Прихід товару",
      description:
        "В одній транзакції БД: створює накладну, збільшує залишок на фактично прийняту кількість і перераховує рейтинг постачальника `SUM(quantity)/SUM(ordered_quantity)*100`. Якщо ціна не вказана — береться закупівельна ціна товару.",
      roles: ALL_ROLES,
      body: { schema: ref("CreateIncomingBody") },
      ok: { status: "201", description: "Накладну створено", content: json(ref("Transaction")) },
    }),
  },
  "/transactions/outgoing": {
    post: op({
      tag: "Transactions",
      summary: "Продаж товару",
      description:
        "Залишок зменшується умовним атомарним оновленням (`quantity >= потрібної кількості`). Якщо для будь-якого рядка залишку не вистачає — відкочується вся накладна (400). Після зменшення перевіряється поріг дефіциту й за потреби створюється сповіщення.",
      roles: ALL_ROLES,
      body: { schema: ref("CreateOutgoingBody") },
      ok: { status: "201", description: "Накладну створено", content: json(ref("Transaction")) },
    }),
  },
  "/transactions/write-off": {
    post: op({
      tag: "Transactions",
      summary: "Списання товару",
      description: "Та сама атомарна логіка, що й у продажу; причина списання обов'язкова.",
      roles: ALL_ROLES,
      body: { schema: ref("CreateWriteOffBody") },
      ok: { status: "201", description: "Накладну створено", content: json(ref("Transaction")) },
    }),
  },
  "/transactions/{id}": {
    get: op({
      tag: "Transactions",
      summary: "Накладна за ідентифікатором",
      description: "Повна накладна з рядками й товарами. Для коригувань додатково повертає `inventory_check` (очікувано/фактично/різниця).",
      roles: ALL_ROLES,
      parameters: [idParam],
      ok: { description: "Накладна", content: json(ref("Transaction")) },
      errors: [404],
    }),
  },
  "/transactions/{id}/export": {
    get: op({
      tag: "Reports",
      summary: "Експорт накладної (PDF / Excel)",
      description: "Комірник може експортувати лише накладні, які оформив сам.",
      roles: ALL_ROLES,
      parameters: [idParam, formatParam(["pdf", "excel"])],
      ok: { description: "Файл накладної", content: { ...binary(PDF), ...binary(XLSX) } },
      errors: [403, 404],
    }),
  },

  "/inventory/products/{id}/expected": {
    get: op({
      tag: "Inventory",
      summary: "Очікуваний залишок товару",
      description: "Поточний `Product.quantity` — показується як очікуване значення перед введенням фактичного.",
      roles: ALL_ROLES,
      parameters: [idParam],
      ok: {
        description: "Очікуваний залишок",
        content: json({ type: "object", properties: { product_id: uuid, sku: str, name: str, expected_qty: int } }),
      },
      errors: [404],
    }),
  },
  "/inventory/checks": {
    get: op({
      tag: "Inventory",
      summary: "Історія інвентаризацій",
      roles: ALL_ROLES,
      parameters: [query("search", "Пошук за SKU або назвою товару"), fromParam, toParam, pageParam],
      ok: { description: "Сторінка перевірок", content: json(ref("InventoryCheckPage")) },
    }),
    post: op({
      tag: "Inventory",
      summary: "Провести інвентаризацію товару",
      description:
        "Розраховує `difference = actual_qty − expected_qty`. Якщо різниця ≠ 0 — створює накладну типу ADJUSTMENT, встановлює залишок рівним `actual_qty` і лінкує її з перевіркою; якщо різниці немає — записується лише сама перевірка. Якщо залишок змінився під час перевірки — 409.",
      roles: ALL_ROLES,
      body: { schema: ref("CreateCheckBody") },
      ok: { status: "201", description: "Перевірку проведено", content: json(ref("InventoryCheck")) },
      errors: [409],
    }),
  },

  "/notifications": {
    get: op({
      tag: "Notifications",
      summary: "Сповіщення про дефіцит",
      description:
        "Сповіщення створюються автоматично після операцій, що зменшують залишок нижче порога, без дублювання, доки попереднє не прочитане (або товар не поповнено вище порога).",
      roles: ALL_ROLES,
      parameters: [query("unread", "`true` — лише непрочитані", { type: "string", enum: ["true"] }), pageParam],
      ok: { description: "Сторінка сповіщень із лічильником непрочитаних", content: json(ref("NotificationPage")) },
    }),
  },
  "/notifications/read-all": {
    patch: op({
      tag: "Notifications",
      summary: "Позначити всі прочитаними",
      roles: ALL_ROLES,
      ok: { description: "Кількість оновлених", content: json({ type: "object", properties: { updated: int } }) },
    }),
  },
  "/notifications/{id}/read": {
    patch: op({
      tag: "Notifications",
      summary: "Позначити сповіщення прочитаним",
      roles: ALL_ROLES,
      parameters: [idParam],
      ok: { description: "Оновлене сповіщення", content: json(ref("Notification")) },
      errors: [404],
    }),
  },

  "/analytics/top-products": {
    get: op({
      tag: "Analytics",
      summary: "Топ товарів за оборотом",
      description: "Оборот = сума `quantity × price` по продажах за період.",
      roles: MANAGERS,
      parameters: [fromParam, toParam, query("limit", "Кількість позицій (1–100), за замовчуванням 10", { type: "integer", default: 10 })],
      ok: {
        description: "Товари за спаданням обороту",
        content: json(arrayOf({ type: "object", properties: { id: uuid, sku: str, name: str, category: str, units_sold: int, revenue: num } })),
      },
    }),
  },
  "/analytics/stale-products": {
    get: op({
      tag: "Analytics",
      summary: "Неліквід: товари без продажів",
      roles: MANAGERS,
      parameters: [query("days", "Скільки днів без продажу, за замовчуванням 30", { type: "integer", default: 30 })],
      ok: {
        description: "Активні товари без продажів за N днів",
        content: json({
          type: "object",
          properties: {
            days: int,
            items: arrayOf({
              type: "object",
              properties: { id: uuid, sku: str, name: str, category: str, quantity: int, stock_value: num, last_sale_at: nullable(dateTime), days_without_sale: nullable(int) },
            }),
          },
        }),
      },
    }),
  },
  "/analytics/sales-trend": {
    get: op({
      tag: "Analytics",
      summary: "Динаміка продажів",
      description: "За замовчуванням — останні 30 днів. Порожні періоди заповнюються нулями.",
      roles: MANAGERS,
      parameters: trendParams,
      ok: { description: "Виручка по днях/тижнях", content: json(trendResponse("Виручка з продажів")) },
      errors: [400],
    }),
  },
  "/analytics/expenses-trend": {
    get: op({
      tag: "Analytics",
      summary: "Динаміка витрат",
      description: "Та сама структура, що й у продажів, але по закупівлях (приходах): `revenue` тут означає суму витрат.",
      roles: MANAGERS,
      parameters: trendParams,
      ok: { description: "Витрати на закупівлю по днях/тижнях", content: json(trendResponse("Витрати на закупівлю")) },
      errors: [400],
    }),
  },
  "/analytics/margin": {
    get: op({
      tag: "Analytics",
      summary: "Маржа по товарах і категоріях",
      description: "Маржа = `selling_price − purchase_price`, націнка — у відсотках до закупівельної ціни.",
      roles: MANAGERS,
      ok: {
        description: "Маржа по кожному активному товару та середня по категоріях",
        content: json({
          type: "object",
          properties: {
            products: arrayOf({
              type: "object",
              properties: { id: uuid, sku: str, name: str, category: str, purchase_price: num, selling_price: num, margin: num, margin_percent: num, quantity: int },
            }),
            categories: arrayOf({
              type: "object",
              properties: { category: str, products: int, avg_margin: num, avg_margin_percent: num },
            }),
          },
        }),
      },
    }),
  },
  "/analytics/financial-summary": {
    get: op({
      tag: "Analytics",
      summary: "Фінансове зведення за період",
      description: "`expenses` — витрачене на закупівлю (приходи), `revenue` — виручене з продажів.",
      roles: MANAGERS,
      parameters: [fromParam, toParam],
      ok: { description: "Зведення", content: json({ type: "object", properties: { expenses: num, revenue: num } }) },
    }),
  },
  "/analytics/suppliers-rating": {
    get: op({
      tag: "Analytics",
      summary: "Рейтинг постачальників",
      description: "Від найкращого до найгіршого за кешованим `Supplier.rating`; постачальники без поставок — в кінці.",
      roles: MANAGERS,
      ok: {
        description: "Постачальники з рейтингом і кількістю накладних",
        content: json(arrayOf({ type: "object", properties: { id: uuid, name: str, contact_info: nullable(str), rating: nullable(num), deliveries: int } })),
      },
    }),
  },

  "/reports/deficit/export": {
    get: op({
      tag: "Reports",
      summary: "Звіт «Дефіцитні товари»",
      description: "Формується напряму з поточних залишків (`quantity <= min_threshold`), а не з історії сповіщень.",
      roles: MANAGERS,
      parameters: [formatParam(["pdf", "excel"])],
      ok: { description: "Файл звіту", content: { ...binary(PDF), ...binary(XLSX) } },
      errors: [400],
    }),
  },
  "/reports/products/export": {
    get: op({
      tag: "Reports",
      summary: "Звіт «Активні товари»",
      roles: MANAGERS,
      parameters: [formatParam(["pdf", "excel"])],
      ok: { description: "Файл звіту", content: { ...binary(PDF), ...binary(XLSX) } },
      errors: [400],
    }),
  },
  "/reports/turnover/export": {
    get: op({
      tag: "Reports",
      summary: "Звіт товарообігу за період (Excel)",
      description: "Три аркуші: зведення, товари, розбивка по днях. Без періоду — останні 30 днів.",
      roles: MANAGERS,
      parameters: [formatParam(["excel"], false), fromParam, toParam],
      ok: { description: "Excel-файл", content: binary(XLSX) },
      errors: [400],
    }),
  },
  "/reports/personnel/export": {
    get: op({
      tag: "Reports",
      summary: "Звіт по персоналу (Excel)",
      description: "Усі накладні обраного користувача за період.",
      roles: ["ADMIN"],
      parameters: [query("user_id", "Користувач, за яким формується звіт", uuid, true), formatParam(["excel"], false), fromParam, toParam],
      ok: { description: "Excel-файл", content: binary(XLSX) },
      errors: [400, 404],
    }),
  },
};

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Warehouse Management System API",
    version: "1.0.0",
    description,
  },
  servers: [{ url: "/", description: "Поточний сервер" }],
  tags,
  security: [{ bearerAuth: [] }],
  paths,
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "JWT з POST /auth/login" },
    },
    schemas,
  },
};
