import { memo } from "react";
import { formatMoney, formatNumber, formatPercent, joinMeta } from "../../shared/lib/format";
import type { PeriodValue } from "../../shared/lib/period";
import { QueryView, StatTile } from "../../shared/ui";
import { TARGET_FOOD_COST_PERCENT } from "../menu";
import { useSummary } from "./api";

const MAX_LOSSES_PERCENT = 3;

export interface SummaryTilesProps {
  period: PeriodValue;
}

export const SummaryTiles = memo(function SummaryTiles({ period }: SummaryTilesProps) {
  const summaryQuery = useSummary(period);

  return (
    <QueryView query={summaryQuery}>
      {(summary) => (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Виручка" value={formatMoney(summary.revenue)} hint={joinMeta(`${summary.sales_count} чеків`, `${formatNumber(summary.portions)} порцій`)} />
          <StatTile label="Валовий прибуток" value={formatMoney(summary.gross_profit)} hint={`Собівартість ${formatMoney(summary.cost_of_goods)}`} tone="success" />
          <StatTile
            label="Фудкост"
            value={formatPercent(summary.food_cost_percent)}
            hint={`Ціль - до ${TARGET_FOOD_COST_PERCENT}%`}
            tone={summary.food_cost_percent > TARGET_FOOD_COST_PERCENT ? "warning" : "success"}
          />
          <StatTile
            label="Втрати"
            value={formatMoney(summary.losses)}
            hint={joinMeta(
              `${formatPercent(summary.losses_percent)} виручки`,
              `списання ${formatMoney(summary.write_off_value)}, нестача ${formatMoney(summary.inventory_shortage_value)}`,
            )}
            tone={summary.losses_percent > MAX_LOSSES_PERCENT ? "danger" : "default"}
          />
        </div>
      )}
    </QueryView>
  );
});
