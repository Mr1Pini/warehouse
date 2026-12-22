import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { PurchaseOrder } from "../../shared/domain";
import { formatMoney, formatQuantity, toIsoDate } from "../../shared/lib/format";
import { countField, expiryDateField, moneyField, numberInput, omitEmptyExpiry, sumLineTotals } from "../../shared/lib/formFields";
import { quantityStep } from "../../shared/lib/units";
import {
  Alert,
  Button,
  Card,
  ErrorText,
  fieldErrorId,
  MutationError,
  TextInput,
  tableHeadCellClassName,
  tableHeadRowClassName,
  tableRowClassName,
  tableScrollClassName,
} from "../../shared/ui";
import { receiveOrder } from "./api";
import type { OrderLineInput } from "./api";

const receiveSchema = z.object({
  items: z.array(z.object({ product_id: z.string(), quantity: countField, price: moneyField, expires_on: expiryDateField })),
});

type ReceiveValues = z.infer<typeof receiveSchema>;

function toReceiveLines(values: ReceiveValues): OrderLineInput[] {
  return values.items.map((line) => omitEmptyExpiry(line));
}

export interface ReceiveFormProps {
  order: PurchaseOrder;
}

export function ReceiveForm({ order }: ReceiveFormProps) {
  const navigate = useNavigate();
  const mutation = useRefreshingMutation((values: ReceiveValues) => receiveOrder(order.id, toReceiveLines(values)));
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ReceiveValues>({
    resolver: zodResolver(receiveSchema),
    defaultValues: { items: order.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity, price: item.price, expires_on: "" })) },
  });
  const items = useWatch({ control, name: "items" });
  const today = toIsoDate(new Date());

  const total = sumLineTotals(items);
  const shortItems = order.items.filter((item, index) => (items?.[index]?.quantity ?? item.quantity) < item.quantity).length;

  const onSubmit = handleSubmit((values) => {
    mutation.mutate(values, { onSuccess: (transaction) => navigate(`/transactions/${transaction.id}`) });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card title="Прийом поставки" description="Звірте фактичну кількість, ціну і термін придатності з накладною. Недопоставка знизить рейтинг постачальника. Порожня дата - термін за налаштуванням інгредієнта" flush>
        <div className={tableScrollClassName}>
          <table className="w-full min-w-max text-sm">
            <caption className="sr-only">Прийом поставки</caption>
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={tableHeadCellClassName("left")}>Інгредієнт</th>
                <th scope="col" className={tableHeadCellClassName("right")}>Замовлено</th>
                <th scope="col" className={tableHeadCellClassName("left")}>Отримано</th>
                <th scope="col" className={tableHeadCellClassName("left")}>Ціна, грн</th>
                <th scope="col" className={tableHeadCellClassName("left")}>Придатний до</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, index) => {
                const quantityId = `receive-${index}-quantity`;
                const priceId = `receive-${index}-price`;
                const expiresId = `receive-${index}-expires`;
                const lineErrors = errors.items?.[index];
                const isShort = (items?.[index]?.quantity ?? item.quantity) < item.quantity;
                return (
                  <tr key={item.id} className={tableRowClassName(isShort ? "warning" : undefined)}>
                    <th scope="row" className="px-4 py-2 text-left font-medium">
                      <label htmlFor={quantityId}>{item.product.name}</label>
                    </th>
                    <td className="px-4 py-2 text-right tabular-nums">{formatQuantity(item.quantity, item.product.unit)}</td>
                    <td className="px-4 py-2">
                      <TextInput id={quantityId} type="number" min="0" step={quantityStep(item.product.unit)} invalid={Boolean(lineErrors?.quantity)} className="w-32" {...register(`items.${index}.quantity`, numberInput)} />
                      {lineErrors?.quantity && (
                        <ErrorText id={fieldErrorId(quantityId)} className="mt-1">
                          {lineErrors.quantity.message}
                        </ErrorText>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <TextInput id={priceId} aria-label={`Ціна: ${item.product.name}`} type="number" min="0" step="0.01" invalid={Boolean(lineErrors?.price)} className="w-32" {...register(`items.${index}.price`, numberInput)} />
                      {lineErrors?.price && (
                        <ErrorText id={fieldErrorId(priceId)} className="mt-1">
                          {lineErrors.price.message}
                        </ErrorText>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <TextInput id={expiresId} aria-label={`Придатний до: ${item.product.name}`} type="date" min={today} invalid={Boolean(lineErrors?.expires_on)} className="w-40" {...register(`items.${index}.expires_on`)} />
                      {lineErrors?.expires_on && (
                        <ErrorText id={fieldErrorId(expiresId)} className="mt-1">
                          {lineErrors.expires_on.message}
                        </ErrorText>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-ink-100 p-4 sm:p-5">
          {shortItems > 0 && <Alert tone="warning">Недопоставка за {shortItems} поз. буде зафіксована в документі приходу</Alert>}
          <MutationError error={mutation.error} />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-lg font-semibold">До оплати: {formatMoney(total)}</p>
            <Button type="submit" icon="check" loading={mutation.isPending}>
              Прийняти поставку
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}
