export const URGENT_DAYS_LEFT = 2;
export const FORECAST_USAGE_DAYS = 14;
export const STALE_AFTER_DAYS = 30;

export function isUrgent(daysLeft: number | null): boolean {
  return daysLeft !== null && daysLeft <= URGENT_DAYS_LEFT;
}
