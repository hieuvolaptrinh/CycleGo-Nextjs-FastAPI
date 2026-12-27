"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bike, Boxes, ChevronLeft, ChevronRight, EyeOff, Package, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import { canRestoreProduct, productAction, productListPath, productStockMetrics } from "@/lib/admin-product";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminProductsPage } from "@/lib/types";
import { AdminHeading } from "../layout/admin-heading";
import { ProductEditor } from "./product-editor";

const countFormat = new Intl.NumberFormat("vi-VN");

function price(product: AdminProduct) {
  const { min_price_minor: min, max_price_minor: max } = product;
  if (min === null) return "Chưa có giá";
  return max !== null && max !== min ? formatVnd(min) + " – " + formatVnd(max) : formatVnd(min);
}

export function AdminProducts() {
  const [search, setSearch] = useState("");
  const [request, setRequest] = useState({ query: "", page: 1 });
  const [data, setData] = useState<AdminProductsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<AdminProduct | "new" | null>(null);
  const [target, setTarget] = useState<AdminProduct | null>(null);
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const hide = target && productAction(target) === "hide";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await adminApi.get<AdminProductsPage>(productListPath(request.query, request.page), { signal: controller.signal });
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(result.total / result.page_size));
        if (request.page > last) {
          setRequest({ ...request, page: last });
          return;
        }
        setData(result);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không tải được sản phẩm.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [request]);

  async function confirmAction() {
    if (!target || saving) return;
    setSaving(true);
    setActionError("");
    try {
      const endpoint = "products/" + target.id;
      let hidden = Boolean(hide);
      if (hide) await adminApi.patch(endpoint, { is_active: false });
      else hidden = (await adminApi.delete<{ soft_deleted: boolean }>(endpoint)).soft_deleted;
      setNotice((hidden ? "Đã ẩn bán " : "Đã xóa ") + target.name + ".");
      setData(previous => !previous ? previous : {
        ...previous,
        total: previous.total - (hidden ? 0 : 1),
        items: hidden ? previous.items.map(p => p.id === target.id ? { ...p, is_active: false } : p) : previous.items.filter(p => p.id !== target.id),
      });
      setTarget(null);
      setRequest(previous => ({ ...previous }));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Thao tác chưa hoàn tất.");
    } finally {
      setSaving(false);
    }
  }

  async function restoreProduct(product: AdminProduct) {
    if (restoringId !== null) return;
    setRestoringId(product.id);
    setError("");
    setNotice("");
    try {
      const updated = await adminApi.patch<AdminProduct>("products/" + product.id, { is_active: true });
      setData(previous => !previous ? previous : {
        ...previous,
        items: previous.items.map(item => item.id === product.id ? { ...item, ...updated, is_active: true } : item),
      });
      setNotice("Đã mở bán lại " + product.name + ".");
      setRequest(previous => ({ ...previous }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể mở bán lại sản phẩm.");
    } finally {
      setRestoringId(null);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  return (
    <>
      <AdminHeading title="Sản phẩm" description="Quản lý xe đạp và phụ kiện đang bán tại cửa hàng." action={
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/categories" className={storeButtonVariants({ variant: "secondary" })}>Danh mục</Link>
          <StoreButton onClick={() => setEditor("new")}><Plus aria-hidden /> Thêm sản phẩm</StoreButton>
        </div>
      } />
      {notice && <p role="status" className="mb-3 rounded-lg bg-success-50 px-4 py-3 text-body-sm text-success-600">{notice}</p>}
      <section aria-label="Danh sách sản phẩm" className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="flex items-center gap-2 font-semibold">Danh sách sản phẩm
            {data && <span className="rounded-full bg-navy-50 px-2 text-caption tabular-nums text-navy-700">{data.total}</span>}
          </h2>
          <form role="search" className="flex w-full gap-2 sm:w-auto" onSubmit={event => {
            event.preventDefault();
            setNotice("");
            setRequest({ query: search.trim(), page: 1 });
          }}>
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Tìm sản phẩm</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
              <input type="search" maxLength={100} placeholder="Tìm sản phẩm…" className="h-11 w-full rounded-md border border-border pl-9 pr-3 text-body-sm focus-visible:outline-brand-600" value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <StoreButton type="submit" variant="secondary">Tìm</StoreButton>
          </form>
        </div>
        {error && <div role="alert" className="flex items-center justify-between gap-2 bg-danger-50 px-4 text-body-sm text-danger-600">{error}<StoreButton variant="ghost" onClick={() => setRequest({ ...request })}>Thử lại</StoreButton></div>}
        {loading && <p role="status" className="px-4 py-2 text-body-sm text-fg-muted">Đang tải sản phẩm…</p>}
        {data && (data.items.length ? (
          <div className="max-h-[65dvh] overflow-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="sticky top-0 z-10 border-y border-border bg-bg-subtle text-caption text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Sản phẩm</th>
                  <th scope="col" className="hidden px-4 py-2 xl:table-cell">Danh mục</th>
                  <th scope="col" className="hidden px-4 py-2 text-right sm:table-cell">Giá bán</th>
                  <th scope="col" className="hidden px-3 py-2 text-right md:table-cell whitespace-nowrap">Biến thể</th>
                  <th scope="col" className="hidden px-3 py-2 text-right lg:table-cell whitespace-nowrap">Tồn kho</th>
                  <th scope="col" className="hidden px-3 py-2 text-right md:table-cell whitespace-nowrap">Còn bán</th>
                  <th scope="col" className="hidden px-4 py-2 sm:table-cell">Trạng thái</th>
                  <th scope="col" className="px-3 py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map(product => {
                  const action = productAction(product);
                  const canRestore = canRestoreProduct(product);
                  const stock = productStockMetrics(product);
                  const Icon = product.product_type === "bicycle" ? Bike : Package;
                  const label = action === "hide" ? "Ẩn bán " : "Xóa ";
                  const availableTone =
                    stock.available === 0
                      ? "text-danger-600 font-medium"
                      : stock.available <= 2
                        ? "text-warning-600 font-medium"
                        : "text-fg";
                  return <tr key={product.id} className="h-11 hover:bg-bg-subtle">
                    <th scope="row" className="px-4 py-2 text-left font-medium"><div className="flex items-center gap-3">
                      <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-md bg-navy-50 text-navy-700">
                        <Icon aria-hidden className="size-4" />
                        {product.image_urls[0] && !product.image_urls[0].startsWith("//") && <Image key={product.image_urls[0]} unoptimized fill alt="" src={product.image_urls[0]} className="object-cover" onError={event => { event.currentTarget.hidden = true; }} />}
                      </span>
                      <div className="max-w-64 wrap-anywhere">{product.name}<div className="text-caption font-normal text-fg-muted">{product.brand?.name || (product.product_type === "bicycle" ? "Xe đạp" : "Phụ kiện")}</div>
                        <div className="text-caption font-normal text-fg-muted xl:hidden">{product.category.name}</div>
                        <div className="text-caption tabular-nums sm:hidden">{price(product)} · {product.is_active ? "Đang bán" : "Đã ẩn"}</div>
                        <div className="text-caption font-normal text-fg-muted tabular-nums md:hidden">
                          {countFormat.format(stock.variants)} biến thể · Tồn {countFormat.format(stock.onHand)} · Còn bán {countFormat.format(stock.available)}
                        </div>
                      </div>
                    </div></th>
                    <td className="hidden px-4 xl:table-cell">{product.category.name}</td>
                    <td className="hidden px-4 text-right font-medium tabular-nums sm:table-cell">{price(product)}</td>
                    <td className="hidden px-3 text-right tabular-nums text-fg-muted md:table-cell">{countFormat.format(stock.variants)}</td>
                    <td className="hidden px-3 text-right tabular-nums text-fg-muted lg:table-cell">{countFormat.format(stock.onHand)}</td>
                    <td className={"hidden px-3 text-right tabular-nums md:table-cell " + availableTone}>{countFormat.format(stock.available)}</td>
                    <td className="hidden px-4 sm:table-cell"><span className={"inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-caption " + (product.is_active ? "bg-success-50 text-success-600" : "bg-bg-subtle text-fg-muted")}><span className="size-1.5 rounded-full bg-current" />{product.is_active ? "Đang bán" : "Đã ẩn"}</span></td>
                    <td className="px-2"><div className="flex items-center justify-end gap-1">
                      {canRestore && (
                        <StoreButton
                          variant="secondary"
                          size="sm"
                          loading={restoringId === product.id}
                          disabled={restoringId !== null && restoringId !== product.id}
                          aria-label={"Bán lại " + product.name}
                          onClick={() => void restoreProduct(product)}
                        >
                          <RotateCcw aria-hidden className="size-3.5" />
                          Bán lại
                        </StoreButton>
                      )}
                      <Link href={`/admin/inventory?product_id=${product.id}`} className={storeButtonVariants({ variant: "ghost", className: "size-11 px-0" })} aria-label={"Biến thể và tồn kho " + product.name} title="Biến thể & tồn kho"><Boxes aria-hidden /></Link>
                      <StoreButton variant="ghost" className="size-11 px-0" aria-label={"Sửa " + product.name} title="Sửa" onClick={() => setEditor(product)}><Pencil aria-hidden /></StoreButton>
                      {action && <StoreButton variant="ghost" className="size-11 px-0 text-danger-600" aria-label={label + product.name} title={label.trim()} onClick={() => { setActionError(""); setTarget(product); }}>{action === "hide" ? <EyeOff aria-hidden /> : <Trash2 aria-hidden />}</StoreButton>}
                    </div></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="grid justify-items-center gap-2 border-t border-border px-4 py-10 text-center">
          <Package aria-hidden className="size-7 text-fg-muted" />
          <h3 className="font-semibold">{request.query ? "Không tìm thấy sản phẩm" : "Chưa có sản phẩm"}</h3>
          <StoreButton variant="secondary" onClick={() => {
            if (!request.query) return setEditor("new");
            setSearch("");
            setRequest({ query: "", page: 1 });
          }}>{request.query ? "Xóa tìm kiếm" : "Thêm sản phẩm đầu tiên"}</StoreButton>
        </div>)}
        {data && data.total > 0 && <nav aria-label="Phân trang sản phẩm" className="flex items-center justify-between border-t border-border px-4 py-1 text-body-sm">
          <span className="tabular-nums text-fg-muted">Trang {data.page} / {pages}</span>
          <div className="flex gap-1">
            <StoreButton variant="ghost" aria-label="Trang trước" disabled={loading || data.page <= 1} onClick={() => setRequest({ ...request, page: data.page - 1 })}><ChevronLeft aria-hidden /></StoreButton>
            <StoreButton variant="ghost" aria-label="Trang sau" disabled={loading || data.page >= pages} onClick={() => setRequest({ ...request, page: data.page + 1 })}><ChevronRight aria-hidden /></StoreButton>
          </div>
        </nav>}
      </section>
      {editor && <ProductEditor product={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSaved={product => {
        setNotice((editor === "new" ? "Đã tạo " : "Đã cập nhật ") + product.name + ".");
        if (editor === "new") setSearch("");
        setRequest(editor === "new" ? { query: "", page: 1 } : { ...request });
        setEditor(null);
      }} />}
      <Dialog open={!!target} onOpenChange={open => { if (!open && !saving) setTarget(null); }}>
        <DialogContent showCloseButton={!saving} className="p-6">
          <DialogHeader>
            <DialogTitle className="pr-5 text-h3">{hide ? "Ẩn bán" : "Xóa"} “{target?.name}”?</DialogTitle>
            <DialogDescription>{hide ? "Sản phẩm sẽ ngừng hiển thị trên cửa hàng. Các đơn đã mua vẫn giữ tên và giá khi đặt." : "Sản phẩm và các biến thể sẽ bị xóa vĩnh viễn. Nếu đã được sử dụng trong giao dịch, hệ thống sẽ ẩn bán để giữ lịch sử."}</DialogDescription>
          </DialogHeader>
          {actionError && <p role="alert" className="text-danger-600">{actionError}</p>}
          <div className="flex justify-end gap-2"><StoreButton variant="secondary" disabled={saving} onClick={() => setTarget(null)}>Hủy</StoreButton><StoreButton variant="danger" loading={saving} onClick={confirmAction}>{hide ? "Ẩn bán" : "Xóa sản phẩm"}</StoreButton></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
