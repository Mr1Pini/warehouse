import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../shared/api/http";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Sale } from "../../shared/domain";
import { useDebouncedValue } from "../../shared/hooks/useDebouncedValue";
import { formatMoney, formatQuantity, shortId } from "../../shared/lib/format";
import { Alert, Button, Card, MutationError, PageHeader, QueryView, TextInput } from "../../shared/ui";
import { useMenu } from "../menu";
import { createSale, useSalePreview } from "./api";
import type { SaleLineInput } from "./api";
import { MenuPicker } from "./MenuPicker";
import { SaleCart } from "./SaleCart";

const MAX_NOTE_LENGTH = 200;

interface SaleState {
  isEmpty: boolean;
  hasPreviewError: boolean;
  isPreviewCurrent: boolean;
  hasShortages: boolean;
}

function saleBlockReason(state: SaleState): string | null {
  if (state.isEmpty) {
    return "Додайте хоча б один напій";
  }
  if (state.hasPreviewError) {
    return "Не вдалося перевірити залишки";
  }
  if (!state.isPreviewCurrent) {
    return "Перевіряємо залишки...";
  }
  if (state.hasShortages) {
    return "Не вистачає інгредієнтів для цього чека";
  }
  return null;
}

export function NewSalePage() {
  const menuQuery = useMenu();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const mutation = useRefreshingMutation(createSale);

  const lines = useMemo<SaleLineInput[]>(
    () => Object.entries(cart).map(([menu_item_id, quantity]) => ({ menu_item_id, quantity })),
    [cart],
  );
  const debouncedLines = useDebouncedValue(lines);
  const previewQuery = useSalePreview(debouncedLines);

  const cartLines = useMemo(() => {
    const itemsById = new Map((menuQuery.data ?? []).map((item) => [item.id, item]));
    return lines.flatMap((line) => {
      const item = itemsById.get(line.menu_item_id);
      return item ? [{ item, quantity: line.quantity }] : [];
    });
  }, [lines, menuQuery.data]);

  const addItem = useCallback((menuItemId: string) => {
    setLastSale(null);
    setCart((current) => ({ ...current, [menuItemId]: (current[menuItemId] ?? 0) + 1 }));
  }, []);

  const changeQuantity = useCallback((menuItemId: string, quantity: number) => {
    setCart((current) => {
      const { [menuItemId]: _removed, ...rest } = current;
      return quantity > 0 ? { ...rest, [menuItemId]: quantity } : rest;
    });
  }, []);

  const total = cartLines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
  const isPreviewSettled = debouncedLines === lines;
  const isPreviewCurrent = isPreviewSettled && Boolean(previewQuery.data);
  const previewError = isPreviewSettled && previewQuery.isError ? getErrorMessage(previewQuery.error) : null;
  const shortages = previewQuery.data?.ingredients.filter((ingredient) => !ingredient.enough) ?? [];

  const disabledReason = saleBlockReason({
    isEmpty: lines.length === 0,
    hasPreviewError: Boolean(previewError),
    isPreviewCurrent,
    hasShortages: shortages.length > 0,
  });

  const submit = () => {
    mutation.mutate(
      { items: lines, note: note.trim() || undefined },
      {
        onSuccess: (sale) => {
          setLastSale(sale);
          setCart({});
          setNote("");
        },
      },
    );
  };

  return (
    <>
      <PageHeader title="Продаж" description="Кожен проданий напій списує інгредієнти за техкартою автоматично" />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <Card title="Меню">
          <QueryView query={menuQuery}>{(items) => <MenuPicker items={items} cart={cart} onAdd={addItem} />}</QueryView>
        </Card>

        <div className="flex flex-col gap-4 lg:sticky lg:top-20">
          {lastSale && (
            <Alert tone="success" title="Продаж проведено">
              Чек на {formatMoney(lastSale.revenue)}.{" "}
              <Link to={`/sales/${lastSale.id}`} className="font-medium underline">
                Відкрити {shortId(lastSale.id)}
              </Link>
            </Alert>
          )}
          <Card title="Чек">
            <div className="flex flex-col gap-4">
              <SaleCart lines={cartLines} onChange={changeQuantity} />
              {previewError && (
                <Alert tone="danger" title="Не вдалося перевірити залишки">
                  <p>{previewError}</p>
                  <Button variant="secondary" size="sm" className="mt-2" onClick={() => void previewQuery.refetch()}>
                    Перевірити ще раз
                  </Button>
                </Alert>
              )}
              {shortages.length > 0 && (
                <Alert tone="danger" title="Не вистачає інгредієнтів">
                  <ul>
                    {shortages.map((ingredient) => (
                      <li key={ingredient.product_id}>
                        {ingredient.name}: потрібно {formatQuantity(ingredient.required, ingredient.unit)}, є{" "}
                        {formatQuantity(ingredient.available, ingredient.unit)}
                      </li>
                    ))}
                  </ul>
                </Alert>
              )}
              <TextInput aria-label="Примітка до продажу" placeholder="Примітка (необов'язково)" value={note} maxLength={MAX_NOTE_LENGTH} onChange={(event) => setNote(event.target.value)} />
              <div className="flex items-center justify-between border-t border-ink-100 pt-3">
                <span className="text-sm text-ink-600">Разом</span>
                <span className="text-xl font-semibold tabular-nums">{formatMoney(total)}</span>
              </div>
              <MutationError error={mutation.error} />
              <Button fullWidth loading={mutation.isPending} disabledReason={disabledReason} onClick={submit}>
                Провести продаж
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
