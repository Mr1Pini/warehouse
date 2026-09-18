import { AppError } from "../middleware/errorHandler";

// Межа діапазону для фільтрів за датою. Для "to", переданого як YYYY-MM-DD,
// беремо кінець доби — інакше фільтр "по сьогодні" не включав би сьогоднішні записи.
export function parseDateBoundary(value: string, endOfDay: boolean): Date {
  const date = new Date(endOfDay && value.length === 10 ? `${value}T23:59:59.999Z` : value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, "Некоректний формат дати");
  }
  return date;
}
