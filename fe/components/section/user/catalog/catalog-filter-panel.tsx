"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { cn } from "cn";

export type FilterOption = { label: string; count?: number; href: string; active: boolean };
export type FilterSection = { title: string; options: FilterOption[]; open?: boolean };

const PRICE_MAX = 50_000_000;
const PRICE_STEP = 500_000;
const thumb =
  "pointer-events-none absolute inset-0 size-full appearance-none bg-transparent outline-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-navy-900 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-navy-900 focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-brand-200";

function Section({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group/section border-b border-neutral-200 py-4 first:pt-0">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm leading-5 text-navy-900 uppercase [&::-webkit-details-marker]:hidden">
        {title}
        <Plus aria-hidden="true" className="size-4 group-open/section:hidden" />
        <Minus aria-hidden="true" className="hidden size-4 group-open/section:block" />
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

function PriceFilter({ query, minPrice, maxPrice }: { query: string; minPrice: string; maxPrice: string }) {
  const router = useRouter();
  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);
  const low = Math.min(Number(min) || 0, PRICE_MAX);
  const high = max === "" ? PRICE_MAX : Math.min(Number(max), PRICE_MAX);
  const inverted = max !== "" && Number(min) > Number(max);

  function apply() {
    if (inverted || (min === minPrice && max === maxPrice)) return;
    const params = new URLSearchParams(query);
    for (const [key, value] of [["minPrice", min], ["maxPrice", max]]) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`/products?${params}`, { scroll: false });
  }
  const field = (label: string, value: string, fallback: number, update: (value: string) => void) => (
    <input aria-label={label} aria-invalid={inverted} inputMode="numeric"
      value={value === "" ? "" : Number(value).toLocaleString("vi-VN")}
      placeholder={fallback.toLocaleString("vi-VN")}
      onChange={(event) => update(event.target.value.replace(/\D/g, "").slice(0, 12))}
      onBlur={apply}
      className="h-12 w-full min-w-0 rounded-[8px] border border-neutral-400 px-1 text-center text-[13px] text-navy-900 tabular-nums outline-none placeholder:text-navy-900 focus:border-navy-900" />
  );

  return (
    <form onSubmit={(event) => { event.preventDefault(); apply(); }}>
      <div className="relative h-4">
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-neutral-200" />
        <div className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-navy-900"
          style={{ left: `${(low / PRICE_MAX) * 100}%`, right: `${100 - (high / PRICE_MAX) * 100}%` }} />
        <input type="range" aria-label="Kéo giá từ" min={0} max={PRICE_MAX} step={PRICE_STEP} value={low} className={cn(thumb, low > PRICE_MAX / 2 && "z-10")}
          onChange={(event) => { const value = Math.min(Number(event.target.value), high); setMin(value ? String(value) : ""); }}
          onPointerUp={apply} onKeyUp={apply} />
        <input type="range" aria-label="Kéo giá đến" min={0} max={PRICE_MAX} step={PRICE_STEP} value={high} className={thumb}
          onChange={(event) => { const value = Math.max(Number(event.target.value), low); setMax(value < PRICE_MAX ? String(value) : ""); }}
          onPointerUp={apply} onKeyUp={apply} />
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm text-neutral-600">
        {field("Giá từ (₫)", min, 0, setMin)}
        <span>đến</span>
        {field("Giá đến (₫)", max, PRICE_MAX, setMax)}
      </div>
      {inverted && <p role="alert" className="mt-2 text-xs text-danger-600">Giá đến phải lớn hơn hoặc bằng giá từ.</p>}
      <button type="submit" className="sr-only">Áp dụng khoảng giá</button>
    </form>
  );
}

const OPTION_LIMIT = 5;

function OptionList({ options }: { options: FilterOption[] }) {
  const [expanded, setExpanded] = useState(false);
  // A selected option stays visible even when it is past the limit.
  const visible = expanded ? options : options.filter(({ active }, index) => index < OPTION_LIMIT || active);
  const hidden = options.length - visible.length;
  return (
    <>
      <ul>
        {visible.map(({ label, count, href, active }) => (
          <li key={label}>
            <Link href={href} scroll={false} aria-current={active ? "true" : undefined}
              className="group/option flex min-h-9 items-center gap-2 text-base text-navy-900">
              <span aria-hidden="true" className={cn(
                "grid size-5 shrink-0 place-items-center rounded-[4px] border",
                active ? "border-navy-900 bg-navy-900 text-white" : "border-neutral-400 group-hover/option:border-navy-900",
              )}>
                {active && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              {label}
              {count !== undefined && <span className="text-neutral-600">{count}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {(hidden > 0 || expanded) && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="mt-1 min-h-9 cursor-pointer text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
          {expanded ? "Thu gọn" : `Xem thêm ${hidden}+`}
        </button>
      )}
    </>
  );
}

export function CatalogFilterPanel({ sections, price }: {
  sections: FilterSection[];
  price: { query: string; minPrice: string; maxPrice: string };
}) {
  const [shown, setShown] = useState(false);
  return (
    <aside aria-label="Bộ lọc sản phẩm">
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)}
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-navy-900 text-sm font-semibold text-navy-900 lg:hidden">
        <SlidersHorizontal aria-hidden="true" className="size-4" /> {shown ? "Ẩn bộ lọc" : "Bộ lọc"}
      </button>
      <div className={cn("mt-6 lg:mt-0 lg:block", !shown && "hidden")}>
        <Section title="Khoảng giá" open>
          <PriceFilter key={`${price.minPrice}-${price.maxPrice}`} {...price} />
        </Section>
        {sections.map(({ title, options, open }) => (
          <Section key={title} title={title} open={open}>
            <OptionList options={options} />
          </Section>
        ))}
      </div>
    </aside>
  );
}
