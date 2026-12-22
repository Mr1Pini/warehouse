import { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { PeriodQuery, dateRangeFilter } from "../../lib/dates";
import { pageWindow, paginate, parsePage } from "../../lib/pagination";
import { ZERO, percentOf, roundMoney, toDecimal } from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { MenuItemRecord, menuItemInclude, servingCost } from "../menu";
import { recordStockTransaction, runStockOperation } from "../transactions";
import { CreateSaleInput, SaleItemsInput } from "./sales.schema";

const SALE_REASON = "Продаж напоїв";

async function loadMenuItems(client: Prisma.TransactionClient, items: SaleItemsInput): Promise<Map<string, MenuItemRecord>> {
  const menuItems = await client.menuItem.findMany({
    where: { id: { in: items.map((item) => item.menu_item_id) } },
    include: menuItemInclude,
  });
  const byId = new Map(menuItems.map((menuItem) => [menuItem.id, menuItem]));

  for (const item of items) {
    const menuItem = byId.get(item.menu_item_id);
    if (!menuItem) {
      throw new AppError(400, "Один з напоїв не знайдено в меню");
    }
    if (!menuItem.is_active) {
      throw new AppError(400, `Напій "${menuItem.name}" прибрано з меню`);
    }
  }
  return byId;
}

interface Requirement {
  product: MenuItemRecord["recipe"][number]["product"];
  required: Prisma.Decimal;
}

function aggregateRequirements(items: SaleItemsInput, menuItems: Map<string, MenuItemRecord>): Requirement[] {
  const byProduct = new Map<string, Requirement>();

  for (const item of items) {
    for (const line of menuItems.get(item.menu_item_id)!.recipe) {
      const current = byProduct.get(line.product.id) ?? { product: line.product, required: ZERO };
      current.required = current.required.add(line.quantity.mul(item.quantity));
      byProduct.set(line.product.id, current);
    }
  }

  return [...byProduct.values()].sort((a, b) => a.product.name.localeCompare(b.product.name, "uk"));
}

function totals(items: SaleItemsInput, menuItems: Map<string, MenuItemRecord>) {
  let revenue = ZERO;
  let cost = ZERO;
  for (const item of items) {
    const menuItem = menuItems.get(item.menu_item_id)!;
    revenue = revenue.add(menuItem.price.mul(item.quantity));
    cost = cost.add(servingCost(menuItem).mul(item.quantity));
  }
  return { revenue: roundMoney(revenue), cost: roundMoney(cost) };
}

export async function previewSale(items: SaleItemsInput) {
  const menuItems = await loadMenuItems(prisma, items);
  const requirements = aggregateRequirements(items, menuItems);

  const ingredients = requirements.map(({ product, required }) => ({
    product_id: product.id,
    name: product.name,
    unit: product.unit,
    required: required.toNumber(),
    available: product.quantity.toNumber(),
    enough: product.quantity.greaterThanOrEqualTo(required),
  }));

  return {
    ingredients,
    ...totals(items, menuItems),
    can_submit: ingredients.every((ingredient) => ingredient.enough),
  };
}

const saleInclude = {
  user: { select: { id: true, full_name: true } },
  items: {
    include: { menu_item: { select: { id: true, name: true, category: true } } },
    orderBy: { menu_item: { name: "asc" } },
  },
  transaction: {
    select: {
      id: true,
      items: {
        select: {
          quantity: true,
          price: true,
          product: { select: { id: true, name: true, unit: true } },
        },
        orderBy: { product: { name: "asc" } },
      },
    },
  },
} satisfies Prisma.SaleInclude;

type SaleRecord = Prisma.SaleGetPayload<{ include: typeof saleInclude }>;

function presentSale(sale: SaleRecord) {
  const revenue = sale.items.reduce((sum, item) => sum.add(item.price.mul(item.quantity)), ZERO);
  const cost = sale.items.reduce((sum, item) => sum.add(item.unit_cost.mul(item.quantity)), ZERO);
  return {
    ...sale,
    portions: sale.items.reduce((sum, item) => sum + item.quantity, 0),
    revenue: roundMoney(revenue),
    cost: roundMoney(cost),
    food_cost_percent: percentOf(cost, revenue),
  };
}

export async function createSale(userId: string, input: CreateSaleInput) {
  return runStockOperation(async (tx) => {
    const menuItems = await loadMenuItems(tx, input.items);
    const requirements = aggregateRequirements(input.items, menuItems);

    const { transaction, notifications } = await recordStockTransaction(tx, {
      type: TransactionType.CONSUMPTION,
      user_id: userId,
      reason: SALE_REASON,
      lines: requirements.map(({ product, required }) => ({
        product_id: product.id,
        quantity: toDecimal(required),
        price: product.purchase_price,
      })),
    });

    const sale = await tx.sale.create({
      data: {
        user_id: userId,
        note: input.note || null,
        transaction_id: transaction.id,
        items: {
          create: input.items.map((item) => {
            const menuItem = menuItems.get(item.menu_item_id)!;
            return {
              menu_item_id: item.menu_item_id,
              quantity: item.quantity,
              price: menuItem.price,
              unit_cost: servingCost(menuItem),
            };
          }),
        },
      },
      include: saleInclude,
    });

    return { result: presentSale(sale), notifications };
  });
}

export async function listSales(query: PeriodQuery & { user_id?: string; page?: string }) {
  const where: Prisma.SaleWhereInput = { created_at: dateRangeFilter(query), user_id: query.user_id };

  const page = parsePage(query.page);
  const [total, sales] = await Promise.all([
    prisma.sale.count({ where }),
    prisma.sale.findMany({ where, include: saleInclude, orderBy: { created_at: "desc" }, ...pageWindow(page) }),
  ]);

  return paginate(sales.map(presentSale), total, page);
}

export async function getSaleById(id: string) {
  const sale = await prisma.sale.findUnique({ where: { id }, include: saleInclude });
  if (!sale) {
    throw new AppError(404, "Продаж не знайдено");
  }
  return presentSale(sale);
}
