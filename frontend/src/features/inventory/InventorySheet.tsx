import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Product } from "../../shared/domain";
import { cx } from "../../shared/lib/cx";
import { formatMoney, formatQuantity, formatSignedQuantity } from "../../shared/lib/format";
import { countField, numberInput } from "../../shared/lib/formFields";
import { groupByCategory } from "../../shared/lib/groupByCategory";
import { quantityStep } from "../../shared/lib/units";
import {
  Button,
  Card,
  ErrorText,
  fieldErrorId,
  MutationError,
  StatTile,
  TextInput,
  tableHeadCellClassName,
  tableHeadRowClassName,
  tableRowClassName,
  tableScrollClassName,
} from "../../shared/ui";
import type { RowTone } from "../../shared/ui";
import { ScanToAdd } from "../products";
import { createInventorySession } from "./api";

const QUANTITY_EPSILON = 0.0005;
const MAX_NOTE_LENGTH = 200;

const sheetSchema = z.object({
  note: z.string().trim().max(MAX_NOTE_LENGTH, "Примітка задовга"),
  counts: z.record(z.string(), countField),
});

type SheetValues = z.infer<typeof sheetSchema>;

export interface InventorySheetProps {
  products: Product[];
}

function rowTone(difference: number, isHighlighted: boolean): RowTone | undefined {
  if (difference < 0) {
    return "danger";
  }
  return isHighlighted ? "highlight" : undefined;
}

export function InventorySheet({ products: liveProducts }: InventorySheetProps) {
  const navigate = useNavigate();
  const [products] = useState(liveProducts);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const mutation = useRefreshingMutation(createInventorySession);
  const groups = useMemo(() => groupByCategory(products), [products]);

  const {
    register,
    control,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<SheetValues>({
    resolver: zodResolver(sheetSchema),
    defaultValues: { note: "", counts: Object.fromEntries(products.map((product) => [product.id, product.quantity])) },
  });
  const counts = useWatch({ control, name: "counts" });

  const differences = products.map((product) => {
    const actual = counts?.[product.id];
    const difference = Number.isFinite(actual) ? (actual as number) - product.quantity : 0;
    return { product, difference: Math.abs(difference) < QUANTITY_EPSILON ? 0 : difference };
  });
  const differenceById = new Map(differences.map((entry) => [entry.product.id, entry.difference]));
  const mismatches = differences.filter((entry) => entry.difference !== 0);
  const shortage = mismatches.reduce((sum, entry) => (entry.difference < 0 ? sum - entry.difference * entry.product.purchase_price : sum), 0);
  const surplus = mismatches.reduce((sum, entry) => (entry.difference > 0 ? sum + entry.difference * entry.product.purchase_price : sum), 0);

  const focusProduct = (product: Product) => {
    setHighlightedId(product.id);
    setFocus(`counts.${product.id}`, { shouldSelect: true });
  };

  const onSubmit = handleSubmit((values) => {
    const input = {
      note: values.note || undefined,
      counts: products.map((product) => ({
        product_id: product.id,
        actual_qty: values.counts[product.id],
        expected_qty: product.quantity,
      })),
    };
    mutation.mutate(input, { onSuccess: (session) => navigate(`/inventory/${session.id}`) });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Розбіжностей" value={mismatches.length} tone={mismatches.length > 0 ? "warning" : "success"} />
        <StatTile label="Нестача" value={formatMoney(shortage)} tone={shortage > 0 ? "danger" : "default"} />
        <StatTile label="Надлишок" value={formatMoney(surplus)} />
      </div>

      <Card title="Пошук позиції" description="Відскануйте упаковку, щоб одразу перейти до її рядка">
        <ScanToAdd label="Сканувати упаковку" onProduct={focusProduct} />
      </Card>

      {groups.map(([category, categoryProducts]) => (
        <Card key={category} title={category} flush>
          <div className={tableScrollClassName}>
            <table className="w-full min-w-max text-sm">
              <caption className="sr-only">{category}</caption>
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={tableHeadCellClassName("left")}>Інгредієнт</th>
                  <th scope="col" className={tableHeadCellClassName("right")}>За обліком</th>
                  <th scope="col" className={tableHeadCellClassName("left")}>Фактично</th>
                  <th scope="col" className={tableHeadCellClassName("right")}>Різниця</th>
                </tr>
              </thead>
              <tbody>
                {categoryProducts.map((product) => {
                  const difference = differenceById.get(product.id) ?? 0;
                  const inputId = `count-${product.id}`;
                  const error = errors.counts?.[product.id]?.message;
                  return (
                    <tr
                      key={product.id}
                      className={tableRowClassName(rowTone(difference, highlightedId === product.id))}
                    >
                      <th scope="row" className="px-4 py-2 text-left font-normal">
                        <label htmlFor={inputId} className="flex flex-col">
                          <span className="font-medium text-ink-900">{product.name}</span>
                          <span className="text-xs text-ink-500">{product.sku}</span>
                        </label>
                      </th>
                      <td className="px-4 py-2 text-right tabular-nums">{formatQuantity(product.quantity, product.unit)}</td>
                      <td className="px-4 py-2">
                        <TextInput
                          id={inputId}
                          type="number"
                          min="0"
                          step={quantityStep(product.unit)}
                          invalid={Boolean(error)}
                          className="w-32"
                          {...register(`counts.${product.id}`, numberInput)}
                        />
                        {error && (
                          <ErrorText id={fieldErrorId(inputId)} className="mt-1">
                            {error}
                          </ErrorText>
                        )}
                      </td>
                      <td
                        className={cx(
                          "px-4 py-2 text-right font-medium tabular-nums",
                          difference < 0 && "text-status-danger",
                          difference > 0 && "text-status-ok",
                        )}
                      >
                        {difference === 0 ? "-" : formatSignedQuantity(difference, product.unit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ))}

      <Card>
        <div className="flex flex-col gap-4">
          <TextInput aria-label="Примітка до інвентаризації" placeholder="Примітка (необов'язково)" maxLength={MAX_NOTE_LENGTH} {...register("note")} />
          <MutationError error={mutation.error} />
          <Button type="submit" icon="check" loading={mutation.isPending} className="w-fit">
            Завершити інвентаризацію
          </Button>
          <p className="text-xs text-ink-500">
            Розбіжності рахуються від залишків на момент відкриття листа, тож продажі під час підрахунку не загубляться. Усі розбіжності потраплять у журнал одним документом коригування.
          </p>
        </div>
      </Card>
    </form>
  );
}
