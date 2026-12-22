import { Prisma, PurchaseOrderStatus, TransactionType, Unit } from "@prisma/client";
import { parseChoice } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { pageWindow, paginate, parsePage } from "../../lib/pagination";
import {
  QUANTITY_DECIMALS,
  ZERO,
  assertUnitAllowsQuantity,
  lineTotal,
  sumAmounts,
  toDecimal,
  withLineTotals,
} from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { StockStatus, stockStatus } from "../products";
import { ensureSupplierExists } from "../suppliers";
import { presentTransaction, recordStockTransaction, runStockOperation } from "../transactions";
import { CreateOrderInput, GenerateOrdersInput, ReceiveOrderInput, UpdateOrderInput } from "./purchase-orders.schema";

const OPEN_STATUSES: PurchaseOrderStatus[] = [PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.SENT];
const ORDER_NUMBER_DIGITS = 5;
const AUTO_ORDER_NOTE = "Сформовано автоматично за нормою запасу";
const NOT_FOUND_MESSAGE = "Замовлення не знайдено";
const MAX_ORDER_ID = 2_147_483_647;

const orderInclude = {
  supplier: { select: { id: true, name: true, contact_info: true } },
  user: { select: { id: true, full_name: true } },
  receipt: { select: { id: true, created_at: true } },
  items: {
    include: {
      product: { select: { id: true, sku: true, name: true, unit: true, quantity: true, par_level: true } },
    },
    orderBy: { product: { name: "asc" } },
  },
} satisfies Prisma.PurchaseOrderInclude;

type OrderRecord = Prisma.PurchaseOrderGetPayload<{ include: typeof orderInclude }>;

export function orderNumber(id: number): string {
  return `ЗП-${String(id).padStart(ORDER_NUMBER_DIGITS, "0")}`;
}

function presentOrder(order: OrderRecord) {
  return { ...order, number: orderNumber(order.id), ...withLineTotals(order.items) };
}

function roundUpForUnit(quantity: Prisma.Decimal, unit: Unit): Prisma.Decimal {
  return unit === Unit.PCS ? quantity.ceil() : quantity.toDecimalPlaces(QUANTITY_DECIMALS, Prisma.Decimal.ROUND_UP);
}

interface SuggestionItem {
  product_id: string;
  sku: string;
  name: string;
  unit: Unit;
  quantity: number;
  min_threshold: number;
  par_level: number;
  suggested_quantity: number;
  price: number;
  total: number;
  status: StockStatus;
  already_ordered: boolean;
}

interface SuggestionGroup {
  supplier: { id: string; name: string } | null;
  items: SuggestionItem[];
}

function itemsToOrder(group: SuggestionGroup): SuggestionItem[] {
  return group.items.filter((item) => !item.already_ordered);
}

function compareSuppliers(a: SuggestionGroup, b: SuggestionGroup): number {
  if (!a.supplier || !b.supplier) {
    return Number(!a.supplier) - Number(!b.supplier);
  }
  return a.supplier.name.localeCompare(b.supplier.name, "uk");
}

async function openOrderProductIds(): Promise<Set<string>> {
  const items = await prisma.purchaseOrderItem.findMany({
    where: { purchase_order: { status: { in: OPEN_STATUSES } } },
    select: { product_id: true },
  });
  return new Set(items.map((item) => item.product_id));
}

