import { useParams } from "react-router-dom";
import { TransactionTypeBadge, transactionTypeLabels } from "../../shared/domain";
import type { Transaction, TransactionItem, TransactionType } from "../../shared/domain";
import { formatDateTime, formatMoney, formatQuantity, formatSignedQuantity, joinMeta, shortId } from "../../shared/lib/format";
import { Card, DataTable, DescriptionList, PageHeader, QueryView, TextLink } from "../../shared/ui";
import type { Column, DescriptionItem } from "../../shared/ui";
import { DocumentExport } from "../reports";
import { useTransaction } from "./api";
import { describeTransaction } from "./describeTransaction";

const quantityHeaders: Record<TransactionType, string> = {
  INCOMING: "Отримано",
  CONSUMPTION: "Кількість",
  WRITE_OFF: "Кількість",
  ADJUSTMENT: "Різниця",
};

const productColumn: Column<TransactionItem> = {
  key: "product",
  header: "Інгредієнт",
  render: (item) => (
    <div className="flex flex-col">
      <span className="font-medium">{item.product.name}</span>
      <span className="text-xs text-ink-500">{item.product.sku}</span>
    </div>
  ),
};

const orderedColumn: Column<TransactionItem> = {
  key: "ordered",
  header: "Замовлено",
  align: "right",
  render: (item) => (item.ordered_quantity === null ? "-" : formatQuantity(item.ordered_quantity, item.product.unit)),
};

const priceColumns: Column<TransactionItem>[] = [
  { key: "price", header: "Ціна", align: "right", render: (item) => formatMoney(item.price) },
  { key: "total", header: "Сума", align: "right", render: (item) => formatMoney(item.total) },
];

function quantityColumn(type: TransactionType): Column<TransactionItem> {
  const formatChange = type === "ADJUSTMENT" ? formatSignedQuantity : formatQuantity;
  return {
    key: "quantity",
    header: quantityHeaders[type],
    align: "right",
    render: (item) => {
      const isShort = item.ordered_quantity !== null && item.quantity < item.ordered_quantity;
      return (
        <span className={isShort || item.quantity < 0 ? "font-medium text-status-danger" : undefined}>
          {formatChange(item.quantity, item.product.unit)}
        </span>
      );
    },
  };
}

function itemColumns(type: TransactionType): Column<TransactionItem>[] {
  const ordered = type === "INCOMING" ? [orderedColumn] : [];
  return [productColumn, ...ordered, quantityColumn(type), ...priceColumns];
}

const columnsByType: Record<TransactionType, Column<TransactionItem>[]> = {
  INCOMING: itemColumns("INCOMING"),
  CONSUMPTION: itemColumns("CONSUMPTION"),
  WRITE_OFF: itemColumns("WRITE_OFF"),
  ADJUSTMENT: itemColumns("ADJUSTMENT"),
};

function relatedLink(transaction: Transaction) {
  if (transaction.purchase_order) {
    return { to: `/orders/${transaction.purchase_order.id}`, label: "Відкрити замовлення" };
  }
  if (transaction.sale) {
    return { to: `/sales/${transaction.sale.id}`, label: "Відкрити чек" };
  }
  if (transaction.inventory_session) {
    return { to: `/inventory/${transaction.inventory_session.id}`, label: "Відкрити інвентаризацію" };
  }
  return null;
}

function transactionDetails(transaction: Transaction): DescriptionItem[] {
  const related = relatedLink(transaction);
  const basis = related ? [{ term: "Підстава", description: <TextLink to={related.to}>{related.label}</TextLink> }] : [];
  return [
    { term: "Тип", description: <TransactionTypeBadge type={transaction.type} /> },
    { term: transaction.supplier ? "Постачальник" : "Причина", description: describeTransaction(transaction) },
    { term: "Сума", description: formatMoney(transaction.total_amount) },
    ...basis,
  ];
}

const backTo = { to: "/transactions", label: "До журналу" };

export function TransactionDetailPage() {
  const { id } = useParams();
  const transactionQuery = useTransaction(id);

  return (
    <QueryView query={transactionQuery}>
      {(transaction) => (
        <>
          <PageHeader
            title={`${transactionTypeLabels[transaction.type]} ${shortId(transaction.id)}`}
            description={joinMeta(formatDateTime(transaction.created_at), transaction.user.full_name)}
            backTo={backTo}
            actions={<DocumentExport kind="transaction" id={transaction.id} ownerId={transaction.user_id} />}
          />
          <Card>
            <DescriptionList items={transactionDetails(transaction)} />
          </Card>
          <Card title="Позиції" flush>
            <DataTable caption="Позиції документа" columns={columnsByType[transaction.type]} rows={transaction.items} empty="Документ порожній" />
          </Card>
        </>
      )}
    </QueryView>
  );
}
