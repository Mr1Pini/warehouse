import { memo, useMemo, useState } from "react";
import { unitLabels } from "../../shared/domain";
import type { Product, Transaction } from "../../shared/domain";
import { formatSignedNumber } from "../../shared/lib/format";
import { Card, DataTable, Pagination, QueryView } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { transactionColumns, useTransactions } from "../journal";

export interface ProductOperationsCardProps {
  product: Product;
}

function signedQuantity(transaction: Transaction, productId: string): number {
  const quantity = transaction.items.find((item) => item.product_id === productId)?.quantity ?? 0;
  if (transaction.type === "INCOMING" || transaction.type === "ADJUSTMENT") {
    return quantity;
  }
  return -quantity;
}

function operationColumns(product: Product): Column<Transaction>[] {
  return [
    ...transactionColumns,
    {
      key: "quantity",
      header: `Зміна, ${unitLabels[product.unit]}`,
      align: "right",
      render: (transaction) => formatSignedNumber(signedQuantity(transaction, product.id)),
    },
  ];
}

export const ProductOperationsCard = memo(function ProductOperationsCard({ product }: ProductOperationsCardProps) {
  const [page, setPage] = useState(1);
  const operationsQuery = useTransactions({ product_id: product.id, page });
  const columns = useMemo(() => operationColumns(product), [product]);

  return (
    <Card title="Рух позиції" flush>
      <QueryView query={operationsQuery}>
        {(result) => (
          <>
            <DataTable caption="Рух позиції" columns={columns} rows={result.items} empty="Операцій з цією позицією ще не було" />
            <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
});
