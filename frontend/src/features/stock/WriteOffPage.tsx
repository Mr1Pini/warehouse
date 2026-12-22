import { useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Product } from "../../shared/domain";
import { unitLabels } from "../../shared/domain";
import { formatMoney, formatQuantity } from "../../shared/lib/format";
import { arrayErrorMessage, hasUniqueProducts, numberInput, quantityField, requiredText } from "../../shared/lib/formFields";
import { quantityStep } from "../../shared/lib/units";
import { Alert, Button, Card, ErrorText, Field, fieldErrorId, LineItemRow, MutationError, PageHeader, SelectInput, TextInput } from "../../shared/ui";
import { indexProducts, ScanToAdd, toProductOptions, useProducts } from "../products";
import { createWriteOff, writeOffReasons } from "./api";

const OTHER_REASON = "other";
const MAX_REASON_LENGTH = 200;
const REASON_PRESET_ID = "reason_preset";

const writeOffSchema = z
  .object({
    reason_preset: requiredText("Оберіть причину"),
    reason_custom: z.string().trim().max(MAX_REASON_LENGTH, "Причина задовга"),
    items: z
      .array(z.object({ product_id: requiredText("Оберіть інгредієнт"), quantity: quantityField }))
      .min(1, "Додайте хоча б одну позицію")
      .refine(hasUniqueProducts, "Кожен інгредієнт має бути в документі лише один раз"),
  })
  .refine((values) => values.reason_preset !== OTHER_REASON || values.reason_custom.length > 0, {
    message: "Опишіть причину списання",
    path: ["reason_custom"],
  });

type WriteOffValues = z.infer<typeof writeOffSchema>;

const emptyLine = { product_id: "", quantity: Number.NaN };

function submitBlockReason(hasExcess: boolean, lineCount: number): string | null {
  if (hasExcess) {
    return "Кількість у списанні більша за залишок";
  }
  if (lineCount === 0) {
    return "Додайте хоча б одну позицію";
  }
  return null;
}

export function WriteOffPage() {
  const navigate = useNavigate();
  const productsQuery = useProducts();
  const mutation = useRefreshingMutation(createWriteOff);
  const productsById = useMemo(() => indexProducts(productsQuery.data), [productsQuery.data]);
  const productOptions = useMemo(() => toProductOptions(productsQuery.data ?? []), [productsQuery.data]);

  const {
    register,
    control,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<WriteOffValues>({
    resolver: zodResolver(writeOffSchema),
    defaultValues: { reason_preset: "", reason_custom: "", items: [emptyLine] },
    mode: "onTouched",
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const reasonPreset = useWatch({ control, name: "reason_preset" });
  const itemsError = arrayErrorMessage(errors.items);

  const lines = (items ?? []).map((line) => {
    const product = productsById.get(line.product_id);
    const quantity = Number.isFinite(line.quantity) ? line.quantity : 0;
    return { product, quantity, exceeds: Boolean(product && quantity > product.quantity) };
  });
  const lossValue = lines.reduce((sum, line) => sum + (line.product ? line.quantity * line.product.purchase_price : 0), 0);
  const hasExcess = lines.some((line) => line.exceeds);

  const addProduct = (product: Product) => {
    const current = getValues("items");
    if (current.some((line) => line.product_id === product.id)) {
      return;
    }
    const emptyIndex = current.findIndex((line) => !line.product_id);
    if (emptyIndex >= 0) {
      remove(emptyIndex);
    }
    append({ product_id: product.id, quantity: Number.NaN });
  };

  const onSubmit = handleSubmit((values) => {
    const reason = values.reason_preset === OTHER_REASON ? values.reason_custom : values.reason_preset;
    mutation.mutate({ reason, items: values.items }, { onSuccess: (transaction) => navigate(`/transactions/${transaction.id}`) });
  });

  return (
    <>
      <PageHeader title="Списання" description="Зіпсовані, прострочені або розлиті інгредієнти. Усі списання потрапляють у звіт про втрати" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <Card title="Причина">
          <fieldset className="flex flex-col gap-2" aria-describedby={errors.reason_preset ? fieldErrorId(REASON_PRESET_ID) : undefined}>
            <legend className="sr-only">Причина списання</legend>
            {[...writeOffReasons, OTHER_REASON].map((reason) => (
              <label key={reason} className="flex cursor-pointer items-center gap-3 text-sm">
                <input type="radio" value={reason} className="h-4 w-4 accent-accent" {...register("reason_preset")} />
                {reason === OTHER_REASON ? "Інша причина" : reason}
              </label>
            ))}
            {errors.reason_preset && <ErrorText id={fieldErrorId(REASON_PRESET_ID)}>{errors.reason_preset.message}</ErrorText>}
          </fieldset>
          {reasonPreset === OTHER_REASON && (
            <Field label="Опишіть причину" htmlFor="reason_custom" required error={errors.reason_custom?.message} className="mt-4 max-w-md">
              <TextInput id="reason_custom" invalid={Boolean(errors.reason_custom)} {...register("reason_custom")} />
            </Field>
          )}
        </Card>

        <Card title="Позиції">
          <div className="flex flex-col gap-3">
            <ScanToAdd onProduct={addProduct} />
            {fields.map((field, index) => {
              const { product, exceeds } = lines[index] ?? {};
              const lineErrors = errors.items?.[index];
              const quantityError =
                lineErrors?.quantity?.message ?? (exceeds && product ? `На складі лише ${formatQuantity(product.quantity, product.unit)}` : undefined);
              return (
                <LineItemRow key={field.id} className="sm:grid-cols-[1fr_10rem_auto]" onRemove={() => remove(index)}>
                  <Field label="Інгредієнт" htmlFor={`items-${index}-product`} error={lineErrors?.product_id?.message}>
                    <SelectInput
                      id={`items-${index}-product`}
                      placeholder="Оберіть інгредієнт"
                      options={productOptions}
                      invalid={Boolean(lineErrors?.product_id)}
                      {...register(`items.${index}.product_id`)}
                    />
                  </Field>
                  <Field label={`Кількість${product ? `, ${unitLabels[product.unit]}` : ""}`} htmlFor={`items-${index}-quantity`} error={quantityError}>
                    <TextInput
                      id={`items-${index}-quantity`}
                      type="number"
                      min="0"
                      step={product ? quantityStep(product.unit) : "any"}
                      invalid={Boolean(quantityError)}
                      {...register(`items.${index}.quantity`, numberInput)}
                    />
                  </Field>
                </LineItemRow>
              );
            })}
            {itemsError && <Alert tone="danger">{itemsError}</Alert>}
            <Button variant="secondary" icon="plus" className="w-fit" onClick={() => append(emptyLine)}>
              Додати позицію
            </Button>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-lg font-semibold">Сума втрат: {formatMoney(lossValue)}</p>
          <Button type="submit" variant="danger" loading={mutation.isPending} disabledReason={submitBlockReason(hasExcess, fields.length)}>
            Списати
          </Button>
        </div>
        <MutationError error={mutation.error} />
      </form>
    </>
  );
}
