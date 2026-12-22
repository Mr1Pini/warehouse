import { memo, useState } from "react";
import { cx } from "../lib/cx";

export interface ColumnPoint {
  key: string;
  label: string;
  value: number;
  details: string[];
}

export interface ColumnChartProps {
  title: string;
  points: ColumnPoint[];
  formatValue: (value: number) => string;
}

const HEIGHT = 200;
const GAP = 2;
const MAX_TICK_LABELS = 8;
const TOP_PADDING = 8;
const MIN_BAR_WIDTH = 0.2;
const BAR_RADIUS = 0.6;
const FOCUS_STROKE_WIDTH = 2;
const LABEL_CENTER_OFFSET = 0.5;

export const ColumnChart = memo(function ColumnChart({ title, points, formatValue }: ColumnChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const max = Math.max(...points.map((point) => point.value), 0);
  const active = points.find((point) => point.key === activeKey);
  const labelEvery = Math.max(1, Math.ceil(points.length / MAX_TICK_LABELS));

  if (points.length === 0 || max === 0) {
    return <p className="py-10 text-center text-sm text-ink-500">За цей період даних немає</p>;
  }

  const width = 100 / points.length;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{title}</figcaption>
      <div className="flex min-h-10 items-baseline gap-2 text-sm" aria-live="polite">
        {active ? (
          <>
            <span className="font-semibold tabular-nums text-ink-900">{formatValue(active.value)}</span>
            <span className="text-ink-500">
              {active.label}
              {active.details.map((detail) => ` · ${detail}`)}
            </span>
          </>
        ) : (
          <span className="text-ink-500">Наведіть на стовпчик, щоб побачити деталі. Максимум: {formatValue(max)}</span>
        )}
      </div>
      <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="h-56 w-full" role="group" aria-label={title}>
        <line x1="0" x2="100" y1={HEIGHT} y2={HEIGHT} className="stroke-ink-200" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {points.map((point, index) => {
          const barHeight = (point.value / max) * (HEIGHT - TOP_PADDING);
          const isActive = point.key === activeKey;
          return (
            <g
              key={point.key}
              onMouseEnter={() => setActiveKey(point.key)}
              onMouseLeave={() => setActiveKey(null)}
              onFocus={() => setActiveKey(point.key)}
              onBlur={() => setActiveKey(null)}
              tabIndex={0}
              role="img"
              aria-label={`${point.label}: ${formatValue(point.value)}`}
              className="group cursor-default outline-none"
            >
              <rect x={index * width} y="0" width={width} height={HEIGHT} fill="transparent" />
              <rect
                x={index * width + GAP / 4}
                y={HEIGHT - barHeight}
                width={Math.max(width - GAP / 2, MIN_BAR_WIDTH)}
                height={barHeight}
                rx={BAR_RADIUS}
                strokeWidth={FOCUS_STROKE_WIDTH}
                vectorEffect="non-scaling-stroke"
                className={cx(isActive ? "fill-accent-hover" : "fill-accent", "group-focus-visible:stroke-tapioca")}
              />
            </g>
          );
        })}
      </svg>
      <div className="relative h-5 text-xs text-ink-500" aria-hidden="true">
        {points.map((point, index) =>
          index % labelEvery === 0 ? (
            <span key={point.key} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(index + LABEL_CENTER_OFFSET) * width}%` }}>
              {point.label}
            </span>
          ) : null,
        )}
      </div>
    </figure>
  );
});
