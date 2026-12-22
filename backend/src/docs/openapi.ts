import { NotificationKind, PurchaseOrderStatus, Role, TransactionType, Unit } from "@prisma/client";
import type { ZodTypeAny } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { EXPORT_FORMATS } from "../lib/http";
import { ADMIN_ONLY, ALL_ROLES, MANAGEMENT } from "../middleware/requireRole";
import { loginSchema } from "../modules/auth";
import { createUserSchema, updateUserSchema } from "../modules/users";
import { createSupplierSchema, updateSupplierSchema } from "../modules/suppliers";
import { STOCK_STATUSES, createProductSchema, updateProductSchema } from "../modules/products";
import { createMenuItemSchema, updateMenuItemSchema } from "../modules/menu";
import { createSaleSchema, previewSaleSchema } from "../modules/sales";
import { createIncomingSchema, createWriteOffSchema } from "../modules/transactions";
import { createSessionSchema } from "../modules/inventory";
import {
  createOrderSchema,
  generateOrdersSchema,
  receiveOrderSchema,
  updateOrderSchema,
} from "../modules/purchase-orders";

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
const object = (properties: Record<string, unknown>, description?: string) => ({
  type: "object",
  ...(description ? { description } : {}),
  properties,
});

const json = (schema: unknown) => ({ "application/json": { schema } });

const errorDescriptions: Record<number, string> = {
  400: "Помилка валідації або порушення бізнес-правила",
  401: "Токен відсутній, недійсний, або користувача деактивовано",
  403: "Роль не має доступу до цієї дії",
  404: "Запис не знайдено",
  409: "Конфлікт стану: недостатньо залишку, дублікат, закритий документ",
  429: "Забагато спроб входу",
};

const param = (name: string, description: string, schema: Record<string, unknown> = str) => ({
  name,
  in: "query",
  required: false,
  description,
  schema,
});

const idParam = { name: "id", in: "path", required: true, description: "UUID запису", schema: uuid };
const orderIdParam = { name: "id", in: "path", required: true, description: "Номер замовлення", schema: int };
const pageParam = param("page", "Сторінка, по 20 записів", { type: "integer", minimum: 1, default: 1 });
const fromParam = param("from", "Початок періоду, YYYY-MM-DD");
const analyticsFromParam = param("from", "Початок періоду, YYYY-MM-DD. Без нього - 30 днів, що закінчуються датою to");
const toParam = param("to", "Кінець періоду, YYYY-MM-DD, включно");
const formatParam = param("format", "Формат файлу", { type: "string", enum: EXPORT_FORMATS, default: "pdf" });
const groupByParam = param("groupBy", "Групування", { type: "string", enum: ["day", "week"], default: "day" });

const PDF = "application/pdf";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const fileContent = {
  [PDF]: { schema: { type: "string", format: "binary" } },
  [XLSX]: { schema: { type: "string", format: "binary" } },
};

interface OperationOptions {
  tag: string;
  summary: string;
  description?: string;
  roles?: Role[];
  parameters?: unknown[];
  body?: string;
  ok: { status?: string; description: string; schema?: unknown; file?: boolean };
  errors?: number[];
}

function operation(options: OperationOptions) {
  const errors = new Set<number>(options.errors ?? []);
  if (options.roles) {
    errors.add(401);
    if (options.roles.length < ALL_ROLES.length) {
      errors.add(403);
    }
  }
  if (options.body) {
    errors.add(400);
  }

  const success = options.ok.file
    ? { description: options.ok.description, content: fileContent }
    : { description: options.ok.description, ...(options.ok.schema ? { content: json(options.ok.schema) } : {}) };

  const responses: Record<string, unknown> = { [options.ok.status ?? "200"]: success };
  for (const code of [...errors].sort()) {
    responses[String(code)] = { description: errorDescriptions[code], content: json(ref("Error")) };
  }

  const access = options.roles ? `**Доступ:** ${options.roles.join(", ")}` : "**Доступ:** публічний";

  return {
    tags: [options.tag],
    summary: options.summary,
    description: [options.description, access].filter(Boolean).join("\n\n"),
    ...(options.roles ? {} : { security: [] }),
    ...(options.parameters ? { parameters: options.parameters } : {}),
    ...(options.body ? { requestBody: { required: true, content: json(ref(options.body)) } } : {}),
    responses,
  };
}