export async function getSuggestions() {
  const [products, alreadyOrdered] = await Promise.all([
    prisma.product.findMany({
      where: { is_active: true },
      include: { supplier: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    }),
    openOrderProductIds(),
  ]);

  const groups = new Map<string | null, SuggestionGroup>();

  for (const product of products) {
    if (!product.quantity.lessThan(product.par_level)) {
      continue;
    }
    const suggested = roundUpForUnit(product.par_level.sub(product.quantity), product.unit);
    const key = product.supplier?.id ?? null;
    const group = groups.get(key) ?? { supplier: product.supplier, items: [] };
    group.items.push({
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      quantity: product.quantity.toNumber(),
      min_threshold: product.min_threshold.toNumber(),
      par_level: product.par_level.toNumber(),
      suggested_quantity: suggested.toNumber(),
      price: product.purchase_price.toNumber(),
      total: lineTotal(suggested, product.purchase_price),
      status: stockStatus(product),
      already_ordered: alreadyOrdered.has(product.id),
    });
    groups.set(key, group);
  }

  return [...groups.values()]
    .map((group) => ({ ...group, total_amount: sumAmounts(itemsToOrder(group).map((item) => item.total)) }))
    .sort(compareSuppliers);
}

export async function generateOrders(userId: string, input: GenerateOrdersInput) {
  const suggestions = await getSuggestions();
  const isSelected = (supplierId: string) => !input.supplier_ids || input.supplier_ids.includes(supplierId);

  const created: number[] = [];
  await prisma.$transaction(async (tx) => {
    for (const group of suggestions) {
      const items = itemsToOrder(group);
      if (!group.supplier || !isSelected(group.supplier.id) || items.length === 0) {
        continue;
      }
      const order = await tx.purchaseOrder.create({
        data: {
          supplier_id: group.supplier.id,
          user_id: userId,
          note: AUTO_ORDER_NOTE,
          items: {
            create: items.map((item) => ({
              product_id: item.product_id,
              quantity: item.suggested_quantity,
              price: item.price,
            })),
          },
        },
      });
      created.push(order.id);
    }
  });

  if (created.length === 0) {
    throw new AppError(409, "Немає позицій для замовлення: все в нормі або вже замовлено");
  }

  const orders = await prisma.purchaseOrder.findMany({
    where: { id: { in: created } },
    include: orderInclude,
    orderBy: { id: "asc" },
  });
  return orders.map(presentOrder);
}

async function toOrderItems(items: CreateOrderInput["items"]) {
  const products = await prisma.product.findMany({ where: { id: { in: items.map((item) => item.product_id) } } });
  const byId = new Map(products.map((product) => [product.id, product]));

  return items.map((item) => {
    const product = byId.get(item.product_id);
    if (!product) {
      throw new AppError(400, "Одна з позицій замовлення не існує");
    }
    const quantity = toDecimal(item.quantity);
    assertUnitAllowsQuantity(product, quantity);
    return { product_id: item.product_id, quantity, price: item.price ?? product.purchase_price };
  });
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  await ensureSupplierExists(prisma, input.supplier_id);

  const order = await prisma.purchaseOrder.create({
    data: {
      supplier_id: input.supplier_id,
      user_id: userId,
      note: input.note || null,
      items: { create: await toOrderItems(input.items) },
    },
    include: orderInclude,
  });
  return presentOrder(order);
}

async function findOrder(id: number) {
  const order = await prisma.purchaseOrder.findUnique({ where: { id }, include: orderInclude });
  if (!order) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  return order;
}

export async function getOrderById(id: number) {
  return presentOrder(await findOrder(id));
}

export async function updateOrder(id: number, input: UpdateOrderInput) {
  const order = await findOrder(id);
  if (order.status !== PurchaseOrderStatus.DRAFT) {
    throw new AppError(409, "Редагувати можна лише чернетку замовлення");
  }
  const items = input.items ? await toOrderItems(input.items) : undefined;

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      note: input.note,
      ...(items ? { items: { deleteMany: {}, create: items } } : {}),
    },
    include: orderInclude,
  });
  return presentOrder(updated);
}

export async function sendOrder(id: number) {
  const order = await findOrder(id);
  if (order.status !== PurchaseOrderStatus.DRAFT) {
    throw new AppError(409, "Надіслати можна лише чернетку замовлення");
  }
  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: { status: PurchaseOrderStatus.SENT, sent_at: new Date() },
    include: orderInclude,
  });
  return presentOrder(updated);
}

export async function cancelOrder(id: number) {
  const order = await findOrder(id);
  if (!OPEN_STATUSES.includes(order.status)) {
    throw new AppError(409, "Скасувати можна лише відкрите замовлення");
  }
  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: { status: PurchaseOrderStatus.CANCELLED },
    include: orderInclude,
  });
  return presentOrder(updated);
}

export async function receiveOrder(userId: string, id: number, input: ReceiveOrderInput) {
  return runStockOperation(async (tx) => {
    const order = await tx.purchaseOrder.findUnique({ where: { id }, include: orderInclude });
    if (!order) {
      throw new AppError(404, NOT_FOUND_MESSAGE);
    }

    const claimed = await tx.purchaseOrder.updateMany({
      where: { id, status: { in: OPEN_STATUSES } },
      data: { status: PurchaseOrderStatus.RECEIVED, received_at: new Date() },
    });
    if (claimed.count === 0) {
      throw new AppError(409, "Замовлення вже закрите");
    }

    const received = new Map(input.items.map((item) => [item.product_id, item]));
    for (const productId of received.keys()) {
      if (!order.items.some((item) => item.product_id === productId)) {
        throw new AppError(400, "Отримана позиція відсутня в замовленні");
      }
    }

    const { transaction, notifications } = await recordStockTransaction(tx, {
      type: TransactionType.INCOMING,
      user_id: userId,
      supplier_id: order.supplier_id,
      purchase_order_id: order.id,
      lines: order.items.map((item) => {
        const receivedItem = received.get(item.product_id);
        return {
          product_id: item.product_id,
          ordered_quantity: item.quantity,
          quantity: receivedItem ? toDecimal(receivedItem.quantity) : ZERO,
          price: receivedItem?.price === undefined ? item.price : new Prisma.Decimal(receivedItem.price),
          expires_on: receivedItem?.expires_on,
        };
      }),
    });

    return { result: presentTransaction(transaction), notifications };
  });
}

export interface OrderQuery {
  status?: string;
  page?: string;
}

export async function listOrders(query: OrderQuery) {
  const where: Prisma.PurchaseOrderWhereInput = {
    status: parseChoice(Object.values(PurchaseOrderStatus), query.status, "Невідомий статус замовлення"),
  };
  const page = parsePage(query.page);

  const [total, orders] = await Promise.all([
    prisma.purchaseOrder.count({ where }),
    prisma.purchaseOrder.findMany({ where, include: orderInclude, orderBy: { id: "desc" }, ...pageWindow(page) }),
  ]);

  return paginate(orders.map(presentOrder), total, page);
}

export function parseOrderId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_ORDER_ID) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  return id;
}
