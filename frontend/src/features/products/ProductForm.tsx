import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { UNITS, unitLabels, unitOptions } from "../../shared/domain";
import type { Product, Supplier } from "../../shared/domain";
import { countField, moneyField, numberInput, optionalBarcodeField, optionalNumberInput, requiredText, shelfLifeField } from "../../shared/lib/formFields";
import { quantityStep } from "../../shared/lib/units";
import { Button, Card, Checkbox, Field, MutationError, SegmentedControl, SelectInput, TextInput } from "../../shared/ui";
import { toSupplierOptions } from "../suppliers";
import { createProduct, updateProduct, useCategories } from "./api";
import type { ProductInput } from "./api";

const MAX_SKU_LENGTH = 40;

const productSchema = z
  .object({
    sku: requiredText("Вкажіть артикул").max(MAX_SKU_LENGTH, "Артикул задовгий"),
    barcode: optionalBarcodeField,
    name: requiredText("Вкажіть назву"),
    category: requiredText("Вкажіть категорію"),
    unit: z.enum(UNITS),
    purchase_price: moneyField,
    min_threshold: countField,
    par_level: countField,
    shelf_life_days: shelfLifeField,
    supplier_id: z.string(),
    is_active: z.boolean(),
  })
  .refine((values) => values.par_level >= values.min_threshold, {
    message: "Норма запасу не може бути меншою за поріг дефіциту",
    path: ["par_level"],
  });

type ProductValues = z.infer<typeof productSchema>;

export interface ProductFormProps {
  product?: Product;
  suppliers: Supplier[];
}

function toDefaults(product?: Product): DefaultValues<ProductValues> {
  if (!product) {
    return { barcode: "", unit: "KG", shelf_life_days: null, supplier_id: "", is_active: true };
  }
  return {
    sku: product.sku,
    barcode: product.barcode ?? "",
    name: product.name,
    category: product.category,
    unit: product.unit,
    purchase_price: product.purchase_price,
    min_threshold: product.min_threshold,
    par_level: product.par_level,
    shelf_life_days: product.shelf_life_days,
    supplier_id: product.supplier_id ?? "",
    is_active: product.is_active,
  };
}

function toInput({ is_active, ...values }: ProductValues, isEditing: boolean): ProductInput {
  const input = { ...values, barcode: values.barcode || null, supplier_id: values.supplier_id || null };
  return isEditing ? { ...input, is_active } : input;
}

export function ProductForm({ product, suppliers }: ProductFormProps) {
  const navigate = useNavigate();
  const categoriesQuery = useCategories();
  const supplierOptions = useMemo(() => toSupplierOptions(suppliers), [suppliers]);
  const mutation = useRefreshingMutation((input: ProductInput) => (product ? updateProduct(product.id, input) : createProduct(input)));

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductValues>({ resolver: zodResolver(productSchema), defaultValues: toDefaults(product), mode: "onTouched" });

  const unit = useWatch({ control, name: "unit" });

  const onSubmit = handleSubmit((values) => {
    mutation.mutate(toInput(values, Boolean(product)), { onSuccess: () => navigate("/products") });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Card title="Основне">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Назва" htmlFor="name" required error={errors.name?.message}>
            <TextInput id="name" invalid={Boolean(errors.name)} {...register("name")} />
          </Field>
          <Field label="Категорія" htmlFor="category" required error={errors.category?.message}>
            <TextInput id="category" list="product-categories" invalid={Boolean(errors.category)} {...register("category")} />
            <datalist id="product-categories">
              {(categoriesQuery.data ?? []).map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </Field>
          <Field label="Артикул" htmlFor="sku" required error={errors.sku?.message}>
            <TextInput id="sku" invalid={Boolean(errors.sku)} {...register("sku")} />
          </Field>
          <Field label="Штрихкод (EAN)" htmlFor="barcode" error={errors.barcode?.message} hint="Для упаковки, сиропів і топінгів зі штрихкодом">
            <TextInput id="barcode" inputMode="numeric" invalid={Boolean(errors.barcode)} {...register("barcode")} />
          </Field>
          <Field label="Постачальник" htmlFor="supplier_id">
            <SelectInput id="supplier_id" placeholder="Без постачальника" options={supplierOptions} {...register("supplier_id")} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-700">Одиниця обліку</span>
            <Controller
              control={control}
              name="unit"
              render={({ field }) => <SegmentedControl label="Одиниця обліку" options={unitOptions} value={field.value} onChange={field.onChange} />}
            />
            {product && <span className="text-xs text-ink-500">Змінити одиницю можна лише поки інгредієнт не використовувався</span>}
          </div>
        </div>
      </Card>

      <Card title="Запас і ціна" description="Стан «дефіцит» вмикається на порозі, «дозамовити» - нижче норми запасу">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={`Ціна закупівлі, грн за ${unitLabels[unit]}`} htmlFor="purchase_price" required error={errors.purchase_price?.message}>
            <TextInput id="purchase_price" type="number" step="0.01" min="0" invalid={Boolean(errors.purchase_price)} {...register("purchase_price", numberInput)} />
          </Field>
          <Field label={`Поріг дефіциту, ${unitLabels[unit]}`} htmlFor="min_threshold" required error={errors.min_threshold?.message}>
            <TextInput id="min_threshold" type="number" step={quantityStep(unit)} min="0" invalid={Boolean(errors.min_threshold)} {...register("min_threshold", numberInput)} />
          </Field>
          <Field label={`Норма запасу, ${unitLabels[unit]}`} htmlFor="par_level" required error={errors.par_level?.message} hint="До цього рівня система пропонує дозамовлення">
            <TextInput id="par_level" type="number" step={quantityStep(unit)} min="0" invalid={Boolean(errors.par_level)} {...register("par_level", numberInput)} />
          </Field>
          <Field
            label="Термін придатності, днів"
            htmlFor="shelf_life_days"
            error={errors.shelf_life_days?.message}
            hint="Підставляється в прихід, якщо дату на упаковці не вказано. Порожньо - без терміну"
          >
            <TextInput
              id="shelf_life_days"
              type="number"
              step="1"
              min="1"
              invalid={Boolean(errors.shelf_life_days)}
              {...register("shelf_life_days", optionalNumberInput)}
            />
          </Field>
        </div>
        {product && (
          <Checkbox className="mt-4" label="Активний" hint="Неактивні інгредієнти приховані з продажу, приходу та інвентаризації" {...register("is_active")} />
        )}
      </Card>

      <MutationError error={mutation.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={mutation.isPending}>
          {product ? "Зберегти зміни" : "Створити інгредієнт"}
        </Button>
        <Button variant="ghost" onClick={() => navigate("/products")}>
          Скасувати
        </Button>
      </div>
    </form>
  );
}
