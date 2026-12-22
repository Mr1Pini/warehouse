import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AppError } from "../middleware/errorHandler";

export const BUSINESS_TIME_ZONE = "Europe/Kyiv";
export const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MINUTE_MS = 60 * 1000;

const calendarFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const clockFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
});

export function businessDate(date: Date): string {
  return calendarFormatter.format(date);
}

export function today(): string {
  return businessDate(new Date());
}

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function zoneOffsetMs(date: Date): number {
  const parts = Object.fromEntries(clockFormatter.formatToParts(date).map((part) => [part.type, Number(part.value)]));
  const wallClock = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((wallClock - date.getTime()) / MINUTE_MS) * MINUTE_MS;
}

export function startOfBusinessDay(isoDate: string): Date {
  const utcMidnight = Date.parse(`${isoDate}T00:00:00Z`);
  const firstGuess = utcMidnight - zoneOffsetMs(new Date(utcMidnight));
  return new Date(utcMidnight - zoneOffsetMs(new Date(firstGuess)));
}

function dayBoundary(value: string, endOfDay: boolean): Date {
  if (!DATE_ONLY_PATTERN.test(value)) {
    return new Date(value);
  }
  return endOfDay ? endOfBusinessDay(value) : startOfBusinessDay(value);
}

export function parseDateBoundary(value: string, endOfDay: boolean): Date {
  const boundary = dayBoundary(value, endOfDay);
  if (Number.isNaN(boundary.getTime())) {
    throw new AppError(400, "Некоректний формат дати");
  }
  return boundary;
}

export interface PeriodQuery {
  from?: string;
  to?: string;
}

export function dateRangeFilter(query: PeriodQuery): Prisma.DateTimeFilter | undefined {
  if (!query.from && !query.to) {
    return undefined;
  }
  return {
    ...(query.from ? { gte: parseDateBoundary(query.from, false) } : {}),
    ...(query.to ? { lte: parseDateBoundary(query.to, true) } : {}),
  };
}

export function endOfBusinessDay(isoDate: string): Date {
  return new Date(startOfBusinessDay(addDays(isoDate, 1)).getTime() - 1);
}

export const expiryDateField = z
  .string()
  .regex(DATE_ONLY_PATTERN, "Дата придатності має бути у форматі РРРР-ММ-ДД")
  .refine((value) => value >= today(), "Термін придатності вже минув");
