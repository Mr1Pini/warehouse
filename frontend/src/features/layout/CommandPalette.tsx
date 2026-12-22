import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { StockStatusBadge } from "../../shared/domain";
import { cx } from "../../shared/lib/cx";
import { Icon } from "../../shared/ui";
import { useProducts } from "../products";
import { useSuppliers } from "../suppliers";
import { filterSections, pageItems, productItems, supplierItems } from "./commandItems";
import type { CommandItem, CommandSection } from "./commandItems";
import { useVisibleNavigation } from "./useVisibleNavigation";

export interface CommandPaletteProps {
  onClose: () => void;
}

const stepByKey: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

export function CommandPalette({ onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const listboxId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const groups = useVisibleNavigation();
  const { data: products = [], isLoading: isLoadingProducts } = useProducts();
  const { data: suppliers = [] } = useSuppliers();

  const sections = useMemo<CommandSection[]>(() => {
    const pages: CommandSection = { title: "Розділи", items: pageItems(groups) };
    if (!query.trim()) {
      return [pages];
    }
    return filterSections(
      [
        { title: "Інгредієнти", items: productItems(products) },
        pages,
        { title: "Постачальники", items: supplierItems(suppliers) },
      ],
      query,
    );
  }, [groups, products, suppliers, query]);

  const items = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const activeItem = items[Math.min(activeIndex, items.length - 1)];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const open = (item: CommandItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = stepByKey[event.key];
    if (step && items.length > 0) {
      event.preventDefault();
      setActiveIndex((current) => (Math.min(current, items.length - 1) + step + items.length) % items.length);
      return;
    }
    if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      open(activeItem);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Швидкий пошук"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="glass m-0 mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-cup p-0 text-ink-900 backdrop:bg-tapioca/40 motion-safe:animate-pour"
    >
      <div className="flex items-center gap-3 border-b border-ink-200/70 px-4">
        <span className="text-ink-500">
          <Icon name="search" size={20} />
        </span>
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listboxId}
          aria-activedescendant={activeItem?.id}
          aria-autocomplete="list"
          aria-label="Що знайти"
          placeholder="Молоко, 4820001008883, постачальник..."
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="h-14 flex-1 bg-transparent text-base text-ink-900 outline-none placeholder:text-ink-400"
        />
        <kbd className="rounded-md border border-ink-200 bg-white/70 px-1.5 text-xs text-ink-600">Esc</kbd>
      </div>

      <div id={listboxId} role="listbox" aria-label="Результати" className="max-h-[60vh] overflow-y-auto p-2">
        {items.length === 0 && (
          <p role="status" className="px-3 py-8 text-center text-sm text-ink-500">
            {isLoadingProducts ? "Завантаження..." : "Нічого не знайдено. Спробуйте назву, артикул або штрихкод"}
          </p>
        )}
        {sections.map((section) => (
          <div key={section.title} role="group" aria-label={section.title} className="flex flex-col gap-0.5 py-1">
            <p aria-hidden="true" className="px-3 pb-1 pt-2 text-xs font-medium text-ink-500">
              {section.title}
            </p>
            {section.items.map((item) => {
              const isActive = item.id === activeItem?.id;
              return (
                <div
                  key={item.id}
                  id={item.id}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => open(item)}
                  onMouseMove={() => !isActive && setActiveIndex(items.indexOf(item))}
                  className={cx(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5",
                    isActive ? "bg-tapioca text-sidebar-text" : "text-ink-900",
                  )}
                >
                  <span className={isActive ? "text-tiger-light" : "text-ink-500"}>
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{item.label}</span>
                    <span className={cx("truncate text-xs", isActive ? "text-sidebar-muted" : "text-ink-500")}>{item.hint}</span>
                  </span>
                  {item.product && <StockStatusBadge status={item.product.status} />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </dialog>
  );
}