const paged = (item: unknown, extra: Record<string, unknown> = {}) =>
  object({ items: arrayOf(item), total: int, ...extra, page: int, page_size: int, total_pages: int });

const productRef = object({ id: uuid, sku: str, name: str, unit: ref("Unit") });

const schemas = {
  Error: { ...object({ error: str }), required: ["error"], example: { error: "Недостатньо \"Молоко 3,2%\": є 1,5 л, потрібно 2 л" } },
  Role: { type: "string", enum: ALL_ROLES },
  Unit: { type: "string", enum: Object.values(Unit), description: "кг, л або шт" },
  StockStatus: { type: "string", enum: STOCK_STATUSES },
  TransactionType: { type: "string", enum: Object.values(TransactionType) },
  OrderStatus: { type: "string", enum: Object.values(PurchaseOrderStatus) },
  User: object({ id: uuid, full_name: str, email: str, role: ref("Role"), is_active: bool, created_at: dateTime }),
  AuthResponse: object({ token: str, user: ref("User") }),
  Supplier: object({
    id: uuid,
    name: str,
    contact_info: nullable(str),
    rating: nullable({ type: "number", description: "% поставленого від замовленого" }),
    products_count: int,
    deliveries_count: int,
  }),
  Product: object({
    id: uuid,
    sku: str,
    barcode: nullable(str),
    name: str,
    category: str,
    unit: ref("Unit"),
    quantity: { type: "number", description: "Змінюється лише операціями" },
    purchase_price: { type: "number", description: "Ціна за кг, л або шт" },
    min_threshold: { type: "number", description: "Поріг дефіциту" },
    par_level: { type: "number", description: "Норма запасу, до якої дозамовляємо" },
    shelf_life_days: nullable({ type: "integer", description: "Термін придатності за замовчуванням для нових партій" }),
    status: ref("StockStatus"),
    stock_value: num,
    supplier: nullable(object({ id: uuid, name: str })),
    is_active: bool,
  }),
  MenuItem: object({
    id: uuid,
    name: str,
    category: str,
    price: num,
    is_active: bool,
    recipe: arrayOf(object({ product_id: uuid, quantity: num, cost: num, product: productRef })),
    cost_per_serving: num,
    margin: num,
    food_cost_percent: num,
    available_portions: int,
    limiting_product: nullable(str),
  }),
  SalePreview: object({
    ingredients: arrayOf(object({ product_id: uuid, name: str, unit: ref("Unit"), required: num, available: num, enough: bool })),
    revenue: num,
    cost: num,
    can_submit: bool,
  }),
  Sale: object({
    id: uuid,
    note: nullable(str),
    created_at: dateTime,
    user: object({ id: uuid, full_name: str }),
    items: arrayOf(object({ menu_item_id: uuid, quantity: int, price: num, unit_cost: num })),
    portions: int,
    revenue: num,
    cost: num,
    food_cost_percent: num,
  }),
  Transaction: object({
    id: uuid,
    type: ref("TransactionType"),
    reason: nullable(str),
    created_at: dateTime,
    user: object({ id: uuid, full_name: str }),
    supplier: nullable(object({ id: uuid, name: str })),
    purchase_order: nullable(object({ id: int })),
    items: arrayOf(
      object({
        product_id: uuid,
        ordered_quantity: nullable(num),
        quantity: { type: "number", description: "Для коригування зі знаком" },
        price: num,
        total: num,
        product: productRef,
      }),
    ),
    total_amount: num,
  }),
  InventorySession: object({
    id: uuid,
    note: nullable(str),
    created_at: dateTime,
    user: object({ id: uuid, full_name: str }),
    transaction: nullable(object({ id: uuid })),
    counts: arrayOf(
      object({ product: productRef, expected_qty: num, actual_qty: num, difference: num, price: num, difference_value: num }),
    ),
    positions: int,
    mismatches: int,
    shortage_value: num,
    surplus_value: num,
  }),
  PurchaseOrder: object({
    id: int,
    number: { type: "string", example: "ЗП-00012" },
    status: ref("OrderStatus"),
    note: nullable(str),
    created_at: dateTime,
    sent_at: nullable(dateTime),
    received_at: nullable(dateTime),
    supplier: object({ id: uuid, name: str, contact_info: nullable(str) }),
    items: arrayOf(object({ product_id: uuid, quantity: num, price: num, total: num, product: productRef })),
    total_amount: num,
  }),
  OrderSuggestion: object({
    supplier: nullable(object({ id: uuid, name: str })),
    items: arrayOf(
      object({ product_id: uuid, name: str, unit: ref("Unit"), quantity: num, par_level: num, suggested_quantity: num, price: num, total: num, already_ordered: bool }),
    ),
    total_amount: num,
  }),
  StockBatch: object(
    {
      id: uuid,
      initial_qty: num,
      remaining_qty: num,
      received_at: dateTime,
      expires_at: nullable(dateTime),
      days_left: nullable(int),
      is_expired: bool,
    },
    "Партія приходу. Витрата списує спершу партію з найближчим терміном (FEFO)",
  ),
  Notification: object({
    id: uuid,
    kind: { type: "string", enum: Object.values(NotificationKind) },
    message: str,
    is_read: bool,
    created_at: dateTime,
    product: object({ id: uuid, sku: str, name: str, unit: ref("Unit"), quantity: num, min_threshold: num }),
    batch: nullable(object({ id: uuid, remaining_qty: num, expires_at: nullable(dateTime) })),
  }),
  LoginBody: fromZod(loginSchema),
  CreateUserBody: fromZod(createUserSchema),
  UpdateUserBody: fromZod(updateUserSchema),
  CreateSupplierBody: fromZod(createSupplierSchema),
  UpdateSupplierBody: fromZod(updateSupplierSchema),
  CreateProductBody: fromZod(createProductSchema),
  UpdateProductBody: fromZod(updateProductSchema),
  CreateMenuItemBody: fromZod(createMenuItemSchema),
  UpdateMenuItemBody: fromZod(updateMenuItemSchema),
  PreviewSaleBody: fromZod(previewSaleSchema),
  CreateSaleBody: fromZod(createSaleSchema),
  CreateIncomingBody: fromZod(createIncomingSchema),
  CreateWriteOffBody: fromZod(createWriteOffSchema),
  CreateInventoryBody: fromZod(createSessionSchema),
  CreateOrderBody: fromZod(createOrderSchema),
  UpdateOrderBody: fromZod(updateOrderSchema),
  GenerateOrdersBody: fromZod(generateOrdersSchema),
  ReceiveOrderBody: fromZod(receiveOrderSchema),
};

