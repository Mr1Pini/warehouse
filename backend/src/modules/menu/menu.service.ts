import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { ZERO, assertUnitAllowsQuantity, lineTotal, percentOf, toDecimal } from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { CreateMenuItemInput, RecipeInput, UpdateMenuItemInput } from "./menu.schema";

const NOT_FOUND_MESSAGE = "Напій не знайдено";

export const menuItemInclude = {
  recipe: {
    include: {
      product: {
        select: { id: true, sku: true, name: true, unit: true, quantity: true, purchase_price: true, is_active: true },
      },
    },
    orderBy: { product: { name: "asc" } },
  },
} satisfies Prisma.MenuItemInclude;

export type MenuItemRecord = Prisma.MenuItemGetPayload<{ include: typeof menuItemInclude }>;

export function servingCost(menuItem: MenuItemRecord): Prisma.Decimal {
  return menuItem.recipe
    .reduce((sum, line) => sum.add(line.quantity.mul(line.product.purchase_price)), ZERO)
    .toDecimalPlaces(2);
}

function availablePortions(menuItem: MenuItemRecord) {
  let portions: number | null = null;
  let limitingProduct: string | null = null;

  for (const line of menuItem.recipe) {
    const possible = line.product.quantity.div(line.quantity).floor().toNumber();
    if (portions === null || possible < portions) {
      portions = possible;
      limitingProduct = line.product.name;
    }
  }

  return { available_portions: portions ?? 0, limiting_product: limitingProduct };
}

function presentMenuItem(menuItem: MenuItemRecord) {
  const cost = servingCost(menuItem);
  return {
    ...menuItem,
    recipe: menuItem.recipe.map((line) => ({ ...line, cost: lineTotal(line.quantity, line.product.purchase_price) })),
    cost_per_serving: cost.toNumber(),
    margin: menuItem.price.sub(cost).toNumber(),
    food_cost_percent: percentOf(cost, menuItem.price),
    ...availablePortions(menuItem),
  };
}

export interface MenuQuery {
  search?: string;
  category?: string;
  include_inactive?: string;
}

export async function listMenuItems(query: MenuQuery) {
  const items = await prisma.menuItem.findMany({
    where: {
      ...(query.include_inactive === "true" ? {} : { is_active: true }),
      ...(query.category ? { category: query.category } : {}),
      ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
    },
    include: menuItemInclude,
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return items.map(presentMenuItem);
}

export async function getMenuItemById(id: string) {
  const item = await prisma.menuItem.findUnique({ where: { id }, include: menuItemInclude });
  if (!item) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  return presentMenuItem(item);
}

async function ensureNameFree(name: string, exceptId?: string) {
  const existing = await prisma.menuItem.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(409, `Напій "${name}" вже є в меню`);
  }
}

async function toRecipeRows(recipe: RecipeInput) {
  const products = await prisma.product.findMany({
    where: { id: { in: recipe.map((line) => line.product_id) } },
    select: { id: true, name: true, unit: true, is_active: true },
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  return recipe.map((line) => {
    const product = productsById.get(line.product_id);
    if (!product) {
      throw new AppError(400, "Один з інгредієнтів техкарти не існує");
    }
    if (!product.is_active) {
      throw new AppError(400, `Інгредієнт "${product.name}" неактивний`);
    }
    const quantity = toDecimal(line.quantity);
    assertUnitAllowsQuantity(product, quantity);
    return { product_id: line.product_id, quantity };
  });
}

export async function createMenuItem(input: CreateMenuItemInput) {
  await ensureNameFree(input.name);
  const recipe = await toRecipeRows(input.recipe);

  const item = await prisma.menuItem.create({
    data: {
      name: input.name,
      category: input.category,
      price: input.price,
      is_active: input.is_active ?? true,
      recipe: { create: recipe },
    },
    include: menuItemInclude,
  });
  return presentMenuItem(item);
}

export async function updateMenuItem(id: string, input: UpdateMenuItemInput) {
  const current = await prisma.menuItem.findUnique({ where: { id }, select: { id: true } });
  if (!current) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  if (input.name) {
    await ensureNameFree(input.name, id);
  }
  const recipe = input.recipe ? await toRecipeRows(input.recipe) : undefined;

  const item = await prisma.menuItem.update({
    where: { id },
    data: {
      name: input.name,
      category: input.category,
      price: input.price,
      is_active: input.is_active,
      ...(recipe ? { recipe: { deleteMany: {}, create: recipe } } : {}),
    },
    include: menuItemInclude,
  });
  return presentMenuItem(item);
}
