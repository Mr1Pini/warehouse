export type RatingTier = "high" | "mid" | "low" | "none";

const styles: Record<RatingTier, string> = {
  high: "bg-green-50 text-status-ok",
  mid: "bg-amber-50 text-status-warning",
  low: "bg-red-50 text-status-danger",
  none: "bg-gray-100 text-gray-500",
};

export const ratingTierLabels: Record<RatingTier, string> = {
  high: "Відмінний",
  mid: "Середній",
  low: "Низький",
  none: "Без рейтингу",
};

export function ratingTier(rating: number | null): RatingTier {
  if (rating === null) return "none";
  if (rating >= 90) return "high";
  if (rating >= 70) return "mid";
  return "low";
}

export default function SupplierRatingBadge({ rating }: { rating: number | null }) {
  const tier = ratingTier(rating);

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${styles[tier]}`}>
      {rating === null ? ratingTierLabels.none : `${rating.toFixed(1)}%`}
    </span>
  );
}
