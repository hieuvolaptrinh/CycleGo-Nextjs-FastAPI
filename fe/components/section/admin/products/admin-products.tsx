"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { storeButtonVariants } from "@/components/storefront/button";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatPrice, products } from "@/lib/storefront/catalog";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";
import { useAdmin, upsert, type AdminProduct } from "../data";

const field = "h-10 w-full rounded-lg border bg-white px-3 text-sm";

export function AdminProducts() {
  const { data, apply } = useAdmin();
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<AdminProduct | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const editing = typeof editor === "object" ? editor : null;
  const matches = data.products.filter((product) => `${product.name} ${product.category} ${product.brand}`.toLowerCase().includes(query.toLowerCase().trim()));

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name) return;
    const id = editing?.id ?? crypto.randomUUID();
    const product: AdminProduct = {
      id,
      name,
      category: String(form.get("category")),
      brand: String(form.get("brand")),
      price: Number(form.get("price")),
      image: String(form.get("image")),
      enabled: form.has("enabled"),
      variants: editing?.variants ?? [{ id: id + "-default", label: "Default", stock: Number(form.get("stock")) }],
    };
    apply((previous) => ({ ...previous, products: upsert(previous.products, product) }));
    setEditor(null);
  }

  return (
    <>
      <AdminHeading title="Products" description="Manage bikes and components in the demo catalog." action={
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/categories" className={storeButtonVariants({ variant: "secondary" })}>
            Categories &amp; brands
          </Link>
          <Button size="lg" onClick={() => setEditor("new")}><Plus aria-hidden /> Add product</Button>
        </div>
      } />
      <div className="overflow-hidden rounded-2xl border border-emerald-950/10 bg-white">
        <div className="relative m-4 max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
          <Input className="h-10 pl-9" placeholder="Search products" aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        {matches.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="border-y bg-zinc-50 text-zinc-600"><tr><th scope="col" className="px-5 py-3">Product</th><th scope="col" className="p-3">Category</th><th scope="col" className="p-3">Price</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y">
                {matches.map((product) => (
                  <tr key={product.id}>
                    <th scope="row" className="px-5 py-3 font-medium"><div className="flex items-center gap-3"><Image width={56} height={42} src={product.image} alt="" className="aspect-4/3 rounded-lg bg-zinc-100 object-cover" /><div>{product.name}<p className="text-xs font-normal text-zinc-500">{product.brand}</p></div></div></th>
                    <td className="p-3">{product.category}</td>
                    <td className="p-3 tabular-nums">{formatPrice(product.price)}</td>
                    <td className="p-3"><span className={product.enabled ? "rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800" : "rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700"}>{product.enabled ? "Active" : "Hidden"}</span></td>
                    <td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="icon" aria-label={`Edit ${product.name}`} onClick={() => setEditor(product)}><Pencil aria-hidden /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${product.name}`} onClick={() => setDeleting(product)}><Trash2 aria-hidden /></Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <AdminEmpty>No products match this search.</AdminEmpty>}
      </div>

      <Dialog open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">{editing ? "Edit product" : "Add product"}</DialogTitle>
            <DialogDescription>Choose a generated catalog image and enter the product details.</DialogDescription>
          </DialogHeader>
          <form key={editing?.id ?? "new"} onSubmit={save} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">Product name<Input required name="name" defaultValue={editing?.name} className="h-10" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 font-medium">Category<select required name="category" className={field} defaultValue={editing?.category ?? ""}><option disabled value="">Choose category</option>{data.categories.map(({ id, name }) => <option key={id}>{name}</option>)}</select></label>
              <label className="grid gap-1.5 font-medium">Brand<select required name="brand" className={field} defaultValue={editing?.brand ?? ""}><option disabled value="">Choose brand</option>{data.brands.map(({ id, name }) => <option key={id}>{name}</option>)}</select></label>
            </div>
            <label className="grid gap-1.5 font-medium">Price in VND<Input required type="number" name="price" min="1" step="1" defaultValue={editing?.price} className="h-10" /></label>
            {!editing && <label className="grid gap-1.5 font-medium">Initial stock<Input required type="number" name="stock" min="0" step="1" defaultValue="0" className="h-10" /></label>}
            <label className="grid gap-1.5 font-medium">Catalog image<select name="image" className={field} defaultValue={editing?.image}>{products.map((product) => <option value={product.image} key={product.slug}>{product.name}</option>)}</select></label>
            <label className="flex items-center gap-2"><input name="enabled" type="checkbox" className="size-4 accent-trail" defaultChecked={editing?.enabled ?? true} /> Active</label>
            <Button size="lg" type="submit">Save product</Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>Delete {deleting?.name}?</DialogTitle><DialogDescription>This removes the product and its variants from your demo catalog.</DialogDescription></DialogHeader>
          <Button variant="destructive" onClick={() => { apply((previous) => ({ ...previous, products: previous.products.filter(({ id }) => id !== deleting?.id) })); setDeleting(null); }}>Delete product</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
