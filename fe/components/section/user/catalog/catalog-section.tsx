import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/storefront/empty-state";
import { ProductCard, type StoreProductCardModel } from "@/components/storefront/product-card";
import { storeButtonVariants } from "@/components/storefront/button";
import { CatalogFilterPanel } from "./catalog-filter-panel";

type ProductPage = { items: StoreProductCardModel[]; page: number; page_size: number; total: number };

export async function CatalogSection({ searchParams }: Pick<PageProps<"/products">, "searchParams">) {
  const raw = await searchParams;
  const read = (key: string) => {
    const value = raw[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const type = read("type");
  const fields = {
    q: read("q"),
    type: type === "bike" || type === "part" ? type : "",
    category: read("category"),
    minPrice: read("minPrice"),
    maxPrice: read("maxPrice"),
  };
  const params = new URLSearchParams(Object.entries(fields).filter(([, value]) => value));
  const href = (page: number) => {
    const query = new URLSearchParams(params);
    if (page > 1) query.set("page", String(page));
    return query.size ? `/products?${query}` : "/products";
  };
  const page = Number(read("page") || 1);
  if (!Number.isInteger(page) || page < 1 || page > 2147483647) redirect(href(1));
  const apiQuery = new URLSearchParams({ page: String(page), page_size: "12" });
  if (fields.q) apiQuery.set("q", fields.q);
  if (fields.category) apiQuery.set("category", fields.category);
  if (fields.type) apiQuery.set("product_type", fields.type === "bike" ? "bicycle" : "accessory");
  if (fields.minPrice) apiQuery.set("min_price", fields.minPrice);
  if (fields.maxPrice) apiQuery.set("max_price", fields.maxPrice);

  const origin = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(/\/$/, "");
  let data: ProductPage | undefined;
  let invalid = false;
  try {
    const response = await fetch(`${origin}/api/v1/products?${apiQuery}`, { cache: "no-store" });
    invalid = response.status === 422;
    if (response.ok) data = (await response.json()).data;
  } catch {
    // The API may be offline. Keep the filters available for a retry.
  }
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  if (data && page > pages) redirect(href(pages));
  const linkClass = storeButtonVariants({ variant: "secondary" });
  const categoryName = fields.category ? data?.items[0]?.category.name : undefined;
  const typeName = fields.type === "bike" ? "Xe đạp" : fields.type === "part" ? "Phụ kiện" : "Tất cả sản phẩm";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Đường dẫn" className="mb-4 text-sm text-fg-muted"><Link href="/">Trang chủ</Link> / Sản phẩm</nav>
      <h1 className="mb-6 text-3xl font-bold">{categoryName ?? typeName}</h1>
      <div className="grid items-start gap-6 md:grid-cols-[250px_minmax(0,1fr)]">
        <CatalogFilterPanel key={href(page)} fields={fields} />
        <section aria-label="Kết quả">
          {!data ? (
            <EmptyState title={invalid ? "Bộ lọc chưa hợp lệ" : "Chưa tải được sản phẩm"}
              description={invalid ? "Kiểm tra lại từ khóa và khoảng giá." : "Vui lòng thử tải lại danh mục."}>
              {invalid ? <Link href="/products" className={linkClass}>Xóa bộ lọc</Link> : <a href={href(page)} className={linkClass}>Thử lại</a>}
            </EmptyState>
          ) : data.total === 0 && !params.size ? (
            <EmptyState title="Chưa có sản phẩm" description="Danh mục hiện đang trống. Bạn có thể tải lại hoặc quay về trang chủ.">
              <a href={href(page)} className={linkClass}>Thử lại</a>
              <Link href="/" className="inline-flex min-h-11 items-center underline">Về trang chủ</Link>
            </EmptyState>
          ) : data.total === 0 ? (
            <EmptyState title="Không tìm thấy sản phẩm" description="Hãy thử từ khóa khác hoặc mở rộng khoảng giá."
              actionHref="/products" actionLabel="Xóa bộ lọc" />
          ) : (
            <>
              <p className="mb-4 text-sm text-fg-muted">{data.total} sản phẩm</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {data.items.map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
              {pages > 1 && (
                <nav aria-label="Phân trang" className="mt-6 flex flex-wrap items-center justify-center gap-4">
                  {page > 1 && <Link href={href(page - 1)} className={linkClass}>Trang trước</Link>}
                  <span>Trang {page} / {pages}</span>
                  {page < pages && <Link href={href(page + 1)} className={linkClass}>Trang sau</Link>}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
