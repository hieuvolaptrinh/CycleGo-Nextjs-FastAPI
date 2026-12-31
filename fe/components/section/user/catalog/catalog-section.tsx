import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "cn";
import { EmptyState } from "@/components/storefront/empty-state";
import { storeButtonVariants } from "@/components/storefront/button";
import { StoreSkeleton } from "@/components/storefront/skeleton";
import { readBrands, readCategoryFacets, readListingDetail, readProducts } from "./catalog-data";
import { ListingSkeleton } from "./catalog-skeleton";
import { CatalogFilterPanel } from "./catalog-filter-panel";
import { CatalogHero } from "./catalog-hero";
import { CatalogSearch } from "./catalog-search";
import { ListingCard } from "./listing-card";

const money = (value: string) => `${Number(value).toLocaleString("vi-VN")} ₫`;

export async function CatalogSection({ searchParams }: Pick<PageProps<"/products">, "searchParams">) {
  const raw = await searchParams;
  const read = (key: string) => {
    const value = raw[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const type = read("type");
  const sorts = [
    { value: "price_asc", label: "Giá tăng dần" },
    { value: "price_desc", label: "Giá giảm dần" },
  ];
  const selectedSort = sorts.find(({ value }) => value === read("sort"));
  const fields = {
    brand: read("brand"),
    sort: selectedSort?.value ?? "",
    q: read("q"),
    type: type === "bike" || type === "part" ? type : "",
    category: read("category"),
    minPrice: read("minPrice"),
    maxPrice: read("maxPrice"),
    inStock: read("inStock") === "1" ? "1" : "",
  };
  // Every filter link keeps the other filters and returns to the first page.
  const link = (changes: Partial<typeof fields>, page = 1) => {
    const query = new URLSearchParams(Object.entries({ ...fields, ...changes }).filter(([, value]) => value));
    if (page > 1) query.set("page", String(page));
    return query.size ? `/products?${query}` : "/products";
  };
  const page = Number(read("page") || 1);
  if (!Number.isInteger(page) || page < 1 || page > 2147483647) redirect(link({}));

  const productType = fields.type === "bike" ? "bicycle" : fields.type === "part" ? "accessory" : "";
  const apiQuery = new URLSearchParams({ page: String(page), page_size: "12" });
  if (fields.q) apiQuery.set("q", fields.q);
  if (fields.category) apiQuery.set("category", fields.category);
  if (productType) apiQuery.set("product_type", productType);
  if (fields.minPrice) apiQuery.set("min_price", fields.minPrice);
  if (fields.maxPrice) apiQuery.set("max_price", fields.maxPrice);
  if (fields.brand) apiQuery.set("brand", fields.brand);
  if (fields.sort) apiQuery.set("sort", fields.sort);
  if (fields.inStock) apiQuery.set("in_stock", "true");

  // Not awaited: the count and the results stream in while the rest of the page stays.
  const products = readProducts(apiQuery);
  const [facets, brands] = await Promise.all([readCategoryFacets(productType), readBrands()]);

  const typeName = fields.type === "bike" ? "xe đạp" : fields.type === "part" ? "phụ kiện" : "sản phẩm";
  const categoryName = fields.category
    ? facets.find(({ slug }) => slug === fields.category)?.name ?? "Danh mục đã chọn"
    : "";
  const typeTitle = fields.type === "bike" ? "Xe đạp" : fields.type === "part" ? "Phụ kiện" : "Sản phẩm";
  const typeHref = fields.type ? `/products?type=${fields.type}` : "/products";
  const clearHref = typeHref;

  const chips = [
    fields.brand && { label: brands.find((brand) => brand.slug === fields.brand)?.name ?? fields.brand, href: link({ brand: "" }) },
    selectedSort && { label: selectedSort.label, href: link({ sort: "" }) },
    fields.q && { label: `“${fields.q}”`, href: link({ q: "" }) },
    categoryName && { label: categoryName, href: link({ category: "" }) },
    fields.inStock && { label: "Còn hàng", href: link({ inStock: "" }) },
    (fields.minPrice || fields.maxPrice) && {
      label: !fields.maxPrice ? `Từ ${money(fields.minPrice)}`
        : !fields.minPrice ? `Đến ${money(fields.maxPrice)}`
        : `${money(fields.minPrice)} - ${money(fields.maxPrice)}`,
      href: link({ minPrice: "", maxPrice: "" }),
    },
  ].filter((chip) => typeof chip === "object");

  const tiles = fields.type === "bike" && facets.length > 0 ? [
    { name: "Tất cả xe", slug: "", image: "/images/cyclego/cinematic/showroom-coastal-pass.webp" },
    ...facets.slice(0, 5),
  ] : [];

  return (
    <main>
      <CatalogHero
        title={categoryName || typeTitle}
        parent={categoryName ? { label: typeTitle, href: typeHref } : undefined}
        visual={fields.type === "part" ? "part" : facets.find(({ slug }) => slug === fields.category)?.line ?? "bike"}
        description={fields.type === "part"
          ? "Mũ, găng tay, đèn và linh kiện để chuyến đi an toàn, thoải mái hơn."
          : fields.type === "bike"
            ? "Từ phố thị đến đường đèo, chọn chiếc xe hợp với cung đường của bạn."
            : "Xe đạp, phụ kiện và linh kiện cho mọi hành trình."}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      <div id="ket-qua" className="flex scroll-mt-44 flex-wrap items-center gap-x-6 gap-y-3 md:scroll-mt-36 xl:scroll-mt-24 border-b border-navy-900 pb-6 lg:pb-8">
        <div role="status" className="text-xl leading-8 font-semibold text-navy-900">
          <Suspense key={link({})} fallback={<StoreSkeleton className="h-8 w-28" />}>
            <ResultCount products={products} typeName={typeName} />
          </Suspense>
        </div>
        {chips.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {chips.map(({ label, href }) => (
              <Link key={label} href={href} scroll={false} aria-label={`Bỏ lọc ${label}`}
                className="inline-flex h-[30px] max-w-full items-center gap-2 rounded-full border border-neutral-400 px-3 text-xs text-navy-900 uppercase hover:border-navy-900">
                <span className="truncate">{label}</span> <X aria-hidden="true" className="size-3 shrink-0" />
              </Link>
            ))}
            <Link href={clearHref} scroll={false} className="ml-2 border-b border-navy-900 text-sm font-semibold text-navy-900 hover:border-brand-700 hover:text-brand-700">
              Xóa bộ lọc
            </Link>
          </div>
        )}
        <CatalogSearch q={fields.q} query={link({ q: "" }).split("?")[1] ?? ""} label={`Tìm trong ${categoryName ? categoryName.toLowerCase() : typeName}`} />
      </div>

      <div className="mt-6 grid items-start gap-5 lg:mt-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <CatalogFilterPanel
          sections={[
            {
              title: "Sắp xếp giá",
              open: true,
              options: sorts.map(({ label, value }) => ({
                label,
                active: fields.sort === value,
                href: link({ sort: fields.sort === value ? "" : value }),
              })),
            },
            ...(brands.length ? [{
              title: "Thương hiệu",
              open: true,
              options: brands.map(({ name, slug }) => ({
                label: name,
                active: fields.brand === slug,
                href: link({ brand: fields.brand === slug ? "" : slug }),
              })),
            }] : []),
            ...(facets.length > 0 ? [{
              title: "Danh mục",
              open: true,
              options: facets.map(({ name, slug, count }) => {
                const active = slug === fields.category;
                return { label: name, count, active, href: link({ category: active ? "" : slug }) };
              }),
            }] : []),
            {
              title: "Tình trạng",
              open: true,
              options: [{ label: "Còn hàng", active: !!fields.inStock, href: link({ inStock: fields.inStock ? "" : "1" }) }],
            },
            {
              title: "Loại sản phẩm",
              open: !fields.type,
              options: [["bike", "Xe đạp"], ["part", "Phụ kiện"]].map(([value, label]) => ({
                label,
                active: fields.type === value,
                href: link({ type: fields.type === value ? "" : value, category: "" }),
              })),
            },
          ]}
          price={{ query: link({}).split("?")[1] ?? "", minPrice: fields.minPrice, maxPrice: fields.maxPrice }}
        />
        <section aria-label="Kết quả">
          <Suspense key={link({}, page)} fallback={<ListingSkeleton />}>
            <CatalogResults products={products} page={page} filtered={chips.length > 0} clearHref={clearHref}
              hrefs={{ first: link({}), current: link({}, page), previous: link({}, page - 1), next: link({}, page + 1) }} />
          </Suspense>
        </section>
      </div>

      {tiles.length > 0 && (
        <nav aria-label="Chọn dòng xe"
          className="-mx-4 mt-12 grid auto-cols-[38%] grid-flow-col gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:auto-cols-[24%] sm:gap-5 sm:px-0 lg:mt-16 lg:grid-flow-row lg:grid-cols-6 lg:overflow-visible">
          {tiles.map(({ name, slug, image }) => (
            <Link key={slug} href={`${link({ category: slug })}#ket-qua`} aria-current={slug === fields.category ? "true" : undefined}
              className="group rounded-[8px] text-sm font-semibold text-navy-900 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600">
              <span className={cn(
                "block aspect-[3/2] overflow-hidden rounded-[8px] bg-[#f3f3f3]",
                slug === fields.category && slug && "outline-2 outline-offset-2 outline-brand-600",
              )}>
                {image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                )}
              </span>
              <span className="mt-2.5 block truncate group-hover:text-brand-700">{name}</span>
            </Link>
          ))}
        </nav>
      )}
      </div>
    </main>
  );
}

