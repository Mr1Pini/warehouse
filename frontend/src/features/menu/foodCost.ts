import type { BadgeTone } from "../../shared/ui";

export const TARGET_FOOD_COST_PERCENT = 30;
const MAX_FOOD_COST_PERCENT = 35;
const PERCENT_PRECISION = 10;

export function foodCostTone(percent: number): BadgeTone {
  if (percent > MAX_FOOD_COST_PERCENT) {
    return "danger";
  }
  return percent > TARGET_FOOD_COST_PERCENT ? "warning" : "success";
}

export function foodCostPercent(cost: number, price: number): number {
  return price > 0 ? Math.round((cost / price) * 100 * PERCENT_PRECISION) / PERCENT_PRECISION : 0;
}
