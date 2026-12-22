import { memo } from "react";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Product } from "../../shared/domain";
import { Button, LinkButton, MutationError } from "../../shared/ui";
import { LABELS_DOWNLOAD_ERROR, useLabelsDownload } from "../reports";
import { assignBarcode } from "./api";

const LABEL_SHEET_SIZE = 24;

export interface ProductActionsProps {
  product: Product;
}

export const ProductActions = memo(function ProductActions({ product }: ProductActionsProps) {
  const barcodeMutation = useRefreshingMutation(assignBarcode);
  const labelsMutation = useLabelsDownload();

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2">
        {!product.barcode && (
          <Button variant="secondary" icon="scan" loading={barcodeMutation.isPending} onClick={() => barcodeMutation.mutate(product.id)}>
            Присвоїти штрихкод
          </Button>
        )}
        <Button
          variant="secondary"
          icon="printer"
          loading={labelsMutation.isPending}
          disabledReason={product.barcode ? null : "Спершу присвойте штрихкод"}
          onClick={() => labelsMutation.mutate({ productIds: [product.id], copies: LABEL_SHEET_SIZE })}
        >
          Аркуш етикеток ({LABEL_SHEET_SIZE} шт.)
        </Button>
        <LinkButton to={`/products/${product.id}/edit`} variant="secondary">
          Змінити
        </LinkButton>
      </div>
      <MutationError error={barcodeMutation.error} compact />
      <MutationError error={labelsMutation.error} fallback={LABELS_DOWNLOAD_ERROR} compact />
    </div>
  );
});
