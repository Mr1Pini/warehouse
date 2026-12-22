import { memo, useState } from "react";
import { isUrgent } from "../../shared/domain";
import type { Product } from "../../shared/domain";
import { formatDayMonth, formatMoney, formatNumber, formatQuantity } from "../../shared/lib/format";
import { dayRangeOptions } from "../../shared/lib/period";
import type { DayRange } from "../../shared/lib/period";
import { Card, ColumnChart, QueryView, SegmentedControl, StatTile } from "../../shared/ui";
import type { ColumnPoint } from "../../shared/ui";
import { useProductMovement } from "./api";
import type { ProductMovement } from "./api";
import { BatchesTable } from "./BatchesTable";
import { UsedInList } from "./UsedInList";

const DEFAULT_RANGE: DayRange = "30";

export interface ProductMovementViewProps {
  product: Product;
}

function toPoints(movement: ProductMovement, product: Product): ColumnPoint[] {
  return movement.series.map((point) => ({
    key: point.date,
    label: formatDayMonth(point.date),
    value: point.balance,
    details: [`прихід ${formatQuantity(point.incoming, product.unit)}`, `витрата ${formatQuantity(point.outgoing, product.unit)}`],
  }));
}

export const ProductMovementView = memo(function ProductMovementView({ product }: ProductMovementViewProps) {
  const [days, setDays] = useState<DayRange>(DEFAULT_RANGE);
  const movementQuery = useProductMovement(product.id, days);

  return (
    <QueryView query={movementQuery}>
      {(movement) => (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Залишок" value={formatQuantity(product.quantity, product.unit)} hint={`поріг ${formatQuantity(product.min_threshold, product.unit)}, норма ${formatQuantity(product.par_level, product.unit)}`} />
            <StatTile label="Витрата на продажі за день" value={formatQuantity(movement.daily_usage, product.unit)} hint={`середня за ${days} дн.`} />
            <StatTile
              label="Вистачить"
              value={movement.days_left === null ? "-" : `${formatNumber(movement.days_left)} дн.`}
              tone={isUrgent(movement.days_left) ? "danger" : "default"}
              hint={movement.days_left === null ? "немає продажів за період" : "за поточної витрати"}
            />
            <StatTile label="Вартість запасу" value={formatMoney(product.stock_value)} hint={`${formatMoney(product.purchase_price)} за одиницю`} />
          </div>

          <Card
            title="Залишок на кінець дня"
            description="Відновлено з журналу операцій: прихід, продажі, списання й коригування"
            actions={<SegmentedControl label="Період" options={dayRangeOptions} value={days} onChange={setDays} />}
          >
            <ColumnChart title="Залишок на кінець дня" points={toPoints(movement, product)} formatValue={(value) => formatQuantity(value, product.unit)} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Card
              title="Партії"
              description={product.shelf_life_days ? `Термін придатності за замовчуванням: ${product.shelf_life_days} дн. Списується спершу та, що спливає раніше` : "Списується спершу та, що надійшла раніше"}
              flush
            >
              <BatchesTable batches={movement.batches} unit={product.unit} />
            </Card>
            <Card title="Входить до напоїв">
              <UsedInList drinks={movement.used_in} unit={product.unit} />
            </Card>
          </div>
        </>
      )}
    </QueryView>
  );
});
