import type { Unit } from "../domain/types";
import { unitLabels } from "../domain/labels";

const LOCALE = "uk-UA";
const BUSINESS_TIME_ZONE = "Europe/Kyiv";
const DAY_MS = 24 * 60 * 60 * 1000;
const META_SEPARATOR = " · ";

const moneyFormatter = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numberFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 3 });
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" });
const dayMonthFormatter = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit" });
const weekdayDateFormatter = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", timeZone: BUSINESS_TIME_ZONE });
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function signPrefix(value: number): string {
  return value > 0 ? "+" : "";
}

export function formatMoney(value: number): string {
  return `${moneyFormatter.format(value)} грн`;
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatSignedNumber(value: number): string {
  return `${signPrefix(value)}${formatNumber(value)}`;
}

export function formatQuantity(value: number, unit: Unit): string {
  return `${numberFormatter.format(value)} ${unitLabels[unit]}`;
}

export function formatSignedQuantity(value: number, unit: Unit): string {
  return `${signPrefix(value)}${formatQuantity(value, unit)}`;
}

export function formatPercent(value: number): string {
  return `${numberFormatter.format(value)}%`;
}

export function formatDate(value: string | Date): string {
  return dateFormatter.format(new Date(value));
}

export function formatDayMonth(value: string | Date): string {
  return dayMonthFormatter.format(new Date(value));
}

export function formatWeekdayDate(value: string | Date): string {
  return weekdayDateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(new Date(value));
}

export function joinMeta(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(META_SEPARATOR);
}

export function toIsoDate(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function isoDaysAgo(days: number): string {
  return toIsoDate(new Date(Date.now() - days * DAY_MS));
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}
