import { memo } from "react";
import { useMutation } from "@tanstack/react-query";
import type { ExportFormat } from "../../shared/api/download";
import { Button, MutationError } from "../../shared/ui";
import type { ButtonSize } from "../../shared/ui";

export interface ExportButtonsProps {
  onExport: (format: ExportFormat) => Promise<void>;
  formats?: ExportFormat[];
  size?: ButtonSize;
}

const formatLabels: Record<ExportFormat, string> = { pdf: "PDF", excel: "Excel" };

const DEFAULT_FORMATS: ExportFormat[] = ["pdf", "excel"];

export const ExportButtons = memo(function ExportButtons({ onExport, formats = DEFAULT_FORMATS, size = "sm" }: ExportButtonsProps) {
  const exportMutation = useMutation({ mutationFn: onExport });
  const pendingFormat = exportMutation.isPending ? exportMutation.variables : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {formats.map((format) => (
          <Button
            key={format}
            variant="secondary"
            size={size}
            icon="download"
            loading={pendingFormat === format}
            disabled={pendingFormat !== null && pendingFormat !== format}
            onClick={() => exportMutation.mutate(format)}
          >
            {formatLabels[format]}
          </Button>
        ))}
      </div>
      <MutationError error={exportMutation.error} fallback="Не вдалося сформувати файл" compact />
    </div>
  );
});
