import { useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Product } from "../../shared/domain";
import { unitLabels } from "../../shared/domain";
import { formatMoney, toIsoDate } from "../../shared/lib/format";
import {
  arrayErrorMessage,
  countField,
  expiryDateField,
  hasUniqueProducts,
  moneyField,
  numberInput,
  omitEmptyExpiry,
  quantityField,
  requiredText,
  sumLineTotals,
} from "../../shared/lib/formFields";
import { quantityStep } from "../../shared/lib/units";
import { Alert, Button, Card, Field, LineItemRow, MutationError, PageHeader, SelectInput, TextInput } from "../../shared/ui";
import { indexProducts, ScanToAdd, toProductOptions, useProducts } from "../products";
import { toSupplierOptions, useSuppliers } from "../suppliers";
import { createIncoming } from "./api";
import type { IncomingInput } from "./api";

const incomingSchema = z.object({
  supplier_id: requiredText("Оберіть постачальника"),
  items: z
    .array(
      z.object({
        product_id: requiredText("Оберіть інгредієнт"),
        ordered_quantity: quantityField,
        quantity: countField,
        price: moneyField,
        expires_on: expiryDateField,
      }),
    )
    .min(1, "Додайте хоча б одну позицію")
    .refine(hasUniqueProducts, "Кожен інгредієнт має бути в документі лише один раз"),
});

type IncomingValues = z.infer<typeof incomingSchema>;

const emptyLine = { product_id: "", ordered_quantity: Number.NaN, quantity: Number.NaN, price: Number.NaN, expires_on: "" };

function toIncomingInput(values: IncomingValues): IncomingInput {
  return {
    supplier_id: values.supplier_id,
    items: values.items.map((line) => omitEmptyExpiry(line)),
  };
}

function shelfLifeHint(product: Product | undefined): string {
  return product?.shelf_life_days ? `Порожньо - ${product.shelf_life_days} дн. від сьогодні` : "Якщо є на упаковці";
}

export function IncomingPage() {
  const navigate = useNavigate();
  const productsQuery = useProducts();
  const suppliersQuery = useSuppliers();
  const mutation = useRefreshingMutation(createIncoming);
  const productsById = useMemo(() => indexProducts(productsQuery.data), [productsQuery.data]);
  const productOptions = useMemo(() => toProductOptions(productsQuery.data ?? []), [productsQuery.data]);
  const supplierOptions = useMemo(() => toSupplierOptions(suppliersQuery.data), [suppliersQuery.data]);
  const today = toIsoDate(new Date());

  const {
    register,
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<IncomingValues>({
    resolver: zodResolver(incomingSchema),
    defaultValues: { supplier_id: "", items: [] },
    mode: "onTouched",
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const total = sumLineTotals(items);
  const itemsError = arrayErrorMessage(errors.items);

  const addProduct = (product: Product) => {
    const isAlreadyAdded = getValues("items").some((line) => line.product_id === product.id);
    if (isAlreadyAdded) {
      return;
    }
    if (!getValues("supplier_id") && product.supplier_id) {
      setValue("supplier_id", product.supplier_id, { shouldValidate: true });
    }
    append({ ...emptyLine, product_id: product.id, price: product.purchase_price });
  };

  const onSubmit = handleSubmit((values) => {
    mutation.mutate(toIncomingInput(values), { onSuccess: (transaction) => navigate(`/transactions/${transaction.id}`) });
  });

  return (
    <>
      <PageHeader title="Прихід" description="Позапланова поставка. Ціна закупівлі інгредієнта оновиться до ціни з накладної" />
      <Alert tone="info">
        Поставку за замовленням краще приймати на сторінці{" "}
        <Link to="/orders" className="font-medium underline">
          замовлення
        </Link>
        : кількості підставляться самі, а рейтинг постачальника врахує недопоставку.
      </Alert>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <Card title="Накладна">
          <div className="flex flex-col gap-4">
            <Field label="Постачальник" htmlFor="supplier_id" required error={errors.supplier_id?.message} className="max-w-md">
              <SelectInput
                id="supplier_id"
                placeholder="Оберіть постачальника"
                options={supplierOptions}
                invalid={Boolean(errors.supplier_id)}
                {...register("supplier_id")}
              />
            </Field>
            <ScanToAdd onProduct={addProduct} />
          </div>
        </Card>

        <Card title="Позиції">
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => {
              const product = productsById.get(items?.[index]?.product_id ?? "");
              const unit = product ? unitLabels[product.unit] : "";
              const step = product ? quantityStep(product.unit) : "any";
              const lineErrors = errors.items?.[index];
              return (
                <LineItemRow key={field.id} className="sm:grid-cols-2 lg:grid-cols-[1fr_8rem_8rem_8rem_10rem_auto]" onRemove={() => remove(index)}>
                  <Field label="Інгредієнт" htmlFor={`items-${index}-product`} error={lineErrors?.product_id?.message}>
                    <SelectInput
                      id={`items-${index}-product`}
                      placeholder="Оберіть інгредієнт"
                      options={productOptions}
                      invalid={Boolean(lineErrors?.product_id)}
                      {...register(`items.${index}.product_id`, {
                        onChange: (event: { target: { value: string } }) => {
                          const selected = productsById.get(event.target.value);
                          if (selected) {
                            setValue(`items.${index}.price`, selected.purchase_price);
                          }
                        },
                      })}
                    />
                  </Field>
                  <Field label={`Замовлено ${unit}`} htmlFor={`items-${index}-ordered`} error={lineErrors?.ordered_quantity?.message}>
                    <TextInput id={`items-${index}-ordered`} type="number" min="0" step={step} invalid={Boolean(lineErrors?.ordered_quantity)} {...register(`items.${index}.ordered_quantity`, numberInput)} />
                  </Field>
                  <Field label={`Отримано ${unit}`} htmlFor={`items-${index}-quantity`} error={lineErrors?.quantity?.message}>
                    <TextInput id={`items-${index}-quantity`} type="number" min="0" step={step} invalid={Boolean(lineErrors?.quantity)} {...register(`items.${index}.quantity`, numberInput)} />
                  </Field>
                  <Field label={`Ціна за ${unit || "од."}`} htmlFor={`items-${index}-price`} error={lineErrors?.price?.message}>
                    <TextInput id={`items-${index}-price`} type="number" min="0" step="0.01" invalid={Boolean(lineErrors?.price)} {...register(`items.${index}.price`, numberInput)} />
                  </Field>
                  <Field label="Придатний до" htmlFor={`items-${index}-expires`} error={lineErrors?.expires_on?.message} hint={shelfLifeHint(product)}>
                    <TextInput id={`items-${index}-expires`} type="date" min={today} invalid={Boolean(lineErrors?.expires_on)} {...register(`items.${index}.expires_on`)} />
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
          <p className="text-lg font-semibold">Сума накладної: {formatMoney(total)}</p>
          <Button type="submit" icon="check" loading={mutation.isPending} disabledReason={fields.length === 0 ? "Додайте хоча б одну позицію" : null}>
            Провести прихід
          </Button>
        </div>
        <MutationError error={mutation.error} />
      </form>
    </>
  );
}