const description = `
REST API складського обліку кав'ярні Tiger Tea.

## Як увійти

1. \`POST /auth/login\` з демо-акаунтом із README.
2. Натисніть **Authorize** і вставте значення \`token\`.

Кожен запит перевіряє, що користувач досі активний, і бере роль з бази, тому деактивація або зміна ролі діє одразу.

## Ролі

| Дія | ADMIN | MANAGER | BARISTA |
|---|:---:|:---:|:---:|
| Користувачі | так | ні | ні |
| Інгредієнти, меню, постачальники: зміни | так | так | перегляд |
| Продажі, прихід, списання, інвентаризація | так | так | так |
| Прийом замовлення постачальника | так | так | так |
| Формування і надсилання замовлень | так | так | ні |
| Прогноз запасів | так | так | так |
| Фінансова аналітика і зведені звіти | так | так | ні |
| Звіт по працівнику | так | ні | ні |
| Документ операції у PDF/Excel | так | так | лише власні |

## Правила обліку

- Залишок змінюється тільки операціями, кожна виконується однією транзакцією БД.
- Продаж напою списує інгредієнти за техкартою. Якщо чогось бракує, продаж не проводиться (409).
- Інвентаризація фіксує всі розбіжності одним документом коригування.
- Кількості в кг, л або шт з точністю до 0,001, штучні позиції лише цілими.
`.trim();

