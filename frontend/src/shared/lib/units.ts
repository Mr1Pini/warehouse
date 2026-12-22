import type { Unit } from "../domain/types";

const GRAMS_PER_KILOGRAM = 1000;

export const recipeUnitLabels: Record<Unit, string> = { KG: "г", L: "мл", PCS: "шт" };

export function toRecipeAmount(quantity: number, unit: Unit): number {
  return unit === "PCS" ? quantity : Math.round(quantity * GRAMS_PER_KILOGRAM * 1000) / 1000;
}

export function fromRecipeAmount(amount: number, unit: Unit): number {
  return unit === "PCS" ? amount : Math.round((amount / GRAMS_PER_KILOGRAM) * 1000) / 1000;
}

export function quantityStep(unit: Unit): string {
  return unit === "PCS" ? "1" : "0.001";
}
