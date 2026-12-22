import { useState } from "react";
import { ALL_OPTION, labelOptions, transactionTypeLabels, withoutAll } from "../../shared/domain";
import type { Transaction, TransactionType, WithAll } from "../../shared/domain";
import { useDebouncedValue } from "../../shared/hooks/useDebouncedValue";
import { formatMoney } from "../../shared/lib/format";
import { lastDays, toPeriodParams } from "../../shared/lib/period";
import type { PeriodValue } from "../../shared/lib/period";
import { Card, DataTable, PageHeader, Pagination, PeriodFilter, QueryView, SegmentedControl, TextInput } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useTransactions } from "./api";
import { transactionColumns } from "./transactionColumns";

const DEFAULT_PERIOD_DAYS = 30;

const typeOptions = labelOptions(transactionTypeLabels, { all: "Усі" });

const columns: Column<Transaction>[] = [
  ...transactionColumns,
  { key: "items", header: "Позицій", align: "right", render: (transaction) => transaction.items.length },
  { key: "total", header: "Сума", align: "right", render: (transaction) => formatMoney(transaction.total_amount) },
];

export function JournalPage() {
  const [type, setType] = useState<WithAll<TransactionType>>(ALL_OPTION);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<PeriodValue>(() => lastDays(DEFAULT_PERIOD_DAYS));
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim());

  const transactionsQuery = useTransactions({
    ...toPeriodParams(period),
    type: withoutAll(type),
    search: debouncedSearch || undefined,
    page,
  });

  return (
    <>
      <PageHeader title="Журнал операцій" description="Усі рухи запасів: прихід, витрата на продажі, списання та коригування після інвентаризації" />
      <Card flush>
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4">
          <SegmentedControl
            label="Тип операції"
            options={typeOptions}
            value={type}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <PeriodFilter
              value={period}
              onChange={(value) => {
                setPeriod(value);
                setPage(1);
              }}
            />
            <TextInput
              type="search"
              aria-label="Пошук за інгредієнтом, постачальником або причиною"
              placeholder="Інгредієнт, постачальник, причина"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="max-w-xs"
            />
          </div>
        </div>
        <QueryView query={transactionsQuery}>
          {(result) => (
            <>
              <DataTable caption="Операції" columns={columns} rows={result.items} empty="Операцій за цими фільтрами немає" />
              <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
            </>
          )}
        </QueryView>
      </Card>
    </>
  );
}
