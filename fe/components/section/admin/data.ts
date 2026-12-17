"use client";

import { useSyncExternalStore } from "react";
import { products } from "@/lib/storefront/catalog";

export type AdminProduct = {
  id: string;
  name: string;
  category: string;
  brand: string;
  price: number;
  image: string;
  enabled: boolean;
  variants: { id: string; label: string; stock: number }[];
};

export type NamedEntry = { id: string; name: string };
export type AdminPromotion = NamedEntry & { description: string; enabled: boolean };

type AdminData = {
  products: AdminProduct[];
  categories: NamedEntry[];
  brands: NamedEntry[];
  promotions: AdminPromotion[];
};

const initial: AdminData = {
  products: products.map((product) => ({
    id: product.slug,
    name: product.name,
    category: product.category,
    brand: product.brand,
    price: product.price,
    image: product.image,
    enabled: true,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      label: [variant.size, variant.color].filter(Boolean).join(" / ") || "Default",
      stock: variant.stock,
    })),
  })),
  categories: [...new Set(products.map(({ category }) => category))].map((name) => ({ id: name, name })),
  brands: [...new Set(products.map(({ brand }) => brand))].map((name) => ({ id: name, name })),
  promotions: [
    { id: "parts-pair", name: "Buy 2 parts, save 10%", description: "Save 10% on eligible parts when buying two or more.", enabled: true },
    { id: "bike-pedals", name: "Bike + TrailGrip pedals", description: "Save ₫200,000 when purchasing any bike and TrailGrip pedals together.", enabled: true },
  ],
};

const key = "cyclego.admin.v1";
const listeners = new Set<() => void>();
let current: AdminData | undefined;

function snapshot() {
  if (typeof window === "undefined") return initial;
  if (!current) {
    try {
      const saved = localStorage.getItem(key);
      current = saved ? { ...initial, ...JSON.parse(saved) } : initial;
    } catch {
      current = initial;
    }
  }
  return current!;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverSnapshot = () => initial;

function apply(updater: (previous: AdminData) => AdminData) {
  current = updater(snapshot());
  try {
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    // The demo continues in memory when storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function useAdmin() {
  const data = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return { data, apply };
}

export function upsert<T extends NamedEntry>(entries: T[], entry: T) {
  return entries.some(({ id }) => id === entry.id)
    ? entries.map((existing) => existing.id === entry.id ? entry : existing)
    : [...entries, entry];
}
