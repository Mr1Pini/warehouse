import { memo } from "react";
import type { ReactNode } from "react";

export interface DescriptionItem {
  term: string;
  description: ReactNode;
}

export interface DescriptionListProps {
  items: DescriptionItem[];
}

export const DescriptionList = memo(function DescriptionList({ items }: DescriptionListProps) {
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.term} className="flex flex-col gap-1">
          <dt className="text-ink-500">{item.term}</dt>
          <dd className="font-medium">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
});
