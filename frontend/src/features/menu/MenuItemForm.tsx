import { useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { MenuItem, Product } from "../../shared/domain";
import { formatMoney, formatPercent } from "../../shared/lib/format";
import { arrayErrorMessage, hasUniqueProducts, moneyField, numberInput, quantityField, requiredText } from "../../shared/lib/formFields";
import { fromRecipeAmount, recipeUnitLabels, toRecipeAmount } from "../../shared/lib/units";
import { Alert, Badge, Button, Card, Checkbox, Field, LineItemRow, MutationError, SelectInput, StatTile, TextInput } from "../../shared/ui";
import { indexProducts, toProductOptions } from "../products";
import { createMenuItem, updateMenuItem, useMenu } from "./api";
import type { MenuItemInput, RecipeLineInput } from "./api";
import { foodCostPercent, foodCostTone, TARGET_FOOD_COST_PERCENT } from "./foodCost";

const MAX_NAME_LENGTH = 80;
const menuCategoryFilters = { include_inactive: true };

const menuItemSchema = z.object({
  name: requiredText("Вкажіть назву").max(MAX_NAME_LENGTH, "Назва задовга"),
  category: requiredText("Вкажіть категорію"),
  price: moneyField,
  is_active: z.boolean(),
  recipe: z
    .array(z.object({ product_id: requiredText("Оберіть інгредієнт"), amount: quantityField.int("Вкажіть ціле число") }))
    .min(1, "Додайте хоча б один інгредієнт")
    .refine(hasUniqueProducts, "Інгредієнт у техкарті не може повторюватись"),
});

type MenuItemValues = z.infer<typeof menuItemSchema>;

export interface MenuItemFormProps {
  item?: MenuItem;
  products: Product[];
}

function toDefaults(item?: MenuItem): DefaultValues<MenuItemValues> {
  if (!item) {
    return { name: "", category: "", is_active: true, recipe: [{ product_id: "" }] };
  }
  return {
    name: item.name,
    category: item.category,
    price: item.price,
    is_active: item.is_active,
    recipe: item.recipe.map((line) => ({
      product_id: line.product_id,
      amount: toRecipeAmount(line.quantity, line.product.unit),
    })),
  };
}

function toRecipeInput(recipe: MenuItemValues["recipe"], productsById: Map<string, Product>): RecipeLineInput[] {
  return recipe.flatMap((line) => {
    const product = productsById.get(line.product_id);
    return product ? [{ product_id: line.product_id, quantity: fromRecipeAmount(line.amount, product.unit) }] : [];
  });
}

export function MenuItemForm({ item, products }: MenuItemFormProps) {
  const navigate = useNavigate();
  const menuQuery = useMenu(menuCategoryFilters);
  const productsById = useMemo(() => indexProducts(products), [products]);
  const productOptions = useMemo(() => {
    const usedIds = new Set(item?.recipe.map((line) => line.product_id));
    const selectable = products.filter((product) => product.is_active || usedIds.has(product.id));
    return toProductOptions(selectable);
  }, [products, item]);
  const categories = useMemo(() => [...new Set((menuQuery.data ?? []).map((menuItem) => menuItem.category))], [menuQuery.data]);

  const mutation = useRefreshingMutation((input: MenuItemInput) => (item ? updateMenuItem(item.id, input) : createMenuItem(input)));

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, dirtyFields },
  } = useForm<MenuItemValues>({ resolver: zodResolver(menuItemSchema), defaultValues: toDefaults(item), mode: "onTouched" });
  const { fields, append, remove } = useFieldArray({ control, name: "recipe" });
  const recipe = useWatch({ control, name: "recipe" });
  const price = useWatch({ control, name: "price" });
  const recipeError = arrayErrorMessage(errors.recipe);

  const lineCosts = (recipe ?? []).map((line) => {
    const product = productsById.get(line.product_id);
    const amount = Number.isFinite(line.amount) ? line.amount : 0;
    return product ? fromRecipeAmount(amount, product.unit) * product.purchase_price : 0;
  });
  const cost = lineCosts.reduce((sum, lineCost) => sum + lineCost, 0);
  const safePrice = Number.isFinite(price) ? price : 0;
  const foodCost = foodCostPercent(cost, safePrice);

  const onSubmit = handleSubmit((values) => {
    const input = {
      name: values.name,
      category: values.category,
      price: values.price,
      is_active: values.is_active,
      recipe: item && !dirtyFields.recipe ? undefined : toRecipeInput(values.recipe, productsById),
    };
    mutation.mutate(input, { onSuccess: () => navigate("/menu") });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Card title="Напій">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Назва" htmlFor="name" required error={errors.name?.message}>
            <TextInput id="name" invalid={Boolean(errors.name)} {...register("name")} />
          </Field>
          <Field label="Категорія" htmlFor="category" required error={errors.category?.message}>
            <TextInput id="category" list="menu-categories" invalid={Boolean(errors.category)} {...register("category")} />
            <datalist id="menu-categories">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </Field>
          <Field label="Ціна продажу, грн" htmlFor="price" required error={errors.price?.message}>
            <TextInput id="price" type="number" step="0.01" min="0" invalid={Boolean(errors.price)} {...register("price", numberInput)} />
          </Field>
        </div>
        <Checkbox className="mt-4" label="Показувати в меню" hint="Прихований напій не можна продати, але техкарта зберігається" {...register("is_active")} />
      </Card>

      <Card title="Техкарта" description="Кількість на одну порцію: тверді інгредієнти в грамах, рідини в мілілітрах, упаковка в штуках">
        <div className="flex flex-col gap-3">
          {fields.map((field, index) => {
            const product = productsById.get(recipe?.[index]?.product_id ?? "");
            const lineErrors = errors.recipe?.[index];
            return (
              <LineItemRow
                key={field.id}
                className="sm:grid-cols-[1fr_10rem_8rem_auto]"
                onRemove={() => remove(index)}
                removeLabel="Прибрати інгредієнт"
                removeDisabledReason={fields.length === 1 ? "Техкарта не може бути порожньою" : null}
              >
                <Field label="Інгредієнт" htmlFor={`recipe-${index}-product`} error={lineErrors?.product_id?.message}>
                  <SelectInput
                    id={`recipe-${index}-product`}
                    placeholder="Оберіть інгредієнт"
                    options={productOptions}
                    invalid={Boolean(lineErrors?.product_id)}
                    {...register(`recipe.${index}.product_id`)}
                  />
                </Field>
                <Field
                  label={`На порцію${product ? `, ${recipeUnitLabels[product.unit]}` : ""}`}
                  htmlFor={`recipe-${index}-amount`}
                  error={lineErrors?.amount?.message}
                >
                  <TextInput
                    id={`recipe-${index}-amount`}
                    type="number"
                    step="1"
                    min="1"
                    invalid={Boolean(lineErrors?.amount)}
                    {...register(`recipe.${index}.amount`, numberInput)}
                  />
                </Field>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink-700">Вартість</span>
                  <span className="flex h-10 items-center text-sm tabular-nums">{formatMoney(lineCosts[index] ?? 0)}</span>
                </div>
              </LineItemRow>
            );
          })}
          {recipeError && <Alert tone="danger">{recipeError}</Alert>}
          <Button variant="secondary" icon="plus" className="w-fit" onClick={() => append({ product_id: "", amount: Number.NaN })}>
            Додати інгредієнт
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Собівартість порції" value={formatMoney(cost)} />
        <StatTile label="Маржа" value={formatMoney(safePrice - cost)} />
        <StatTile
          label="Фудкост"
          value={<Badge tone={foodCostTone(foodCost)}>{formatPercent(foodCost)}</Badge>}
          hint={`Ціль для чайного бару - до ${TARGET_FOOD_COST_PERCENT}%`}
        />
      </div>

      <MutationError error={mutation.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={mutation.isPending}>
          {item ? "Зберегти техкарту" : "Додати напій"}
        </Button>
        <Button variant="ghost" onClick={() => navigate("/menu")}>
          Скасувати
        </Button>
      </div>
    </form>
  );
}
