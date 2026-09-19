// Семантика кольорів за розділом 8 plan.md: колір несе стан, а не декорацію.
// "Близько до порогу" — залишок у межах 50% понад поріг: ще не дефіцит, але
// поповнювати вже час.
const NEAR_THRESHOLD_FACTOR = 1.5;

type Status = "ok" | "warning" | "danger";

const styles: Record<Status, string> = {
  ok: "bg-green-50 text-status-ok",
  warning: "bg-amber-50 text-status-warning",
  danger: "bg-red-50 text-status-danger",
};

const labels: Record<Status, string> = {
  ok: "У нормі",
  warning: "Близько до порогу",
  danger: "Дефіцит",
};

export function stockStatus(quantity: number, minThreshold: number): Status {
  if (quantity <= minThreshold) return "danger";
  if (quantity <= minThreshold * NEAR_THRESHOLD_FACTOR) return "warning";
  return "ok";
}

export default function DeficitBadge({
  quantity,
  minThreshold,
}: {
  quantity: number;
  minThreshold: number;
}) {
  const status = stockStatus(quantity, minThreshold);

  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