type Products = ReturnType<typeof readProducts>;

async function ResultCount({ products, typeName }: { products: Products; typeName: string }) {
  const { data } = await products;
  return data ? `${data.total} ${typeName}` : "Kết quả";
}

async function CatalogResults({ products, page, filtered, clearHref, hrefs }: {
  products: Products;
  page: number;
  filtered: boolean;
  clearHref: string;
  hrefs: { first: string; current: string; previous: string; next: string };
}) {
  const { data, invalid } = await products;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  if (data && page > pages) redirect(pages > 1 ? `${hrefs.first}${hrefs.first.includes("?") ? "&" : "?"}page=${pages}` : hrefs.first);
  const details = await Promise.all((data?.items ?? []).map(({ slug }) => readListingDetail(slug)));
  const linkClass = storeButtonVariants({ variant: "secondary" });

  return !data ? (
    <EmptyState title={invalid ? "Bộ lọc chưa hợp lệ" : "Chưa tải được sản phẩm"}
      description={invalid ? "Kiểm tra lại từ khóa và khoảng giá." : "Vui lòng thử tải lại danh mục."}>
      {invalid ? <Link href={clearHref} className={linkClass}>Xóa bộ lọc</Link> : <a href={hrefs.current} className={linkClass}>Thử lại</a>}
    </EmptyState>
  ) : data.total === 0 && !filtered ? (
    <EmptyState title="Chưa có sản phẩm" description="Danh mục hiện đang trống. Bạn có thể tải lại hoặc quay về trang chủ.">
      <a href={hrefs.current} className={linkClass}>Thử lại</a>
      <Link href="/" className="inline-flex min-h-11 items-center underline">Về trang chủ</Link>
    </EmptyState>
  ) : data.total === 0 ? (
    <EmptyState title="Không tìm thấy sản phẩm" description="Hãy thử từ khóa khác hoặc mở rộng khoảng giá."
      actionHref={clearHref} actionLabel="Xóa bộ lọc" />
  ) : (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
        {data.items.map((product, index) => <ListingCard key={product.id} product={product} detail={details[index]} />)}
      </div>
      {pages > 1 && (
        <nav aria-label="Phân trang" className="mt-10 flex flex-wrap items-center justify-center gap-4 text-sm">
          {page > 1 && <Link href={`${hrefs.previous}#ket-qua`} className={linkClass}>Trang trước</Link>}
          <span>Trang {page} / {pages}</span>
          {page < pages && <Link href={`${hrefs.next}#ket-qua`} className={linkClass}>Trang sau</Link>}
        </nav>
      )}
    </>
  );
}
