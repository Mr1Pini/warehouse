import "dotenv/config";
import bcrypt from "bcrypt";
import { Role, Unit } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { createSupplier } from "../src/modules/suppliers/suppliers.service";
import { createProduct } from "../src/modules/products/products.service";
import { createMenuItem } from "../src/modules/menu/menu.service";
import { createSale, previewSale } from "../src/modules/sales/sales.service";
import { createWriteOff } from "../src/modules/transactions/transactions.service";
import { resolveExpiry } from "../src/modules/transactions/stock-batches";
import { syncExpiryNotifications } from "../src/modules/notifications/notifications.service";
import { withCheckDigit } from "../src/lib/ean13";
import { createSession } from "../src/modules/inventory/inventory.service";
import { generateOrders, receiveOrder, sendOrder } from "../src/modules/purchase-orders/purchase-orders.service";

delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;

const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_DAYS = 120;
const EXPIRED_REASON = "Закінчився термін придатності";
const KEEP_EXPIRED_DAYS = 2;
const RESTOCK_EVERY_DAYS = 3;
const INVENTORY_EVERY_DAYS = 14;
const LAST_RESTOCK_DAY = 3;
const BCRYPT_ROUNDS = 10;
const OPEN_HOUR = 9;
const CLOSE_HOUR = 21;
const CHECK_SIZES = [1, 1, 1, 2, 2, 3, 4];

function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createRandom(20261216);

function between(min: number, max: number): number {
  return min + random() * (max - min);
}

function integerBetween(min: number, max: number): number {
  return Math.floor(between(min, max + 1));
}

