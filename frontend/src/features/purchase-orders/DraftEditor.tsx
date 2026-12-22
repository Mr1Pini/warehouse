import { useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { latestMutationError } from "../../shared/api/latestMutationError";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Product, PurchaseOrder } from "../../shared/domain";
import { unitLabels } from "../../shared/domain";
import { formatMoney } from "../../shared/lib/format";
import { arrayErrorMessage, hasUniqueProducts, moneyField, numberInput, quantityField, requiredText, sumLineTotals } from "../../shared/lib/formFields";
import { quantityStep } from "../../shared/lib/units";
import { Alert, Button, Card, ConfirmButton, Field, LineItemRow, MutationError, SelectInput, TextInput } from "../../shared/ui";
import { indexProducts, toProductOptions } from "../products";
import { cancelOrder, sendOrder, updateOrder } from "./api";

const MAX_NOTE_LENGTH = 300;

const draftSchema = z.object({
  note: z.string().trim().max(MAX_NOTE_LENGTH, "Примітка задовга"),
  items: z
    .array(z.object({ product_id: requiredText("Оберіть інгредієнт"), quantity: quantityField, price: moneyField }))
    .min(1, "Замовлення має містити хоча б одну позицію")
    .refine(hasUniqueProducts, "Позиція не може повторюватись у замовленні"),
});

type DraftValues = z.infer<typeof draftSchema>;

const emptyLine = { product_id: "", quantity: Number.NaN, price: Number.NaN };

export interface DraftEditorProps {
  order: PurchaseOrder;
  products: Product[];
}

export function DraftEditor({ order, products }: DraftEditorProps) {
  const productsById = useMemo(() => indexProducts(products), [products]);
  const productOptions = useMemo(() => toProductOptions(products), [products]);
  const saving = useRefreshingMutation((values: DraftValues) => updateOrder(order.id, { note: values.note, items: values.items }));
  const sending = useRefreshingMutation(() => sendOrder(order.id));
  const cancelling = useRefreshingMutation(() => cancelOrder(order.id));
  const actionError = latestMutationError(saving, sending, cancelling);

  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<DraftValues>({
    resolver: zodResolver(draftSchema),
    defaultValues: {
      note: order.note ?? "",
      items: order.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity, price: item.price })),
    },
    mode: "onTouched",
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const total = sumLineTotals(items);
  const itemsError = arrayErrorMessage(errors.items);

  const onSave = handleSubmit((values) => {
    saving.mutate(values, { onSuccess: () => reset(values) });
  });

  return (
    <form onSubmit={onSave} noValidate className="flex flex-col gap-6">
      <Card title="Позиції чернетки" description="Перевірте кількості перед відправкою постачальнику">
        <div className="flex flex-col gap-3">
          {fields.map((field, index) => {
            const product = productsById.get(items?.[index]?.product_id ?? "");
            const lineErrors = errors.items?.[index];
            return (
              <LineItemRow key={field.id} className="sm:grid-cols-[1fr_9rem_9rem_auto]" onRemove={() => remove(index)}>
                <Field label="Інгредієнт" htmlFor={`items-${index}-product`} error={lineErrors?.product_id?.message}>
                  <SelectInput
                    id={`items-${index}-product`}
                    placeholder="Оберіть інгредієнт"
                    options={productOptions}
                    invalid={Boolean(lineErrors?.product_id)}
                    {...register(`items.${index}.product_id`)}
                  />
                </Field>
                <Field label={`Кількість${product ? `, ${unitLabels[product.unit]}` : ""}`} htmlFor={`items-${index}-quantity`} error={lineErrors?.quantity?.message}>
                  <TextInput
                    id={`items-${index}-quantity`}
                    type="number"
                    min="0"
                    step={product ? quantityStep(product.unit) : "any"}
                    invalid={Boolean(lineErrors?.quantity)}
                    {...register(`items.${index}.quantity`, numberInput)}
                  />
                </Field>
                <Field label="Ціна, грн" htmlFor={`items-${index}-price`} error={lineErrors?.price?.message}>
                  <TextInput id={`items-${index}-price`} type="number" min="0" step="0.01" invalid={Boolean(lineErrors?.price)} {...register(`items.${index}.price`, numberInput)} />
                </Field>
              </LineItemRow>
            );
          })}
          {itemsError && <Alert tone="danger">{itemsError}</Alert>}
          <Button variant="secondary" icon="plus" className="w-fit" onClick={() => append(emptyLine)}>
            Додати позицію
          </Button>
          <Field label="Примітка для постачальника" htmlFor="note" error={errors.note?.message} className="max-w-xl">
            <TextInput id="note" invalid={Boolean(errors.note)} {...register("note")} />
          </Field>
        </div>
      </Card>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="text-lg font-semibold">Сума: {formatMoney(total)}</p>
        <div className="flex flex-wrap items-start gap-3">
          <ConfirmButton variant="ghost" confirmLabel="Так, скасувати замовлення" loading={cancelling.isPending} onConfirm={() => cancelling.mutate(undefined)}>
            Скасувати замовлення
          </ConfirmButton>
          <Button type="submit" variant="secondary" loading={saving.isPending} disabledReason={isDirty ? null : "Змін немає"}>
            Зберегти
          </Button>
          <Button icon="check" loading={sending.isPending} disabledReason={isDirty ? "Спершу збережіть зміни" : null} onClick={() => sending.mutate(undefined)}>
            Надіслати постачальнику
          </Button>
        </div>
      </div>
      <MutationError error={actionError} />
    </form>
  );
}
