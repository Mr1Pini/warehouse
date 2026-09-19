import { useState } from "react";
import type { SalesTrendPoint } from "../api/types";

const WIDTH = 800;
const HEIGHT = 260;
const MARGIN = { top: 20, right: 16, bottom: 28, left: 64 };
const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;
const MAX_BAR_WIDTH = 24;
const SURFACE_GAP = 2;
const CORNER = 4;

function niceScale(maxValue: number): { max: number; ticks: number[] } {
  if (maxValue <= 0) return { max: 1, ticks: [0, 1] };

  const rough = maxValue / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((candidate) => candidate >= rough) ?? magnitude * 10;
  const max = Math.ceil(maxValue / step) * step;

  const ticks: number[] = [];
  for (let value = 0; value <= max + step / 2; value += step) {
    ticks.push(value);
  }
  return { max, ticks };
}

function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}М`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}тис`;
  return String(value);
}

function formatFull(value: number): string {
  return value.toLocaleString("uk-UA", { maximumFractionDigits: 2 });
}

function formatPeriod(period: string, groupBy: string): string {
  const [year, month, day] = period.split("-");
  const short = `${day}.${month}`;
  return groupBy === "week" ? `тиждень ${short}` : `${short}.${year}`;
}

// Стовпчик із заокругленим верхом і прямою основою на базовій лінії
function barPath(x: number, y: number, width: number, height: number): string {
  const radius = Math.min(CORNER, width / 2, height);
  const baseline = y + height;
  return [
    `M${x},${baseline}`,
    `L${x},${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    `L${x + width - radius},${y}`,
    `Q${x + width},${y} ${x + width},${y + radius}`,
    `L${x + width},${baseline}`,
    "Z",
  ].join(" ");
}

interface Props {
  points: SalesTrendPoint[];
  groupBy: string;
  color?: string;
  valueLabel?: string;
  ariaLabel?: string;
}

export default function SalesTrendChart({
  points,
  groupBy,
  color = "#4F46E5",
  valueLabel = "Виручка",
  ariaLabel = "Динаміка продажів",
}: Props) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (points.length === 0) {
    return <p className="py-12 text-center text-sm text-gray-400">Немає даних за обраний період</p>;
  }

  const maxRevenue = Math.max(...points.map((point) => point.revenue));
  const { max, ticks } = niceScale(maxRevenue);
  const slotWidth = PLOT_WIDTH / points.length;
  const barWidth = Math.max(2, Math.min(MAX_BAR_WIDTH, slotWidth - SURFACE_GAP));
  const peakIndex = points.findIndex((point) => point.revenue === maxRevenue && point.revenue > 0);

  // Підписів на осі X лише стільки, скільки поміститься без накладання
  const labelStep = Math.max(1, Math.ceil(points.length / 8));

  const yOf = (value: number) => MARGIN.top + PLOT_HEIGHT - (value / max) * PLOT_HEIGHT;
  const xOf = (index: number) => MARGIN.left + index * slotWidth + (slotWidth - barWidth) / 2;

  const active = hovered !== null ? points[hovered] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={yOf(tick)}
              y2={yOf(tick)}
              stroke="#E5E7EB"
              strokeWidth={1}
            />
            <text
              x={MARGIN.left - 10}
              y={yOf(tick) + 4}
              textAnchor="end"
              className="fill-gray-400"
              style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
            >
              {formatCompact(tick)}
            </text>
          </g>
        ))}

        {points.map((point, index) => {
          if (point.revenue <= 0) return null;
          const y = yOf(point.revenue);
          return (
            <path
              key={point.period}
              d={barPath(xOf(index), y, barWidth, MARGIN.top + PLOT_HEIGHT - y)}
              fill={color}
              opacity={hovered === null || hovered === index ? 1 : 0.55}
            />
          );
        })}

        {peakIndex >= 0 && (
          <text
            x={xOf(peakIndex) + barWidth / 2}
            y={yOf(points[peakIndex].revenue) - 7}
            textAnchor="middle"
            className="fill-gray-700"
            style={{ fontSize: 11, fontWeight: 600 }}
          >
            {formatCompact(points[peakIndex].revenue)}
          </text>
        )}

        {points.map((point, index) =>
          index % labelStep === 0 ? (
            <text
              key={`label-${point.period}`}
              x={MARGIN.left + index * slotWidth + slotWidth / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
              className="fill-gray-400"
              style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
            >
              {point.period.slice(8)}.{point.period.slice(5, 7)}
            </text>
          ) : null,
        )}

        {/* Зона наведення ширша за сам стовпчик — щоб влучати навіть у нульові періоди */}
        {points.map((point, index) => (
          <rect
            key={`hit-${point.period}`}
            x={MARGIN.left + index * slotWidth}
            y={MARGIN.top}
            width={slotWidth}
            height={PLOT_HEIGHT}
            fill="transparent"
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
          />
        ))}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{
            left: `${((MARGIN.left + (hovered! + 0.5) * slotWidth) / WIDTH) * 100}%`,
            top: 0,
          }}
        >
          <div className="mb-1 font-medium text-gray-900">{formatPeriod(active.period, groupBy)}</div>
          <div className="tabular-nums text-gray-600">
            {valueLabel}: {formatFull(active.revenue)}
          </div>
          <div className="tabular-nums text-gray-600">Одиниць: {active.units}</div>
          <div className="tabular-nums text-gray-600">Накладних: {active.orders}</div>
        </div>
      )}
    </div>
  );
}