function pick<T>(items: T[]): T {
  return items[Math.floor(random() * items.length)];
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function dayAt(daysAgo: number, hour: number, minute = integerBetween(0, 59)): Date {
  const date = new Date(Date.now() - daysAgo * DAY_MS);
  date.setHours(hour, minute, integerBetween(0, 59), 0);
  return date;
}

async function stamp(marker: Date, date: Date) {
  const created = { created_at: { gte: marker } };
  await prisma.transaction.updateMany({ where: created, data: { created_at: date } });
  await prisma.sale.updateMany({ where: created, data: { created_at: date } });
  await prisma.inventorySession.updateMany({ where: created, data: { created_at: date } });
  await prisma.notification.updateMany({ where: created, data: { created_at: date } });
  await prisma.purchaseOrder.updateMany({ where: created, data: { created_at: date } });
  await prisma.purchaseOrder.updateMany({ where: { sent_at: { gte: marker } }, data: { sent_at: date } });
  await prisma.purchaseOrder.updateMany({ where: { received_at: { gte: marker } }, data: { received_at: date } });

  const batches = await prisma.stockBatch.findMany({
    where: { received_at: { gte: marker } },
    include: { product: { select: { shelf_life_days: true } } },
  });
  for (const batch of batches) {
    await prisma.stockBatch.update({
      where: { id: batch.id },
      data: { received_at: date, expires_at: resolveExpiry(date, batch.product.shelf_life_days) },
    });
  }
}

async function at<T>(date: Date, action: () => Promise<T>): Promise<T> {
  const marker = new Date();
  const result = await action();
  await stamp(marker, date.getTime() > marker.getTime() ? marker : date);
  return result;
}

async function wipe() {
  await prisma.notification.deleteMany();
  await prisma.stockBatch.deleteMany();
  await prisma.inventoryCount.deleteMany();
  await prisma.inventorySession.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.recipeItem.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
}

const demoUsers = [
  { full_name: "Станіслав Дацко", email: "admin@tigertea.ua", password: "Admin123!", role: Role.ADMIN },
  { full_name: "Олена Коваль", email: "manager@tigertea.ua", password: "Manager123!", role: Role.MANAGER },
  { full_name: "Андрій Мельник", email: "barista@tigertea.ua", password: "Barista123!", role: Role.BARISTA },
  { full_name: "Ірина Бондар", email: "barista2@tigertea.ua", password: "Barista123!", role: Role.BARISTA },
  { full_name: "Максим Литвин", email: "barista3@tigertea.ua", password: "Barista123!", role: Role.BARISTA },
  { full_name: "Софія Гнатюк", email: "barista4@tigertea.ua", password: "Barista123!", role: Role.BARISTA },
];

async function seedUsers() {
  await prisma.user.deleteMany({ where: { email: { notIn: demoUsers.map((user) => user.email) } } });
  const users = [];
  for (const user of demoUsers) {
    const password_hash = await bcrypt.hash(user.password, BCRYPT_ROUNDS);
    users.push(
      await prisma.user.upsert({
        where: { email: user.email },
        update: { full_name: user.full_name, role: user.role, password_hash, is_active: true },
        create: { full_name: user.full_name, email: user.email, role: user.role, password_hash },
      }),
    );
  }
  return users;
}

const suppliers = [
  { key: "tea", name: "ТОВ «Чайна Гільдія»", contact_info: "+380 32 240 11 20, order@teaguild.ua, Львів" },
  { key: "dairy", name: "ТОВ «Молочний Двір»", contact_info: "+380 67 310 45 18, zakaz@molodvir.ua, доставка щодня до 9:00" },
  { key: "bubble", name: "ТОВ «Бабл Маркет»", contact_info: "+380 50 712 08 33, sales@bubblemarket.ua" },
  { key: "syrup", name: "ФОП Ковальчук Р. І.", contact_info: "+380 98 556 21 47, сиропи та пюре" },
  { key: "pack", name: "ТОВ «ЕкоПак Україна»", contact_info: "+380 44 390 77 02, b2b@ecopack.ua" },
  { key: "fruit", name: "ФОП Гнатюк О. В.", contact_info: "+380 63 118 40 92, свіжі ягоди й фрукти, доставка через день" },
] as const;

type SupplierKey = (typeof suppliers)[number]["key"];

const reliability: Record<SupplierKey, [number, number]> = {
  tea: [1, 1],
  dairy: [0.96, 1],
  bubble: [0.92, 1],
  syrup: [0.8, 1],
  pack: [0.94, 1],
  fruit: [0.85, 1],
};

interface ProductSeed {
  key: string;
  sku: string;
  name: string;
  category: string;
  unit: Unit;
  price: number;
  min: number;
  par: number;
  supplier: SupplierKey;
  shelfLife?: number;
}

const products: ProductSeed[] = [
  { key: "black", sku: "TEA-001", name: "Чай чорний Ассам", category: "Чай", unit: Unit.KG, price: 620, min: 0.5, par: 2, supplier: "tea", shelfLife: 365 },
  { key: "jasmine", sku: "TEA-002", name: "Чай зелений жасминовий", category: "Чай", unit: Unit.KG, price: 780, min: 0.4, par: 1.5, supplier: "tea", shelfLife: 365 },
  { key: "sencha", sku: "TEA-003", name: "Чай зелений Сенча", category: "Чай", unit: Unit.KG, price: 690, min: 0.3, par: 1, supplier: "tea", shelfLife: 365 },
  { key: "oolong", sku: "TEA-004", name: "Улун молочний", category: "Чай", unit: Unit.KG, price: 1150, min: 0.2, par: 0.8, supplier: "tea", shelfLife: 365 },
  { key: "matcha", sku: "TEA-005", name: "Матча церемоніальна", category: "Чай", unit: Unit.KG, price: 3800, min: 0.1, par: 0.4, supplier: "tea", shelfLife: 180 },
  { key: "taro", sku: "TEA-006", name: "Порошок таро", category: "Чай", unit: Unit.KG, price: 520, min: 0.5, par: 2, supplier: "bubble", shelfLife: 365 },
  { key: "earlGrey", sku: "TEA-007", name: "Чай Ерл Грей", category: "Чай", unit: Unit.KG, price: 840, min: 0.1, par: 0.4, supplier: "tea", shelfLife: 365 },
  { key: "thai", sku: "TEA-008", name: "Тайський чай", category: "Чай", unit: Unit.KG, price: 720, min: 0.2, par: 0.8, supplier: "tea", shelfLife: 365 },
  { key: "milk", sku: "DAI-001", name: "Молоко 3,2%", category: "Молочне", unit: Unit.L, price: 42, min: 20, par: 90, supplier: "dairy", shelfLife: 10 },
  { key: "cream", sku: "DAI-002", name: "Вершки 33%", category: "Молочне", unit: Unit.L, price: 165, min: 0.5, par: 2, supplier: "dairy", shelfLife: 7 },
  { key: "oat", sku: "DAI-003", name: "Вівсяне молоко бариста", category: "Молочне", unit: Unit.L, price: 95, min: 2, par: 8, supplier: "dairy", shelfLife: 30 },
  { key: "cheese", sku: "DAI-004", name: "Сирна основа для шапки", category: "Молочне", unit: Unit.KG, price: 340, min: 0.6, par: 2.5, supplier: "dairy", shelfLife: 5 },
  { key: "condensed", sku: "DAI-005", name: "Згущене молоко", category: "Молочне", unit: Unit.KG, price: 120, min: 0.5, par: 2, supplier: "dairy", shelfLife: 60 },
  { key: "coconutMilk", sku: "DAI-006", name: "Кокосове молоко", category: "Молочне", unit: Unit.L, price: 160, min: 1, par: 4, supplier: "bubble", shelfLife: 14 },
  { key: "brownSyrup", sku: "SYR-001", name: "Сироп тростинного цукру", category: "Сиропи", unit: Unit.L, price: 210, min: 2, par: 8, supplier: "syrup", shelfLife: 365 },
  { key: "sugarSyrup", sku: "SYR-002", name: "Цукровий сироп", category: "Сиропи", unit: Unit.L, price: 60, min: 1, par: 4, supplier: "syrup", shelfLife: 365 },
  { key: "mangoSyrup", sku: "SYR-003", name: "Сироп манго", category: "Сиропи", unit: Unit.L, price: 290, min: 0.8, par: 3, supplier: "syrup", shelfLife: 365 },
  { key: "strawberrySyrup", sku: "SYR-004", name: "Сироп полуниця", category: "Сиропи", unit: Unit.L, price: 290, min: 0.8, par: 3, supplier: "syrup", shelfLife: 365 },
  { key: "passionSyrup", sku: "SYR-005", name: "Сироп маракуя", category: "Сиропи", unit: Unit.L, price: 310, min: 0.8, par: 3, supplier: "syrup", shelfLife: 365 },
  { key: "vanillaSyrup", sku: "SYR-006", name: "Сироп ваніль", category: "Сиропи", unit: Unit.L, price: 280, min: 0.4, par: 1.5, supplier: "syrup", shelfLife: 365 },
  { key: "lavenderSyrup", sku: "SYR-007", name: "Сироп лаванда", category: "Сиропи", unit: Unit.L, price: 330, min: 0.3, par: 1, supplier: "syrup", shelfLife: 365 },
  { key: "caramelSyrup", sku: "SYR-008", name: "Сироп карамель", category: "Сиропи", unit: Unit.L, price: 280, min: 0.3, par: 1.5, supplier: "syrup", shelfLife: 365 },
  { key: "lycheeSyrup", sku: "SYR-009", name: "Сироп лічі", category: "Сиропи", unit: Unit.L, price: 320, min: 0.5, par: 2, supplier: "syrup", shelfLife: 365 },
  { key: "peachPuree", sku: "SYR-010", name: "Пюре персик", category: "Сиропи", unit: Unit.L, price: 360, min: 0.5, par: 2, supplier: "syrup", shelfLife: 21 },
  { key: "tapioca", sku: "TOP-001", name: "Тапіока чорна", category: "Топінги", unit: Unit.KG, price: 190, min: 5, par: 20, supplier: "bubble", shelfLife: 90 },
  { key: "mangoBoba", sku: "TOP-002", name: "Popping boba манго", category: "Топінги", unit: Unit.KG, price: 260, min: 1, par: 4, supplier: "bubble", shelfLife: 120 },
  { key: "strawberryBoba", sku: "TOP-003", name: "Popping boba полуниця", category: "Топінги", unit: Unit.KG, price: 260, min: 1, par: 3, supplier: "bubble", shelfLife: 120 },
  { key: "coconutJelly", sku: "TOP-004", name: "Кокосове желе", category: "Топінги", unit: Unit.KG, price: 230, min: 1, par: 4, supplier: "bubble", shelfLife: 60 },
  { key: "pudding", sku: "TOP-005", name: "Пудинг яєчний", category: "Топінги", unit: Unit.KG, price: 310, min: 0.5, par: 1.5, supplier: "bubble", shelfLife: 4 },
  { key: "aloe", sku: "TOP-006", name: "Желе алое вера", category: "Топінги", unit: Unit.KG, price: 280, min: 0.6, par: 2.5, supplier: "bubble", shelfLife: 60 },
  { key: "strawberry", sku: "TOP-007", name: "Полуниця свіжа", category: "Топінги", unit: Unit.KG, price: 180, min: 0.3, par: 1, supplier: "fruit", shelfLife: 3 },
  { key: "cup500", sku: "PCK-001", name: "Стаканчик 500 мл", category: "Упаковка", unit: Unit.PCS, price: 3.4, min: 150, par: 600, supplier: "pack" },
  { key: "cup700", sku: "PCK-002", name: "Стаканчик 700 мл", category: "Упаковка", unit: Unit.PCS, price: 4.1, min: 60, par: 250, supplier: "pack" },
  { key: "lid", sku: "PCK-003", name: "Кришка купольна 90 мм", category: "Упаковка", unit: Unit.PCS, price: 1.6, min: 200, par: 900, supplier: "pack" },
  { key: "straw", sku: "PCK-004", name: "Трубочка широка 12 мм", category: "Упаковка", unit: Unit.PCS, price: 0.85, min: 200, par: 900, supplier: "pack" },
  { key: "bag", sku: "PCK-005", name: "Пакет-тримач на 2 стакани", category: "Упаковка", unit: Unit.PCS, price: 2.9, min: 20, par: 100, supplier: "pack" },
  { key: "cup360", sku: "PCK-006", name: "Стаканчик 360 мл для гарячого", category: "Упаковка", unit: Unit.PCS, price: 3, min: 20, par: 80, supplier: "pack" },
  { key: "flatLid", sku: "PCK-007", name: "Кришка пласка 80 мм", category: "Упаковка", unit: Unit.PCS, price: 1.2, min: 20, par: 80, supplier: "pack" },
];

const STALE_SKUS = new Set(["SYR-007", "PCK-005"]);

interface MenuSeed {
  name: string;
  category: string;
  price: number;
  weight: number;
  recipe: Record<string, number>;
  is_active?: boolean;
}

const packaging500 = { cup500: 1, lid: 1, straw: 1 };
const packaging700 = { cup700: 1, lid: 1, straw: 1 };
const packagingHot = { cup360: 1, flatLid: 1 };

const menu: MenuSeed[] = [
  { name: "Тигрове молоко з тапіокою", category: "Молочні чаї", price: 155, weight: 25, recipe: { black: 0.008, milk: 0.25, brownSyrup: 0.04, tapioca: 0.06, ...packaging500 } },
  { name: "Класичний молочний чай", category: "Молочні чаї", price: 120, weight: 15, recipe: { black: 0.008, milk: 0.2, sugarSyrup: 0.03, tapioca: 0.05, ...packaging500 } },
  { name: "Полуничний молочний чай", category: "Молочні чаї", price: 150, weight: 10, recipe: { jasmine: 0.006, milk: 0.2, strawberrySyrup: 0.03, strawberryBoba: 0.04, ...packaging500 } },
  { name: "Таро з тапіокою", category: "Молочні чаї", price: 165, weight: 8, recipe: { taro: 0.03, milk: 0.25, tapioca: 0.06, ...packaging500 } },
  { name: "Вівсяний тигр", category: "Молочні чаї", price: 170, weight: 5, recipe: { black: 0.008, oat: 0.2, brownSyrup: 0.03, tapioca: 0.06, ...packaging500 } },
  { name: "Манго жасмин", category: "Фруктові чаї", price: 150, weight: 12, recipe: { jasmine: 0.008, mangoSyrup: 0.035, mangoBoba: 0.05, ...packaging700 } },
  { name: "Маракуя з кокосовим желе", category: "Фруктові чаї", price: 150, weight: 10, recipe: { sencha: 0.008, passionSyrup: 0.04, coconutJelly: 0.05, ...packaging700 } },
  { name: "Матча латте", category: "Латте", price: 145, weight: 8, recipe: { matcha: 0.004, milk: 0.25, vanillaSyrup: 0.02, ...packaging500 } },
  { name: "Улун із сирною шапкою", category: "Сирні шапки", price: 150, weight: 7, recipe: { oolong: 0.008, cheese: 0.05, cream: 0.03, sugarSyrup: 0.01, ...packaging500 } },
  { name: "Тайський молочний чай", category: "Молочні чаї", price: 140, weight: 8, recipe: { thai: 0.01, milk: 0.15, condensed: 0.04, tapioca: 0.05, ...packaging500 } },
  { name: "Кокосовий тигр", category: "Молочні чаї", price: 165, weight: 4, recipe: { black: 0.008, coconutMilk: 0.15, brownSyrup: 0.03, tapioca: 0.06, ...packaging500 } },
  { name: "Карамельний пудинг", category: "Молочні чаї", price: 175, weight: 6, recipe: { black: 0.008, milk: 0.25, caramelSyrup: 0.03, pudding: 0.08, ...packaging500 } },
  { name: "Лічі з алое вера", category: "Фруктові чаї", price: 150, weight: 7, recipe: { jasmine: 0.008, lycheeSyrup: 0.04, aloe: 0.06, ...packaging700 } },
  { name: "Персиковий улун", category: "Фруктові чаї", price: 150, weight: 6, recipe: { oolong: 0.008, peachPuree: 0.05, coconutJelly: 0.04, ...packaging700 } },
  { name: "Полуничний матча латте", category: "Латте", price: 175, weight: 5, recipe: { matcha: 0.004, milk: 0.22, strawberry: 0.05, strawberrySyrup: 0.02, ...packaging500 } },
  { name: "Ерл Грей латте", category: "Гарячі", price: 120, weight: 6, recipe: { earlGrey: 0.006, milk: 0.25, cream: 0.02, vanillaSyrup: 0.02, ...packagingHot } },
  { name: "Гарбузовий латте", category: "Сезонні", price: 150, weight: 0, is_active: false, recipe: { black: 0.006, milk: 0.25, vanillaSyrup: 0.03, ...packaging500 } },
];

const writeOffReasons = [
  { reason: "Розлито або пошкоджено", keys: ["milk", "brownSyrup", "tapioca", "mangoBoba"], share: [0.02, 0.06] },
  { reason: "Невдалий напій", keys: ["tapioca", "milk", "black"], share: [0.02, 0.05] },
  { reason: "Пошкоджена упаковка", keys: ["cup500", "cup700", "lid"], share: [0.01, 0.03] },
];

function quantityFor(unit: Unit, value: number): number {
  return unit === Unit.PCS ? Math.max(1, Math.round(value)) : Math.max(0.001, round(value, 3));
}

async function main() {
  console.log("Очищення попередніх даних...");
  await wipe();

  const [, manager, ...baristas] = await seedUsers();

  const supplierIds = new Map<SupplierKey, string>();
  for (const supplier of suppliers) {
    const created = await createSupplier({ name: supplier.name, contact_info: supplier.contact_info });
    supplierIds.set(supplier.key, created.id);
  }
  const supplierKeyById = new Map([...supplierIds.entries()].map(([key, id]) => [id, key]));

  const productIds = new Map<string, string>();
  const productUnits = new Map<string, Unit>();
  const basePrices = new Map<string, number>();
  for (const [index, product] of products.entries()) {
    const created = await createProduct({
      sku: product.sku,
      barcode: product.category === "Упаковка" || product.category === "Сиропи" || product.category === "Топінги"
        ? withCheckDigit(`482000${String(100000 + index * 37).slice(-6)}`)
        : null,
      name: product.name,
      category: product.category,
      unit: product.unit,
      purchase_price: product.price,
      min_threshold: product.min,
      par_level: product.par,
      shelf_life_days: product.shelfLife ?? null,
      supplier_id: supplierIds.get(product.supplier)!,
    });
    productIds.set(product.key, created.id);
    productUnits.set(created.id, product.unit);
    basePrices.set(created.id, product.price);
  }

  const menuIds: { id: string; weight: number }[] = [];
  for (const item of menu) {
    const created = await createMenuItem({
      name: item.name,
      category: item.category,
      price: item.price,
      is_active: item.is_active ?? true,
      recipe: Object.entries(item.recipe).map(([key, quantity]) => ({ product_id: productIds.get(key)!, quantity })),
    });
    if (item.weight > 0) {
      menuIds.push({ id: created.id, weight: item.weight });
    }
  }

  const setupDate = dayAt(HISTORY_DAYS + 1, 9);
  await prisma.supplier.updateMany({ data: { created_at: setupDate } });
  await prisma.product.updateMany({ data: { created_at: setupDate } });
  await prisma.menuItem.updateMany({ data: { created_at: setupDate } });

  async function restock(daysAgo: number, receive: boolean) {
    const orders = await at(dayAt(daysAgo, 8, 30), () => generateOrders(manager.id, {})).catch(() => []);
    for (const order of orders) {
      await at(dayAt(daysAgo, 8, 45), () => sendOrder(order.id));
      if (!receive) {
        continue;
      }
      const [minShare, maxShare] = reliability[supplierKeyById.get(order.supplier.id)!];
      const items = order.items.map((item) => {
        const share = random() < 0.3 ? between(minShare, maxShare) : 1;
        const ordered = item.quantity.toNumber();
        const unit = productUnits.get(item.product_id)!;
        const received = unit === Unit.PCS ? Math.floor(ordered * share) : round(ordered * share, 3);
        const price = round(basePrices.get(item.product_id)! * between(0.97, 1.05), 2);
        return { product_id: item.product_id, quantity: received, price };
      });
      await at(dayAt(daysAgo, 10), () => receiveOrder(pick(baristas).id, order.id, { items }));
    }
    return orders;
  }

  function drawDrinks(portions: number) {
    const totalWeight = menuIds.reduce((sum, item) => sum + item.weight, 0);
    const counts = new Map<string, number>();
    for (let index = 0; index < portions; index += 1) {
      let roll = random() * totalWeight;
      const item = menuIds.find((candidate) => (roll -= candidate.weight) < 0) ?? menuIds[0];
      counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
    }
    return [...counts.entries()].map(([menu_item_id, quantity]) => ({ menu_item_id, quantity }));
  }

  function splitIntoChecks(portions: number): number[] {
    const checks: number[] = [];
    for (let remaining = portions; remaining > 0; ) {
      const size = Math.min(remaining, pick(CHECK_SIZES));
      checks.push(size);
      remaining -= size;
    }
    return checks;
  }

  async function sellDay(daysAgo: number, portions: number) {
    const checks = splitIntoChecks(portions);
    const minutes = checks.map(() => integerBetween(0, (CLOSE_HOUR - OPEN_HOUR) * 60)).sort((a, b) => a - b);
    for (const [index, size] of checks.entries()) {
      const time = dayAt(daysAgo, OPEN_HOUR, minutes[index]);
      if (time.getTime() > Date.now()) {
        return;
      }
      await sell(time, size);
    }
  }

  async function sell(time: Date, portions: number) {
    let items = drawDrinks(portions);
    for (let attempt = 0; attempt < 5 && items.length > 0; attempt += 1) {
      const preview = await previewSale(items);
      if (preview.can_submit) {
        await at(time, () => createSale(pick(baristas).id, { items }));
        return;
      }
      const missing = new Set(preview.ingredients.filter((ingredient) => !ingredient.enough).map((ingredient) => ingredient.product_id));
      const blocked = await prisma.recipeItem.findMany({
        where: { product_id: { in: [...missing] } },
        select: { menu_item_id: true },
      });
      const blockedIds = new Set(blocked.map((row) => row.menu_item_id));
      items = items.filter((item) => !blockedIds.has(item.menu_item_id));
    }
  }

  async function writeOff(daysAgo: number) {
    const preset = pick(writeOffReasons);
    const key = pick(preset.keys);
    const productId = productIds.get(key)!;
    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    const unit = product.unit;
    const quantity = quantityFor(unit, product.par_level.toNumber() * between(preset.share[0], preset.share[1]));
    if (product.quantity.lessThan(quantity)) {
      return;
    }
    await at(dayAt(daysAgo, integerBetween(12, 20)), () =>
      createWriteOff(pick([...baristas, manager]).id, { reason: preset.reason, items: [{ product_id: productId, quantity }] }),
    );
  }

  async function writeOffExpired(daysAgo: number) {
    const closing = dayAt(daysAgo, 21, 30);
    const expired = await prisma.stockBatch.findMany({
      where: { remaining_qty: { gt: 0 }, expires_at: { lt: closing } },
      select: { product_id: true, remaining_qty: true },
    });
    if (expired.length === 0) {
      return;
    }
    const totals = new Map<string, number>();
    for (const batch of expired) {
      totals.set(batch.product_id, round((totals.get(batch.product_id) ?? 0) + batch.remaining_qty.toNumber(), 3));
    }
    const items = [...totals.entries()].map(([product_id, quantity]) => ({ product_id, quantity }));
    await at(closing, () => createWriteOff(pick(baristas).id, { reason: EXPIRED_REASON, items })).catch((error: Error) =>
      console.warn(`  пропущено списання простроченого: ${error.message}`),
    );
  }

  async function ensureExpiredBatch() {
    const now = new Date();
    const expiredCount = await prisma.stockBatch.count({ where: { remaining_qty: { gt: 0 }, expires_at: { lt: now } } });
    if (expiredCount > 0) {
      return;
    }
    const soonest = await prisma.stockBatch.findFirst({
      where: { remaining_qty: { gt: 0 }, expires_at: { not: null } },
      orderBy: { expires_at: "asc" },
    });
    if (!soonest) {
      return;
    }
    await prisma.stockBatch.update({
      where: { id: soonest.id },
      data: { expires_at: resolveExpiry(new Date(now.getTime() - DAY_MS), 0) },
    });
  }

  async function countStock(daysAgo: number) {
    const current = await prisma.product.findMany({ where: { is_active: true } });
    const shortages = new Set(
      Array.from({ length: 4 }, () => pick(current.filter((product) => !STALE_SKUS.has(product.sku)))).map((product) => product.id),
    );
    const counts = current.map((product) => {
      const expected = product.quantity.toNumber();
      if (!shortages.has(product.id) || expected <= 0) {
        return { product_id: product.id, actual_qty: expected };
      }
      const loss = product.unit === Unit.PCS ? integerBetween(2, 8) : round(expected * between(0.02, 0.06), 3);
      return { product_id: product.id, actual_qty: Math.max(0, round(expected - loss, 3)) };
    });
    await at(dayAt(daysAgo, 22, 15), () =>
      createSession(manager.id, { note: "Планова інвентаризація після закриття", counts }),
    );
  }

  console.log("Початкове замовлення і прихід...");
  await restock(HISTORY_DAYS, true);

  for (let daysAgo = HISTORY_DAYS - 1; daysAgo >= 0; daysAgo -= 1) {
    const date = new Date(Date.now() - daysAgo * DAY_MS);
    const weekend = date.getDay() === 0 || date.getDay() === 6;

    if (daysAgo >= LAST_RESTOCK_DAY && daysAgo % RESTOCK_EVERY_DAYS === 0) {
      await restock(daysAgo, true);
    }

    const portions = weekend ? integerBetween(130, 165) : integerBetween(85, 115);
    await sellDay(daysAgo, portions);

    if (daysAgo >= KEEP_EXPIRED_DAYS) {
      await writeOffExpired(daysAgo);
    }

    if (random() < 0.3) {
      await writeOff(daysAgo);
    }

    if (daysAgo > 0 && daysAgo % INVENTORY_EVERY_DAYS === LAST_RESTOCK_DAY) {
      await countStock(daysAgo);
    }

    if (daysAgo % 10 === 0) {
      console.log(`  ...залишилось днів: ${daysAgo}`);
    }
  }

  console.log("Відкриті замовлення на сьогодні...");
  const openOrders = await at(dayAt(0, 9), () => generateOrders(manager.id, {})).catch(() => []);
  const toSend = openOrders.find((order) => supplierKeyById.get(order.supplier.id) === "dairy") ?? openOrders[0];
  if (toSend) {
    await at(dayAt(0, 9, 10), () => sendOrder(toSend.id));
  }

  await ensureExpiredBatch();
  await prisma.notification.updateMany({
    where: { created_at: { lt: new Date(Date.now() - 3 * DAY_MS) } },
    data: { is_read: true },
  });
  await syncExpiryNotifications();

  const [productCount, salesCount, transactionCount, deficitCount] = await Promise.all([
    prisma.product.count(),
    prisma.sale.count(),
    prisma.transaction.count(),
    prisma.notification.count({ where: { is_read: false } }),
  ]);

  console.log("\nГотово.");
  console.log(`Позицій: ${productCount}, продажів: ${salesCount}, документів: ${transactionCount}, активних сповіщень: ${deficitCount}`);
  console.log("\nДемо-акаунти:");
  for (const user of demoUsers) {
    console.log(`  ${user.role.padEnd(8)} ${user.email} / ${user.password}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
