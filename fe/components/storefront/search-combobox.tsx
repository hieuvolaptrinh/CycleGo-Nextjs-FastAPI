"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bike, Package } from "lucide-react";
import { cn } from "cn";
import { apiRequest } from "@/lib/api/client";
import { formatMoney } from "@/lib/format";
import { suggestionPath } from "@/lib/storefront/catalog-search";
import type { StoreProductCardModel } from "./product-card";

type Suggestions = { items: StoreProductCardModel[]; total: number };

/**
 * Text input with product suggestions. Place it in a `relative` form: Enter submits that
 * form, and picking a suggestion opens the product. `filters` limits the suggestions.
 */
export function SearchCombobox({ value, onChange, onPick, filters = "", label, placeholder, className }: {
  value: string;
  onChange: (value: string) => void;
  onPick?: () => void;
  filters?: string;
  label: string;
  placeholder: string;
  className?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState<Suggestions>();
  const text = value.trim();
  const path = text.length >= 2 ? suggestionPath(text, filters) : "";

  useEffect(() => {
    if (!open || !path) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const next = await apiRequest<Suggestions>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setResult(next);
        setActive(-1);
      } catch {
        // Suggestions are optional. The search itself still works.
        if (!controller.signal.aborted) setResult(undefined);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, path]);

  const items = result?.items ?? [];
  const shown = open && !!path && !!result;

  function pick(product: StoreProductCardModel) {
    setOpen(false);
    setActive(-1);
    onPick?.();
    router.push(`/products/${product.slug}?variant_id=${product.matched_variant_id}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and arrows belong to the Vietnamese input method while it is composing.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && shown) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Enter") {
      if (shown && items[active]) {
        event.preventDefault();
        pick(items[active]);
      }
      setOpen(false);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length > 0) {
      event.preventDefault();
      if (!shown) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // -1 is the text field itself.
      setActive((active + 1 + step + items.length + 1) % (items.length + 1) - 1);
    }
  }

  return (
    <>
      <input type="text" name="q" role="combobox" enterKeyHint="search" autoComplete="off" maxLength={100}
        aria-label={label} aria-expanded={shown} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={placeholder} value={value} className={className}
        onChange={(event) => { onChange(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
      {shown && (
        // Keep focus in the input, so a click lands before the list closes.
        <div onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-[12px] border border-neutral-200 bg-white text-navy-900 shadow-lg">
          <ul id={listId} role="listbox" aria-label="Sản phẩm gợi ý">
            {items.map((product, index) => {
              const Icon = product.product_type === "bicycle" ? Bike : Package;
              return (
                <li key={product.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}
                  onMouseEnter={() => setActive(index)} onClick={() => pick(product)}
                  className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", index === active && "bg-brand-50")}>
                  <span className="grid h-10 w-15 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-[#fbf8f5]">
                    {product.image_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={product.image_url} alt="" className="size-full object-contain" />
                      : <Icon aria-hidden="true" className="size-5 text-neutral-400" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{product.name}</span>
                    <span className="block truncate text-xs text-neutral-600">{product.category.name} · {formatMoney(product.min_price_minor, "VND")}</span>
                  </span>
                  {!product.in_stock && <span className="shrink-0 text-xs text-neutral-600">Hết hàng</span>}
                </li>
              );
            })}
          </ul>
          {items.length > 0 ? (
            // Submit before closing: closing removes this button from the form.
            <button type="button" onClick={(event) => { event.currentTarget.form?.requestSubmit(); setOpen(false); }}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 border-t border-neutral-200 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Xem tất cả {result.total} kết quả <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          ) : (
            <p role="status" className="px-4 py-4 text-sm text-neutral-600">Không có sản phẩm phù hợp với “{text}”.</p>
          )}
        </div>
      )}
    </>
  );
}