const tags = [
  { name: "Auth", description: "Вхід і поточний користувач" },
  { name: "Users", description: "Працівники (ADMIN)" },
  { name: "Suppliers", description: "Постачальники та їхній рейтинг" },
  { name: "Products", description: "Інгредієнти й витратні матеріали" },
  { name: "Menu", description: "Напої та техкарти" },
  { name: "Sales", description: "Продажі напоїв зі списанням інгредієнтів" },
  { name: "Transactions", description: "Прихід, списання, журнал операцій" },
  { name: "Inventory", description: "Інвентаризація" },
  { name: "PurchaseOrders", description: "Замовлення постачальникам" },
  { name: "Notifications", description: "Сповіщення про дефіцит" },
  { name: "Analytics", description: "Фудкост, динаміка, прогноз запасів" },
  { name: "Reports", description: "Звіти PDF/Excel" },
  { name: "System", description: "Службове" },
];

const paths = {
  "/health": {
    get: operation({ tag: "System", summary: "Перевірка працездатності", ok: { description: "Сервіс працює" } }),
  },
  "/auth/login": {
    post: operation({
      tag: "Auth",
      summary: "Вхід",
      body: "LoginBody",
      ok: { description: "Токен і користувач", schema: ref("AuthResponse") },
      errors: [401, 429],
    }),
  },
  "/auth/me": {
    get: operation({ tag: "Auth", summary: "Поточний користувач", roles: ALL_ROLES, ok: { description: "Користувач", schema: ref("User") } }),
  },
  "/users": {
    get: operation({ tag: "Users", summary: "Список працівників", roles: ADMIN_ONLY, ok: { description: "Працівники", schema: arrayOf(ref("User")) } }),
    post: operation({ tag: "Users", summary: "Додати працівника", roles: ADMIN_ONLY, body: "CreateUserBody", ok: { status: "201", description: "Створено", schema: ref("User") }, errors: [409] }),
  },
  "/users/{id}": {
    get: operation({ tag: "Users", summary: "Працівник", roles: ADMIN_ONLY, parameters: [idParam], ok: { description: "Працівник", schema: ref("User") }, errors: [404] }),
    patch: operation({
      tag: "Users",
      summary: "Змінити працівника",
      description: "Адміністратор не може деактивувати себе чи зняти з себе роль ADMIN.",
      roles: ADMIN_ONLY,
      parameters: [idParam],
      body: "UpdateUserBody",
      ok: { description: "Оновлено", schema: ref("User") },
      errors: [404, 409],
    }),
  },
  "/suppliers": {
    get: operation({ tag: "Suppliers", summary: "Постачальники", roles: ALL_ROLES, ok: { description: "Список", schema: arrayOf(ref("Supplier")) } }),
    post: operation({ tag: "Suppliers", summary: "Додати постачальника", roles: MANAGEMENT, body: "CreateSupplierBody", ok: { status: "201", description: "Створено", schema: ref("Supplier") }, errors: [409] }),
  },
  "/suppliers/{id}": {
    get: operation({ tag: "Suppliers", summary: "Постачальник з позиціями й поставками", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Постачальник", schema: ref("Supplier") }, errors: [404] }),
    patch: operation({ tag: "Suppliers", summary: "Змінити постачальника", roles: MANAGEMENT, parameters: [idParam], body: "UpdateSupplierBody", ok: { description: "Оновлено", schema: ref("Supplier") }, errors: [404, 409] }),
    delete: operation({ tag: "Suppliers", summary: "Видалити постачальника без історії", roles: MANAGEMENT, parameters: [idParam], ok: { status: "204", description: "Видалено" }, errors: [404, 409] }),
  },
  "/products": {
    get: operation({
      tag: "Products",
      summary: "Інгредієнти",
      roles: ALL_ROLES,
      parameters: [
        param("search", "Назва, артикул або штрихкод"),
        param("category", "Категорія"),
        param("status", "Стан запасу", ref("StockStatus")),
        param("include_inactive", "Показати неактивні", { type: "string", enum: ["true", "false"] }),
      ],
      ok: { description: "Список", schema: arrayOf(ref("Product")) },
      errors: [400],
    }),
    post: operation({ tag: "Products", summary: "Додати інгредієнт", description: "Залишок стартує з 0 і зростає тільки приходом.", roles: MANAGEMENT, body: "CreateProductBody", ok: { status: "201", description: "Створено", schema: ref("Product") }, errors: [409] }),
  },
  "/products/categories": {
    get: operation({ tag: "Products", summary: "Категорії", roles: ALL_ROLES, ok: { description: "Назви категорій", schema: arrayOf(str) } }),
  },
  "/products/barcode/{barcode}": {
    get: operation({
      tag: "Products",
      summary: "Пошук за штрихкодом",
      description: "Використовується сканером камери на приході та інвентаризації.",
      roles: ALL_ROLES,
      parameters: [{ name: "barcode", in: "path", required: true, schema: str }],
      ok: { description: "Позиція", schema: ref("Product") },
      errors: [404],
    }),
  },
  "/products/expiring": {
    get: operation({
      tag: "Products",
      summary: "Партії з терміном, що спливає",
      description: "Прострочені партії й ті, що спливають протягом days днів (за замовчуванням 3, максимум 30).",
      roles: ALL_ROLES,
      parameters: [param("days", "Горизонт у днях", int)],
      ok: { description: "Партії", schema: object({ days: int, items: arrayOf(ref("StockBatch")) }) },
    }),
  },
  "/products/{id}/movement": {
    get: operation({
      tag: "Products",
      summary: "Картка руху позиції",
      description: "Щоденний прихід, витрата й залишок на кінець дня, відновлені з журналу; середня витрата, на скільки днів вистачить, напої з цим інгредієнтом і партії.",
      roles: ALL_ROLES,
      parameters: [idParam, param("days", "Період: 7, 30 або 90 днів", int)],
      ok: { description: "Рух позиції" },
      errors: [400, 404],
    }),
  },
  "/products/{id}/barcode": {
    post: operation({
      tag: "Products",
      summary: "Присвоїти внутрішній штрихкод",
      description: "Генерує EAN-13 з префіксом 2000 для позицій без заводського коду (розфасовка, власні заготовки).",
      roles: MANAGEMENT,
      parameters: [idParam],
      ok: { description: "Позиція зі штрихкодом", schema: ref("Product") },
      errors: [404, 409],
    }),
  },
  "/products/{id}": {
    get: operation({ tag: "Products", summary: "Інгредієнт", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Позиція", schema: ref("Product") }, errors: [404] }),
    patch: operation({ tag: "Products", summary: "Змінити інгредієнт", roles: MANAGEMENT, parameters: [idParam], body: "UpdateProductBody", ok: { description: "Оновлено", schema: ref("Product") }, errors: [404, 409] }),
  },
  "/menu": {
    get: operation({
      tag: "Menu",
      summary: "Меню з собівартістю",
      roles: ALL_ROLES,
      parameters: [param("search", "Назва"), param("category", "Категорія"), param("include_inactive", "Показати приховані")],
      ok: { description: "Напої", schema: arrayOf(ref("MenuItem")) },
    }),
    post: operation({ tag: "Menu", summary: "Додати напій з техкартою", roles: MANAGEMENT, body: "CreateMenuItemBody", ok: { status: "201", description: "Створено", schema: ref("MenuItem") }, errors: [409] }),
  },
  "/menu/{id}": {
    get: operation({ tag: "Menu", summary: "Напій", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Напій", schema: ref("MenuItem") }, errors: [404] }),
    patch: operation({ tag: "Menu", summary: "Змінити напій або техкарту", roles: MANAGEMENT, parameters: [idParam], body: "UpdateMenuItemBody", ok: { description: "Оновлено", schema: ref("MenuItem") }, errors: [404, 409] }),
  },
  "/sales": {
    get: operation({ tag: "Sales", summary: "Журнал продажів", roles: ALL_ROLES, parameters: [fromParam, toParam, param("user_id", "Працівник", uuid), pageParam], ok: { description: "Сторінка", schema: paged(ref("Sale")) } }),
    post: operation({
      tag: "Sales",
      summary: "Провести продаж",
      description: "Списує інгредієнти за техкартами одним документом витрати.",
      roles: ALL_ROLES,
      body: "CreateSaleBody",
      ok: { status: "201", description: "Продаж", schema: ref("Sale") },
      errors: [409],
    }),
  },
  "/sales/preview": {
    post: operation({ tag: "Sales", summary: "Попередній розрахунок витрати", roles: ALL_ROLES, body: "PreviewSaleBody", ok: { description: "Потреба в інгредієнтах", schema: ref("SalePreview") } }),
  },
  "/sales/{id}": {
    get: operation({ tag: "Sales", summary: "Продаж", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Продаж", schema: ref("Sale") }, errors: [404] }),
  },
  "/transactions": {
    get: operation({
      tag: "Transactions",
      summary: "Журнал операцій",
      roles: ALL_ROLES,
      parameters: [
        fromParam,
        toParam,
        param("type", "Тип", ref("TransactionType")),
        param("search", "Постачальник, причина або позиція"),
        param("product_id", "Позиція", uuid),
        param("user_id", "Працівник", uuid),
        pageParam,
      ],
      ok: { description: "Сторінка", schema: paged(ref("Transaction")) },
      errors: [400],
    }),
  },
  "/transactions/incoming": {
    post: operation({
      tag: "Transactions",
      summary: "Прихід від постачальника",
      description: "Оновлює закупівельну ціну і рейтинг постачальника.",
      roles: ALL_ROLES,
      body: "CreateIncomingBody",
      ok: { status: "201", description: "Документ", schema: ref("Transaction") },
    }),
  },
  "/transactions/write-off": {
    post: operation({ tag: "Transactions", summary: "Списання", roles: ALL_ROLES, body: "CreateWriteOffBody", ok: { status: "201", description: "Документ", schema: ref("Transaction") }, errors: [409] }),
  },
  "/transactions/{id}": {
    get: operation({ tag: "Transactions", summary: "Документ", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Документ", schema: ref("Transaction") }, errors: [404] }),
  },
  "/transactions/{id}/export": {
    get: operation({ tag: "Reports", summary: "Накладна або акт у PDF/Excel", description: "Бариста може завантажити лише власні документи.", roles: ALL_ROLES, parameters: [idParam, formatParam], ok: { description: "Файл", file: true }, errors: [400, 403, 404] }),
  },
  "/inventory/sessions": {
    get: operation({ tag: "Inventory", summary: "Інвентаризації", roles: ALL_ROLES, parameters: [fromParam, toParam, pageParam], ok: { description: "Сторінка", schema: paged(ref("InventorySession")) } }),
    post: operation({ tag: "Inventory", summary: "Провести інвентаризацію", roles: ALL_ROLES, body: "CreateInventoryBody", ok: { status: "201", description: "Акт", schema: ref("InventorySession") } }),
  },
  "/inventory/sessions/{id}": {
    get: operation({ tag: "Inventory", summary: "Акт інвентаризації", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Акт", schema: ref("InventorySession") }, errors: [404] }),
  },
  "/inventory/sessions/{id}/export": {
    get: operation({ tag: "Reports", summary: "Акт інвентаризації у PDF/Excel", roles: ALL_ROLES, parameters: [idParam, formatParam], ok: { description: "Файл", file: true }, errors: [400, 404] }),
  },
  "/purchase-orders": {
    get: operation({ tag: "PurchaseOrders", summary: "Замовлення", roles: ALL_ROLES, parameters: [param("status", "Статус", ref("OrderStatus")), pageParam], ok: { description: "Сторінка", schema: paged(ref("PurchaseOrder")) }, errors: [400] }),
    post: operation({ tag: "PurchaseOrders", summary: "Створити замовлення вручну", roles: MANAGEMENT, body: "CreateOrderBody", ok: { status: "201", description: "Чернетка", schema: ref("PurchaseOrder") } }),
  },
  "/purchase-orders/suggestions": {
    get: operation({ tag: "PurchaseOrders", summary: "Що дозамовити до норми запасу", roles: ALL_ROLES, ok: { description: "Групи по постачальниках", schema: arrayOf(ref("OrderSuggestion")) } }),
  },
  "/purchase-orders/generate": {
    post: operation({ tag: "PurchaseOrders", summary: "Сформувати чернетки за нормою запасу", roles: MANAGEMENT, body: "GenerateOrdersBody", ok: { status: "201", description: "Чернетки", schema: arrayOf(ref("PurchaseOrder")) }, errors: [409] }),
  },
  "/purchase-orders/{id}": {
    get: operation({ tag: "PurchaseOrders", summary: "Замовлення", roles: ALL_ROLES, parameters: [orderIdParam], ok: { description: "Замовлення", schema: ref("PurchaseOrder") }, errors: [404] }),
    patch: operation({ tag: "PurchaseOrders", summary: "Змінити чернетку", roles: MANAGEMENT, parameters: [orderIdParam], body: "UpdateOrderBody", ok: { description: "Оновлено", schema: ref("PurchaseOrder") }, errors: [404, 409] }),
  },
  "/purchase-orders/{id}/send": {
    post: operation({ tag: "PurchaseOrders", summary: "Позначити надісланим", roles: MANAGEMENT, parameters: [orderIdParam], ok: { description: "Надіслано", schema: ref("PurchaseOrder") }, errors: [404, 409] }),
  },
  "/purchase-orders/{id}/cancel": {
    post: operation({ tag: "PurchaseOrders", summary: "Скасувати", roles: MANAGEMENT, parameters: [orderIdParam], ok: { description: "Скасовано", schema: ref("PurchaseOrder") }, errors: [404, 409] }),
  },
  "/purchase-orders/{id}/receive": {
    post: operation({
      tag: "PurchaseOrders",
      summary: "Прийняти поставку",
      description: "Створює прихід із замовленою і фактичною кількістю, закриває замовлення.",
      roles: ALL_ROLES,
      parameters: [orderIdParam],
      body: "ReceiveOrderBody",
      ok: { status: "201", description: "Документ приходу", schema: ref("Transaction") },
      errors: [404, 409],
    }),
  },
  "/purchase-orders/{id}/export": {
    get: operation({ tag: "Reports", summary: "Замовлення у PDF/Excel", roles: ALL_ROLES, parameters: [orderIdParam, formatParam], ok: { description: "Файл", file: true }, errors: [400, 404] }),
  },
  "/notifications": {
    get: operation({
      tag: "Notifications",
      summary: "Сповіщення",
      roles: ALL_ROLES,
      parameters: [param("unread", "Лише непрочитані", { type: "string", enum: ["true", "false"] }), pageParam],
      ok: { description: "Сторінка", schema: paged(ref("Notification"), { unread_count: int }) },
    }),
  },
  "/notifications/read-all": {
    patch: operation({ tag: "Notifications", summary: "Прочитати всі", roles: ALL_ROLES, ok: { description: "Кількість", schema: object({ updated: int }) } }),
  },
  "/notifications/{id}/read": {
    patch: operation({ tag: "Notifications", summary: "Прочитати", roles: ALL_ROLES, parameters: [idParam], ok: { description: "Сповіщення", schema: ref("Notification") }, errors: [404] }),
  },
  "/analytics/stock-forecast": {
    get: operation({
      tag: "Analytics",
      summary: "На скільки днів вистачить запасів",
      roles: ALL_ROLES,
      parameters: [param("days", "За скільки днів брати середню витрату", { type: "integer", default: 14 })],
      ok: { description: "Прогноз по кожній позиції" },
    }),
  },
  "/analytics/summary": {
    get: operation({ tag: "Analytics", summary: "Виручка, фудкост, закупівлі, втрати", roles: MANAGEMENT, parameters: [analyticsFromParam, toParam], ok: { description: "Показники" }, errors: [400] }),
  },
  "/analytics/sales-trend": {
    get: operation({ tag: "Analytics", summary: "Динаміка продажів", roles: MANAGEMENT, parameters: [analyticsFromParam, toParam, groupByParam], ok: { description: "Точки графіка" }, errors: [400] }),
  },
  "/analytics/purchases-trend": {
    get: operation({ tag: "Analytics", summary: "Динаміка закупівель", roles: MANAGEMENT, parameters: [analyticsFromParam, toParam, groupByParam], ok: { description: "Точки графіка" }, errors: [400] }),
  },
  "/analytics/top-drinks": {
    get: operation({ tag: "Analytics", summary: "Найприбутковіші напої", roles: MANAGEMENT, parameters: [analyticsFromParam, toParam, param("limit", "Скільки", { type: "integer", default: 10 })], ok: { description: "Рейтинг" }, errors: [400] }),
  },
  "/analytics/stale-products": {
    get: operation({ tag: "Analytics", summary: "Позиції без руху", roles: MANAGEMENT, parameters: [param("days", "Днів без витрати", { type: "integer", default: 30 })], ok: { description: "Список" } }),
  },
  "/analytics/losses": {
    get: operation({ tag: "Analytics", summary: "Списання і нестачі", roles: MANAGEMENT, parameters: [analyticsFromParam, toParam], ok: { description: "За причинами й позиціями" }, errors: [400] }),
  },
  "/analytics/suppliers-rating": {
    get: operation({ tag: "Analytics", summary: "Рейтинг постачальників", roles: MANAGEMENT, ok: { description: "Рейтинг" } }),
  },
  "/reports/deficit/export": {
    get: operation({ tag: "Reports", summary: "Позиції нижче норми", roles: MANAGEMENT, parameters: [formatParam], ok: { description: "Файл", file: true }, errors: [400] }),
  },
  "/reports/labels/export": {
    get: operation({
      tag: "Reports",
      summary: "Етикетки зі штрихкодом",
      description: "Аркуш A4 по 24 етикетки: назва, артикул і EAN-13. Без product_ids - усі активні позиції зі штрихкодом EAN-13, інші пропускаються. Якщо в product_ids є позиція без EAN-13 - 400.",
      roles: MANAGEMENT,
      parameters: [param("product_ids", "UUID позицій через кому"), param("copies", "Копій кожної етикетки, 1-48", int)],
      ok: { description: "PDF", file: true },
      errors: [400],
    }),
  },
  "/reports/stock/export": {
    get: operation({ tag: "Reports", summary: "Залишки складу", roles: MANAGEMENT, parameters: [formatParam], ok: { description: "Файл", file: true }, errors: [400] }),
  },
  "/reports/sales/export": {
    get: operation({ tag: "Reports", summary: "Продажі та фудкост", roles: MANAGEMENT, parameters: [fromParam, toParam, formatParam], ok: { description: "Файл", file: true }, errors: [400] }),
  },
  "/reports/personnel/export": {
    get: operation({
      tag: "Reports",
      summary: "Дії працівника",
      roles: ADMIN_ONLY,
      parameters: [{ ...param("user_id", "Працівник", uuid), required: true }, fromParam, toParam, formatParam],
      ok: { description: "Файл", file: true },
      errors: [400, 404],
    }),
  },
};

export const openApiSpec = {
  openapi: "3.0.3",
  info: { title: "Tiger Tea Inventory API", version: "2.0.0", description },
  servers: [{ url: "/", description: "Поточний сервер" }],
  tags,
  security: [{ bearerAuth: [] }],
  paths,
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas,
  },
};
