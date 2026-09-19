import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { register } from "../src/modules/auth/auth.service";
import { createIncoming, createOutgoing, createWriteOff } from "../src/modules/transactions/transactions.service";

// ─── Демо-дані для наочності: реалістичний каталог + історія операцій за
// останні ~90 днів. Кожна транзакція проходить через РЕАЛЬНИЙ сервіс
// (атомарне оновлення залишку, перерахунок рейтингу постачальника,
// сповіщення про дефіцит) — а потім її created_at переставляється заднім
// числом, щоб графіки динаміки мали за чим малювати тренд по днях/тижнях.
// Два товари (крісло Herman Miller, комутатор Cisco) свідомо жодного разу
// не продаються — щоб панель "Неліквід" на сторінці Аналітики мала вміст.

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(n: number, hour = 9 + Math.floor(Math.random() * 9)): Date {
  const d = new Date(Date.now() - n * DAY_MS);
  d.setHours(hour, Math.floor(Math.random() * 60), Math.floor(Math.random() * 60), 0);
  return d;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

async function wipe() {
  await prisma.notification.deleteMany();
  await prisma.inventoryCheck.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  console.log("Очищено попередні тестові товари/постачальники/операції (користувачів не чіпав).");
}

interface SupplierSeed {
  name: string;
  contact_info: string;
}

const supplierSeeds: SupplierSeed[] = [
  { name: "ТОВ ТехноПостач", contact_info: "+380 44 123 45 67, sales@technopostach.ua" },
  { name: "Apple Distribution Ukraine", contact_info: "+380 44 200 10 20, partners@apple-ua.com" },
  { name: "Samsung Electronics Ukraine", contact_info: "+380 44 300 55 10, b2b@samsung-ua.com" },
  { name: "ТОВ Периферія Плюс", contact_info: "+380 67 456 78 90, order@periferia-plus.ua" },
  { name: "ПП Офіс-Меблі", contact_info: "+380 50 111 22 33, office@ofismebli.ua" },
  { name: "ТОВ Канцтовари Плюс", contact_info: "+380 63 777 88 99, sklad@kanc-plus.ua" },
  { name: "ТОВ Мережеве Обладнання", contact_info: "+380 44 555 66 77, info@network-ua.com" },
  { name: "ФОП Іванов Д.С.", contact_info: "+380 97 222 33 44, ivanov.dc@gmail.com" },
];

interface ProductSeed {
  sku: string;
  name: string;
  category: string;
  purchase_price: number;
  selling_price: number;
  min_threshold: number;
  supplierIdx: number;
  initialOrdered: number;
  initialDelivered: number;
  stale?: boolean; // жодного продажу за весь період
}

const productSeeds: ProductSeed[] = [
  { sku: "SKU-LT-001", name: "Ноутбук Lenovo ThinkPad E14", category: "Ноутбуки", purchase_price: 24000, selling_price: 31200, min_threshold: 5, supplierIdx: 0, initialOrdered: 20, initialDelivered: 20 },
  { sku: "SKU-LT-002", name: "Ноутбук Dell Inspiron 15", category: "Ноутбуки", purchase_price: 19500, selling_price: 25350, min_threshold: 5, supplierIdx: 0, initialOrdered: 15, initialDelivered: 15 },
  { sku: "SKU-LT-003", name: "Ноутбук Apple MacBook Air M2", category: "Ноутбуки", purchase_price: 42000, selling_price: 54600, min_threshold: 3, supplierIdx: 1, initialOrdered: 10, initialDelivered: 10 },
  { sku: "SKU-MN-001", name: "Монітор LG 27\" UltraGear", category: "Монітори", purchase_price: 8500, selling_price: 11050, min_threshold: 8, supplierIdx: 0, initialOrdered: 25, initialDelivered: 25 },
  { sku: "SKU-MN-002", name: "Монітор Samsung 24\" Full HD", category: "Монітори", purchase_price: 4200, selling_price: 5460, min_threshold: 10, supplierIdx: 2, initialOrdered: 30, initialDelivered: 30 },
  { sku: "SKU-PR-001", name: "Клавіатура Keychron K8", category: "Периферія", purchase_price: 2100, selling_price: 2730, min_threshold: 15, supplierIdx: 3, initialOrdered: 40, initialDelivered: 40 },
  { sku: "SKU-PR-002", name: "Миша Logitech MX Master 3", category: "Периферія", purchase_price: 1800, selling_price: 2340, min_threshold: 20, supplierIdx: 3, initialOrdered: 50, initialDelivered: 50 },
  { sku: "SKU-PR-003", name: "Веб-камера Logitech C920", category: "Периферія", purchase_price: 1500, selling_price: 1950, min_threshold: 12, supplierIdx: 3, initialOrdered: 35, initialDelivered: 35 },
  { sku: "SKU-PR-004", name: "Навушники Sony WH-1000XM4", category: "Периферія", purchase_price: 9500, selling_price: 12350, min_threshold: 6, supplierIdx: 3, initialOrdered: 20, initialDelivered: 20 },
  { sku: "SKU-SP-001", name: "iPhone 15 Pro 128GB", category: "Смартфони", purchase_price: 42000, selling_price: 54600, min_threshold: 4, supplierIdx: 1, initialOrdered: 12, initialDelivered: 12 },
  { sku: "SKU-SP-002", name: "Samsung Galaxy S24", category: "Смартфони", purchase_price: 32000, selling_price: 41600, min_threshold: 5, supplierIdx: 2, initialOrdered: 15, initialDelivered: 15 },
  { sku: "SKU-FR-001", name: "Крісло офісне Herman Miller Aeron", category: "Меблі", purchase_price: 45000, selling_price: 58500, min_threshold: 2, supplierIdx: 4, initialOrdered: 5, initialDelivered: 5, stale: true },
  { sku: "SKU-FR-002", name: "Стіл письмовий IKEA Bekant", category: "Меблі", purchase_price: 5200, selling_price: 6760, min_threshold: 8, supplierIdx: 4, initialOrdered: 20, initialDelivered: 20 },
  { sku: "SKU-FR-003", name: "Тумба офісна на коліщатках", category: "Меблі", purchase_price: 3100, selling_price: 4030, min_threshold: 6, supplierIdx: 4, initialOrdered: 15, initialDelivered: 15 },
  { sku: "SKU-NW-001", name: "Роутер TP-Link Archer AX55", category: "Мережеве обладнання", purchase_price: 2400, selling_price: 3120, min_threshold: 10, supplierIdx: 6, initialOrdered: 30, initialDelivered: 30 },
  { sku: "SKU-NW-002", name: "Комутатор Cisco SG350-10", category: "Мережеве обладнання", purchase_price: 8700, selling_price: 11310, min_threshold: 5, supplierIdx: 6, initialOrdered: 8, initialDelivered: 8, stale: true },
  { sku: "SKU-OF-001", name: "Папір офісний А4 (500 арк.)", category: "Канцтовари", purchase_price: 145, selling_price: 189, min_threshold: 50, supplierIdx: 5, initialOrdered: 150, initialDelivered: 150 },
  { sku: "SKU-OF-002", name: "Степлер Kangaro HD-45", category: "Канцтовари", purchase_price: 220, selling_price: 286, min_threshold: 25, supplierIdx: 5, initialOrdered: 60, initialDelivered: 60 },
  { sku: "SKU-OF-003", name: "Маркери для дошки (набір 4 шт)", category: "Канцтовари", purchase_price: 180, selling_price: 234, min_threshold: 30, supplierIdx: 5, initialOrdered: 80, initialDelivered: 80 },
  { sku: "SKU-PR-005", name: "Зарядний пристрій USB-C 65W", category: "Периферія", purchase_price: 650, selling_price: 845, min_threshold: 20, supplierIdx: 7, initialOrdered: 100, initialDelivered: 70 }, // навмисна недопоставка -> рейтинг < 100%
];

const clientNames = [
  "ТОВ Бізнес Рішення", "ФОП Коваленко Т.М.", "ПП Альфа Трейд", "Головко Олена",
  "ТОВ Стар Логістик", "Мельник Андрій", "ТОВ Прайм Офіс", "ФОП Шевченко В.П.",
  "ТОВ Дельта Сервіс", "Бондаренко Ірина", "ПП Вектор", "ФОП Гриценко О.О.",
];

const writeOffReasons = [
  "Пошкодження при транспортуванні",
  "Заводський брак",
  "Пошкоджена упаковка",
  "Виявлено дефект при прийманні",
];

async function main() {
  await wipe();

  // Тестові акаунти створюються, якщо їх ще немає (на свіжій базі — Supabase
  // при першому запуску) — і просто переговорюються, якщо вже є (локальна БД).
  const userSeeds = [
    { full_name: "Admin Test", email: "admin@test.com", role: "ADMIN" as const },
    { full_name: "Manager Test", email: "manager@test.com", role: "MANAGER" as const },
    { full_name: "Store Test", email: "store@test.com", role: "STOREKEEPER" as const },
  ];

  const userIds: string[] = [];
  for (const seed of userSeeds) {
    const existing = await prisma.user.findUnique({ where: { email: seed.email } });
    if (existing) {
      userIds.push(existing.id);
    } else {
      const created = await register({ ...seed, password: "test1234" });
      userIds.push(created.user.id);
      console.log(`Створено користувача ${seed.email} (пароль: test1234, роль ${seed.role})`);
    }
  }

  // ── Постачальники: created_at заднім числом ~4-8 місяців тому (давні партнери)
  const suppliers = [];
  for (const seed of supplierSeeds) {
    const supplier = await prisma.supplier.create({ data: seed });
    await prisma.supplier.update({
      where: { id: supplier.id },
      data: { created_at: daysAgo(randInt(120, 240)) },
    });
    suppliers.push(supplier);
  }
  console.log(`Створено постачальників: ${suppliers.length}`);

  // ── Товари (quantity керується виключно транзакціями, розділ 4.1 plan.md)
  const products = [];
  for (const seed of productSeeds) {
    const product = await prisma.product.create({
      data: {
        sku: seed.sku,
        name: seed.name,
        category: seed.category,
        purchase_price: seed.purchase_price,
        selling_price: seed.selling_price,
        min_threshold: seed.min_threshold,
        supplier_id: suppliers[seed.supplierIdx].id,
      },
    });
    products.push({ ...seed, id: product.id, supplierId: suppliers[seed.supplierIdx].id });
  }
  console.log(`Створено товарів: ${products.length}`);

  // Локальний трекер залишків — щоб ніколи не продати більше, ніж "є на складі"
  // на симульований момент часу (реальний сервіс і так це перевірить, але так
  // менше відхилених викликів).
  const stock = new Map<string, number>();

  async function backdatedIncoming(
    userId: string,
    supplierId: string,
    items: { product_id: string; ordered_quantity: number; quantity: number; price?: number }[],
    date: Date,
  ) {
    const result = await createIncoming(userId, { supplier_id: supplierId, items });
    await prisma.transaction.update({ where: { id: result.id }, data: { created_at: date } });
    for (const item of items) {
      stock.set(item.product_id, (stock.get(item.product_id) ?? 0) + item.quantity);
    }
  }

  async function backdatedOutgoing(
    userId: string,
    clientName: string,
    items: { product_id: string; quantity: number }[],
    date: Date,
  ) {
    const before = await prisma.notification.findMany({ select: { id: true } });
    const beforeIds = new Set(before.map((n) => n.id));

    const result = await createOutgoing(userId, { client_name: clientName, items });
    await prisma.transaction.update({ where: { id: result.id }, data: { created_at: date } });
    for (const item of items) {
      stock.set(item.product_id, (stock.get(item.product_id) ?? 0) - item.quantity);
    }

    const after = await prisma.notification.findMany();
    for (const n of after) {
      if (!beforeIds.has(n.id)) {
        await prisma.notification.update({ where: { id: n.id }, data: { created_at: date } });
      }
    }
  }

  async function backdatedWriteOff(
    userId: string,
    reason: string,
    items: { product_id: string; quantity: number }[],
    date: Date,
  ) {
    const before = await prisma.notification.findMany({ select: { id: true } });
    const beforeIds = new Set(before.map((n) => n.id));

    const result = await createWriteOff(userId, { reason, items });
    await prisma.transaction.update({ where: { id: result.id }, data: { created_at: date } });
    for (const item of items) {
      stock.set(item.product_id, (stock.get(item.product_id) ?? 0) - item.quantity);
    }

    const after = await prisma.notification.findMany();
    for (const n of after) {
      if (!beforeIds.has(n.id)) {
        await prisma.notification.update({ where: { id: n.id }, data: { created_at: date } });
      }
    }
  }

  // ── День -90: початкове стокування всіх товарів від основного постачальника
  const initDate = daysAgo(90);
  for (const product of products) {
    await backdatedIncoming(
      pick(userIds),
      product.supplierId,
      [
        {
          product_id: product.id,
          ordered_quantity: product.initialOrdered,
          quantity: product.initialDelivered,
          price: product.purchase_price,
        },
      ],
      initDate,
    );
  }
  console.log("Початкове стокування проведено (день -90).");

  // ── Продавані товари: усі, крім навмисно "неліквідних"
  const movers = products.filter((p) => !p.stale);
  // consumable-товари (канцтовари) продаються частіше й більшими партіями
  const consumableSkus = new Set(["SKU-OF-001", "SKU-OF-002", "SKU-OF-003", "SKU-PR-005"]);

  const outgoingEvents = 85;
  const writeOffEvents = 10;
  // Розбито на два періоди: середина історії (щоб не всі поповнення були "свіжі")
  // і останні ~4 тижні — інакше дефолтний 30-денний графік "Динаміка витрат"
  // (без явного from/to) не має жодного INCOMING, крім щойно створеного вручну.
  const replenishEventsMid = 6;
  const replenishEventsRecent = 8;

  type Event = { day: number; kind: "out" | "write" | "in" };
  const events: Event[] = [];
  for (let i = 0; i < outgoingEvents; i++) events.push({ day: randInt(1, 88), kind: "out" });
  for (let i = 0; i < writeOffEvents; i++) events.push({ day: randInt(1, 85), kind: "write" });
  for (let i = 0; i < replenishEventsMid; i++) events.push({ day: randInt(31, 70), kind: "in" });
  for (let i = 0; i < replenishEventsRecent; i++) events.push({ day: randInt(1, 27), kind: "in" });
  events.sort((a, b) => b.day - a.day); // від найдавнішого (великий day) до найновішого

  for (const event of events) {
    const date = daysAgo(event.day);

    if (event.kind === "out") {
      const product = pick(movers);
      const current = stock.get(product.id) ?? 0;
      if (current <= 1) continue;
      const isConsumable = consumableSkus.has(product.sku);
      const qty = Math.min(current - 1, isConsumable ? randInt(3, 15) : randInt(1, 3));
      if (qty < 1) continue;
      try {
        await backdatedOutgoing(pick(userIds), pick(clientNames), [{ product_id: product.id, quantity: qty }], date);
      } catch {
        // гонка з іншою симульованою подією того ж товару — пропускаємо, це нормально для демо-даних
      }
    } else if (event.kind === "write") {
      const product = pick(movers);
      const current = stock.get(product.id) ?? 0;
      if (current <= 2) continue;
      const qty = randInt(1, 2);
      try {
        await backdatedWriteOff(pick(userIds), pick(writeOffReasons), [{ product_id: product.id, quantity: qty }], date);
      } catch {
        // аналогічно
      }
    } else {
      const product = pick(movers.filter((p) => consumableSkus.has(p.sku) || Math.random() < 0.4));
      const qty = randInt(10, Math.max(11, Math.floor(product.initialOrdered * 0.5)));
      await backdatedIncoming(
        pick(userIds),
        product.supplierId,
        [{ product_id: product.id, ordered_quantity: qty, quantity: qty, price: product.purchase_price }],
        date,
      );
    }
  }
  console.log(`Згенеровано подій руху товару: ${events.length}`);

  // ── Кілька свіжих продажів "сьогодні", щоб деякі товари опустились нижче
  // порога прямо зараз — і на дашборді, і в сповіщеннях було що показати.
  const deficitTargets = ["SKU-PR-004", "SKU-SP-001", "SKU-NW-001"];
  for (const sku of deficitTargets) {
    const product = products.find((p) => p.sku === sku)!;
    const current = stock.get(product.id) ?? 0;
    const target = Math.max(0, product.min_threshold - randInt(1, 3));
    const qty = current - target;
    if (qty > 0) {
      await backdatedOutgoing(pick(userIds), pick(clientNames), [{ product_id: product.id, quantity: qty }], daysAgo(0));
    }
  }
  console.log("Свіжі продажі для демонстрації дефіциту проведено.");

  const [supplierCount, productCount, transactionCount, notificationCount] = await Promise.all([
    prisma.supplier.count(),
    prisma.product.count(),
    prisma.transaction.count(),
    prisma.notification.count(),
  ]);
  console.log(
    `\nГотово: постачальників=${supplierCount}, товарів=${productCount}, операцій=${transactionCount}, сповіщень=${notificationCount}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
