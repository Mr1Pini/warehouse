import { memo, useCallback, useMemo, useState } from "react";
import type { ExportFormat } from "../../shared/api/download";
import { roleLabels } from "../../shared/domain";
import { joinMeta } from "../../shared/lib/format";
import { toPeriodParams } from "../../shared/lib/period";
import type { PeriodValue } from "../../shared/lib/period";
import { Card, SelectInput } from "../../shared/ui";
import { useUsers } from "../users";
import { downloadReport } from "./api";
import { ExportButtons } from "./ExportButtons";

export interface PersonnelReportCardProps {
  period: PeriodValue;
}

export const PersonnelReportCard = memo(function PersonnelReportCard({ period }: PersonnelReportCardProps) {
  const usersQuery = useUsers();
  const [userId, setUserId] = useState("");

  const userOptions = useMemo(
    () => (usersQuery.data ?? []).map((user) => ({ value: user.id, label: joinMeta(user.full_name, roleLabels[user.role]) })),
    [usersQuery.data],
  );
  const exportPersonnel = useCallback(
    (format: ExportFormat) => downloadReport("personnel", format, { user_id: userId, ...toPeriodParams(period) }),
    [userId, period],
  );

  return (
    <Card title="Дії працівника" description="Усі документи, які провів працівник за обраний вище період">
      <div className="flex flex-col gap-4">
        <SelectInput
          aria-label="Працівник"
          placeholder="Оберіть працівника"
          options={userOptions}
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          className="max-w-sm"
        />
        {userId ? <ExportButtons onExport={exportPersonnel} size="md" /> : <p className="text-xs text-ink-500">Оберіть працівника, щоб сформувати звіт</p>}
      </div>
    </Card>
  );
});
