"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";
import { useAdmin } from "../data";
import { toast } from "sonner";

export function AdminInventory() {
  const { data, apply } = useAdmin();
  const rows = data.products.flatMap((product) => product.variants.map((variant) => ({
    ...variant, productName: product.name, canRemove: product.variants.length > 1,
  })));
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<(typeof rows)[number] | null>(null);
  const [feedback, setFeedback] = useState("");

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

  function addVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const productId = String(form.get("product"));
    const id = String(form.get("sku")).trim().toLowerCase();
    const label = String(form.get("label")).trim();
    const stock = Number(form.get("stock"));
    if (!id || !label || !Number.isInteger(stock) || stock < 0) return;
    if (rows.some((row) => row.id === id)) {
      setFeedback("This SKU already exists.");
      return;
    }
    apply((previous) => ({
      ...previous,
      products: previous.products.map((product) => product.id === productId
        ? { ...product, variants: [...product.variants, { id, label, stock }] }
        : product),
    }));
    setAdding(false);
  }

  return (
    <>
      <AdminHeading title="Inventory" description="Manage product variants and update availability for each demo SKU." action={
        <Button size="lg" disabled={!data.products.length} onClick={() => { setFeedback(""); setAdding(true); }}><Plus aria-hidden /> Add variant</Button>
      } />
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
                      {row.canRemove && <Button type="button" variant="ghost" size="icon" aria-label={`Delete variant ${row.id}`} onClick={() => setDeleting(row)}><Trash2 aria-hidden /></Button>}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <AdminEmpty>Add a product to start managing inventory.</AdminEmpty>}
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>Add variant</DialogTitle><DialogDescription>Create a new SKU for a demo product.</DialogDescription></DialogHeader>
          <form onSubmit={addVariant} className="grid gap-4">
            <label className="grid gap-1 font-medium">Product<select name="product" required className="h-9 rounded-lg border bg-white px-2">{data.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
            <label className="grid gap-1 font-medium">SKU<Input name="sku" required maxLength={80} pattern="[A-Za-z0-9_\-]+" /></label>
            <label className="grid gap-1 font-medium">Variant label<Input name="label" required placeholder="Medium / Black" /></label>
            <label className="grid gap-1 font-medium">Stock<Input name="stock" required type="number" min="0" step="1" defaultValue="0" /></label>
            {feedback && <p role="alert" className="text-red-800">{feedback}</p>}
            <Button type="submit">Save variant</Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>Delete {deleting?.id}?</DialogTitle><DialogDescription>This removes the SKU from the admin demo.</DialogDescription></DialogHeader>
          <Button variant="destructive" onClick={() => {
            apply((previous) => ({
              ...previous,
              products: previous.products.map((product) => product.variants.length > 1
                ? { ...product, variants: product.variants.filter(({ id }) => id !== deleting?.id) }
                : product),
            }));
            setDeleting(null);
          }}>Delete variant</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
