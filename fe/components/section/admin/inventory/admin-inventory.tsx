"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";
import { useAdmin } from "../data";
import { toast } from "sonner";

export function AdminInventory() {
  const { data, apply } = useAdmin();
  const rows = data.products.flatMap((product) => product.variants.map((variant) => ({ ...variant, productName: product.name })));

  function save(event: FormEvent<HTMLFormElement>, variantId: string) {
    event.preventDefault();
    const stock = Number(new FormData(event.currentTarget).get("stock"));
    if (!Number.isInteger(stock) || stock < 0) return;
    apply((previous) => ({
      ...previous,
      products: previous.products.map((product) => ({
        ...product,
        variants: product.variants.map((variant) => variant.id === variantId ? { ...variant, stock } : variant),
      })),
    }));
    toast.success("Stock updated");
  }

  return (
    <>
      <AdminHeading title="Inventory" description="Review SKU availability and update the demo stock count." />
      <div className="overflow-x-auto rounded-2xl border border-emerald-950/10 bg-white">
        {rows.length ? (
          <table className="w-full min-w-[610px] text-left text-sm">
            <thead className="border-b bg-zinc-50 text-zinc-600"><tr><th scope="col" className="px-5 py-3">Product</th><th scope="col" className="p-3">SKU</th><th scope="col" className="p-3">Variant</th><th scope="col" className="p-3">Units available</th></tr></thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="px-5 py-3 font-medium">{row.productName}</th>
                  <td className="p-3 font-mono text-xs">{row.id}</td>
                  <td className="p-3">{row.label}</td>
                  <td className="p-3">
                    <form className="flex items-center gap-2" onSubmit={(event) => save(event, row.id)}>
                      <Input key={row.stock} required name="stock" type="number" min="0" step="1" className="w-20" aria-label={`Stock for ${row.id}`} defaultValue={row.stock} />
                      <Button type="submit" variant="outline">Save</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <AdminEmpty>Add a product to start managing inventory.</AdminEmpty>}
      </div>
    </>
  );
}
