import type { OrderStatus, Role, StockStatus, TransactionType, Unit } from "./types";

export const roleLabels: Record<Role, string> = {
  ADMIN: "Адміністратор",
  MANAGER: "Менеджер",
  BARISTA: "Бариста",
};

export const unitLabels: Record<Unit, string> = { KG: "кг", L: "л", PCS: "шт" };

export const unitOptions: { value: Unit; label: string }[] = [
  { value: "KG", label: "Кілограми" },
  { value: "L", label: "Літри" },
  { value: "PCS", label: "Штуки" },
];

export const stockStatusLabels: Record<StockStatus, string> = {
  DEFICIT: "Дефіцит",
  REORDER: "Дозамовити",
  OK: "У нормі",
};

export const transactionTypeLabels: Record<TransactionType, string> = {
  INCOMING: "Прихід",
  CONSUMPTION: "Витрата на продаж",
  WRITE_OFF: "Списання",
  ADJUSTMENT: "Коригування",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  DRAFT: "Чернетка",
  SENT: "Надіслано",
  RECEIVED: "Отримано",
  CANCELLED: "Скасовано",
};

export const MANAGEMENT_ROLES: Role[] = ["ADMIN", "MANAGER"];
