"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StoreButton } from "@/components/storefront/button";

export type CatalogFields = { q: string; type: string; category: string; minPrice: string; maxPrice: string };

const inputClass = "mt-1 block h-11 w-full rounded-md border border-border bg-white px-3 font-normal";

export function CatalogFilterPanel({ fields }: { fields: CatalogFields }) {
  const router = useRouter();
  const [min, setMin] = useState(fields.minPrice);
  const [max, setMax] = useState(fields.maxPrice);
  const [type, setType] = useState(fields.type);
  const inverted = min !== "" && max !== "" && Number(min) > Number(max);

  return (
    <form action="/products" role="search" aria-label="Bộ lọc sản phẩm"
      className="grid content-start gap-4 rounded-lg border border-border p-5 text-sm font-medium"
      onSubmit={(event) => {
        event.preventDefault();
        if (inverted) return;
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
          const trimmed = String(value).trim();
          if (trimmed) params.set(key, trimmed);
        }
        router.push(params.size ? `/products?${params}` : "/products");
      }}>
      <h2 className="text-lg font-bold">Bộ lọc</h2>
      <label>Tên sản phẩm
        <input className={inputClass} type="search" name="q" defaultValue={fields.q} maxLength={100} placeholder="Tìm theo tên" />
      </label>
      <label>Loại sản phẩm
        <select className={inputClass} name="type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">Tất cả</option><option value="bike">Xe đạp</option><option value="part">Phụ kiện</option>
        </select>
      </label>
      {fields.category && type === fields.type && (
        <input type="hidden" name="category" value={fields.category} />
      )}
      <label>Giá từ (₫)
        <input className={inputClass} name="minPrice" type="number" min="0" step="1" value={min} onChange={(e) => setMin(e.target.value)} />
      </label>
      <label>Giá đến (₫)
        <input className={inputClass} name="maxPrice" type="number" min="0" step="1" value={max}
          aria-invalid={inverted} aria-describedby={inverted ? "price-error" : undefined} onChange={(e) => setMax(e.target.value)} />
      </label>
      {inverted && <p id="price-error" role="alert" className="text-danger-600">Giá đến phải lớn hơn hoặc bằng giá từ.</p>}
      <StoreButton type="submit" disabled={inverted}>Áp dụng bộ lọc</StoreButton>
      <Link className="inline-flex min-h-11 items-center justify-center underline" href="/products">Xóa bộ lọc</Link>
    </form>
  );
}
