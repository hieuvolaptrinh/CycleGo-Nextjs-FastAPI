"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Price } from "@/components/storefront/price";
import type { StoreProductCardModel } from "@/components/storefront/product-card";

function illustrationFor(product: StoreProductCardModel) {
  const text = `${product.category.name} ${product.category.slug}`.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
  if (/dia hinh|mtb|mountain|trail/.test(text)) return "trail";
  if (/gravel|soi/.test(text)) return "gravel";
  return "road";
}

export function BikeShowcase({ products }: { products: StoreProductCardModel[] }) {
  const [index, setIndex] = useState(0);
  const pointer = useRef<number | null>(null);
  const selected = products[index] ?? products[0];
  if (!selected) return null;
  const move = (direction: number) => setIndex((current) => (current + direction + products.length) % products.length);
  const href = `/products/${selected.slug}?variant_id=${selected.matched_variant_id}`;
  const illustration = !selected.image_url;

  return (
    <div className="bike-showcase" role="region" aria-roledescription="carousel" aria-label="Xe đạp đang bán"
      tabIndex={0} onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); }
      }}>
      <div className="bike-showcase-info" aria-live="polite" aria-atomic="true">
        <p className="home-kicker">{selected.category.name} / {String(index + 1).padStart(2, "0")}</p>
        <h3>{selected.name}</h3>
        <p className="bike-showcase-brand">{selected.brand?.name ?? "CycleGo"}</p>
        <Price amount={selected.matched_final_price_minor ?? selected.min_price_minor} className="bike-showcase-price" />
        <p className="bike-showcase-stock"><span />{selected.in_stock ? "Có phiên bản còn hàng" : "Hiện đã hết hàng"}</p>
        <Link href={href} className="home-button home-button-dark">Xem chi tiết xe <span><ArrowUpRight aria-hidden="true" size={19} /></span></Link>
      </div>
      <div className="bike-showcase-stage" onPointerDown={(event) => { pointer.current = event.clientX; }}
        onPointerUp={(event) => {
          if (pointer.current !== null && Math.abs(event.clientX - pointer.current) > 50) move(event.clientX < pointer.current ? 1 : -1);
          pointer.current = null;
        }} onPointerCancel={() => { pointer.current = null; }}>
        <span className="bike-showcase-word" aria-hidden="true">RIDE.</span>
        <div className="bike-showcase-image" key={selected.id}>
          {selected.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selected.image_url} alt={selected.name} loading="lazy" draggable={false} />
          ) : <Image src={`/images/cyclego/${illustrationFor(selected)}.webp`} alt={`Ảnh minh họa ${selected.category.name.toLowerCase()}`} fill sizes="(min-width: 900px) 65vw, 100vw" draggable={false} />}
        </div>
        {illustration && <p className="bike-showcase-illustration">Ảnh minh họa dòng xe · ảnh sản phẩm đang cập nhật</p>}
      </div>
      <div className="bike-showcase-controls">
        <span>{String(index + 1).padStart(2, "0")} <span>/ {String(products.length).padStart(2, "0")}</span></span>
        {products.length > 1 && <div><button type="button" aria-label="Xem xe trước" onClick={() => move(-1)}><ArrowLeft aria-hidden="true" size={19} /></button><button type="button" aria-label="Xem xe tiếp theo" onClick={() => move(1)}><ArrowRight aria-hidden="true" size={19} /></button></div>}
      </div>
    </div>
  );
}
