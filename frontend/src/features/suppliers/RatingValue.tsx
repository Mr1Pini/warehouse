import { memo } from "react";
import { formatNumber } from "../../shared/lib/format";
import { Badge } from "../../shared/ui";
import type { BadgeTone } from "../../shared/ui";

const ratingTones: { minRating: number; tone: BadgeTone }[] = [
  { minRating: 95, tone: "success" },
  { minRating: 85, tone: "warning" },
];

const LOW_RATING_TONE: BadgeTone = "danger";

export interface RatingValueProps {
  rating: number | null;
}

export const RatingValue = memo(function RatingValue({ rating }: RatingValueProps) {
  if (rating === null) {
    return <span className="text-ink-500">Немає поставок</span>;
  }
  const tone = ratingTones.find((entry) => rating >= entry.minRating)?.tone ?? LOW_RATING_TONE;
  return <Badge tone={tone}>{formatNumber(rating)} / 100</Badge>;
});
