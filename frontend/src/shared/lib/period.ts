import { isoDaysAgo, toIsoDate } from "./format";

export interface PeriodValue {
  from: string;
  to: string;
}

export interface PeriodParams {
  from?: string;
  to?: string;
}

export const DAY_RANGES = ["7", "30", "90"] as const;

export type DayRange = (typeof DAY_RANGES)[number];

export const dayRangeOptions: { value: DayRange; label: string }[] = DAY_RANGES.map((days) => ({ value: days, label: `${days} днів` }));

export function lastDays(days: number): PeriodValue {
  return { from: isoDaysAgo(days - 1), to: toIsoDate(new Date()) };
}

export function toPeriodParams(period: PeriodValue): PeriodParams {
  return { from: period.from || undefined, to: period.to || undefined };
}
