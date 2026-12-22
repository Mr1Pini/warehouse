import { memo, useCallback } from "react";
import type { ExportFormat } from "../../shared/api/download";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import { useAuth } from "../auth";
import { downloadDocument } from "./api";
import type { DocumentKind } from "./api";
import { ExportButtons } from "./ExportButtons";

export interface DocumentExportProps {
  kind: DocumentKind;
  id: string | number;
  ownerId?: string;
}

export const DocumentExport = memo(function DocumentExport({ kind, id, ownerId }: DocumentExportProps) {
  const { user, hasRole } = useAuth();
  const canExport = hasRole(MANAGEMENT_ROLES) || !ownerId || ownerId === user?.id;
  const exportDocument = useCallback((format: ExportFormat) => downloadDocument(kind, id, format), [kind, id]);

  if (!canExport) {
    return <p className="text-xs text-ink-500">Експорт доступний автору документа та менеджерам</p>;
  }
  return <ExportButtons onExport={exportDocument} />;
});
