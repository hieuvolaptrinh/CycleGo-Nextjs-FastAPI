"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, products } from "@/lib/storefront/catalog";
import { useShop } from "@/lib/storefront/store";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getRelatedProducts } from "@/components/section/user/catalog/catalog-filters";
import { ProductCard } from "@/components/section/user/catalog/product-card";
import {
  formatVariantLabel,
  getColorSwatchHex,
  getDefaultVariant,
  getDistinctColors,
  getDistinctSizes,
  getProductGalleryImages,
  type StorefrontProduct,
  type StorefrontVariant,
} from "@/components/section/user/catalog/types";
import { ProductGallery } from "./product-gallery";

interface ProductDetailSectionProps {
  product: StorefrontProduct;
}

const BIKE_FIT_GUIDE: Array<{
  size: string;
  riderHeightCm: string;
  riderHeightImperial: string;
  inseam: string;
}> = [
  {
    size: "XS",
    riderHeightCm: "152 – 163 cm",
    riderHeightImperial: "5'0\" – 5'4\"",
    inseam: "70 – 75 cm",
  },
  {
    size: "S",
    riderHeightCm: "163 – 173 cm",
    riderHeightImperial: "5'4\" – 5'8\"",
    inseam: "75 – 80 cm",
  },
  {
    size: "M",
    riderHeightCm: "173 – 183 cm",
    riderHeightImperial: "5'8\" – 6'0\"",
    inseam: "80 – 85 cm",
  },
  {
    size: "L",
    riderHeightCm: "183 – 191 cm",
    riderHeightImperial: "6'0\" – 6'3\"",
    inseam: "85 – 90 cm",
  },
  {
    size: "XL",
    riderHeightCm: "191 – 201 cm",
    riderHeightImperial: "6'3\" – 6'7\"",
    inseam: "90 – 95 cm",
  },
];

const COMPATIBILITY_SPEC_PATTERN =
  /compat|mount|axle|standard|clamp|diameter|width|speed|drivetrain|clearance|thread|interface|size|wheel|brake|frame|weight|material|tương thích|ren trục|ren bàn đạp|tốc độ|vật liệu|khung|phanh|bánh xe|bộ truyền động/iu;

export function ProductDetailSection({ product }: ProductDetailSectionProps) {
  const { addItem, ready } = useShop();

  const variants = product.variants;
  const defaultVariant = React.useMemo(
    () => getDefaultVariant(product),
    [product]
  );

  const [selectedVariantId, setSelectedVariantId] = React.useState<string>(
    defaultVariant?.id ?? ""
  );
  const [quantity, setQuantity] = React.useState(1);
  const [justAdded, setJustAdded] = React.useState(false);

  const selectedVariant: StorefrontVariant | undefined = React.useMemo(
    () =>
      variants.find((v) => v.id === selectedVariantId) ?? defaultVariant,
    [variants, selectedVariantId, defaultVariant]
  );

  const colors = React.useMemo(() => getDistinctColors(product), [product]);
  const sizes = React.useMemo(() => getDistinctSizes(product), [product]);
  const galleryImages = React.useMemo(
    () => getProductGalleryImages(product),
    [product]
  );

  const activePrice = selectedVariant?.price ?? product.price;
  const activeStock = Math.max(0, selectedVariant?.stock ?? 0);
  const isOutOfStock = activeStock <= 0;
  const isLowStock = activeStock > 0 && activeStock <= 5;
  const activeImage = selectedVariant?.image || product.image || galleryImages[0];
  const safeQuantity =
    activeStock <= 0 ? 1 : Math.min(Math.max(1, quantity), activeStock);

  const handleSelectColor = (color: string) => {
    const currentSize = selectedVariant?.size;
    const exactMatch =
      (currentSize
        ? variants.find((v) => v.color === color && v.size === currentSize)
        : undefined) ??
      variants.find((v) => v.color === color && v.stock > 0) ??
      variants.find((v) => v.color === color);

    if (exactMatch) {
      setSelectedVariantId(exactMatch.id);
    }
  };

  const handleSelectSize = (size: string) => {
    const currentColor = selectedVariant?.color;
    const exactMatch =
      (currentColor
        ? variants.find((v) => v.size === size && v.color === currentColor)
        : undefined) ??
      variants.find((v) => v.size === size && v.stock > 0) ??
      variants.find((v) => v.size === size);

    if (exactMatch) {
      setSelectedVariantId(exactMatch.id);
    }
  };

  const handleAddToCart = () => {
    if (!ready) return;
    if (!selectedVariant || selectedVariant.stock <= 0) {
      toast.error("Hết hàng", {
        description: "Chọn phiên bản khác hoặc quay lại sau.",
      });
      return;
    }

    const added = addItem(selectedVariant.id, safeQuantity);

    if (added) {
      setJustAdded(true);
      const label = formatVariantLabel(selectedVariant);
      toast.success("Đã thêm vào giỏ", {
        description: `${safeQuantity} × ${product.name} (${label})`,
      });
      window.setTimeout(() => setJustAdded(false), 2000);
    } else {
      toast.error("Chưa thể thêm vào giỏ", {
        description:
          "Số lượng bạn chọn vượt quá số hàng còn lại của phiên bản này.",
      });
    }
  };

  const specEntries = React.useMemo(
    () => Object.entries(product.specs ?? {}),
    [product.specs]
  );

  const compatibilitySpecs = React.useMemo(
    () =>
      specEntries.filter(([key]) => COMPATIBILITY_SPEC_PATTERN.test(key)),
    [specEntries]
  );

  const relatedProducts = React.useMemo(
    () =>
      getRelatedProducts(
        product,
        products as readonly StorefrontProduct[],
        4
      ),
    [product]
  );

  const selectedSizeUpper = (selectedVariant?.size ?? "").trim().toUpperCase();

  return (
    <div className="min-h-screen bg-[#F6FBF8] pb-24 text-slate-900 md:pb-14">
      {/* Top Breadcrumb Bar */}
      <div className="border-b border-[#D8EAE0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>Trang chủ</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/products" />}>
                  Cửa hàng
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={<Link href={`/products?type=${product.type}`} />}
                >
                  {product.type === "bike" ? "Xe đạp" : "Phụ kiện"}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="max-w-[200px] truncate font-medium text-[#047857] sm:max-w-xs">
                  {product.name}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <Link
            href={`/products?type=${product.type}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] hover:text-[#065F46] hover:underline"
          >
            <ArrowLeft className="size-3.5" />
            {product.type === "bike" ? "Quay lại danh mục xe đạp" : "Quay lại danh mục phụ kiện"}
          </Link>
        </div>
      </div>

      {/* Main Product Hero */}
      <div className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 lg:px-8 lg:pt-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left: Embla Gallery */}
          <div className="lg:col-span-7">
            <ProductGallery
              productName={product.name}
              productType={product.type}
              images={galleryImages}
              activeImage={activeImage}
            />
          </div>

          {/* Right: Purchase & Variant Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#D8EAE0] bg-white p-5 shadow-2xs sm:p-7">
              {/* Eyebrow & Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                  {product.brand}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-xs font-medium text-slate-500">
                  {product.category}
                </span>
                <Badge className="ml-auto border border-[#D8EAE0] bg-[#F6FBF8] text-[#065F46]">
                  {product.type === "bike" ? (
                    <Bike className="size-3" />
                  ) : (
                    <Wrench className="size-3" />
                  )}
                  {product.type === "bike" ? "Xe nguyên chiếc" : "Linh kiện"}
                </Badge>
              </div>

              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {product.name}
              </h1>

              {(product.featured || product.promotionEligible) && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {product.featured && (
                    <Badge className="bg-[#047857] text-white">
                      <Sparkles className="size-3" />
                      Nổi bật
                    </Badge>
                  )}
                  {product.promotionEligible && (
                    <Badge className="border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
                      Có thể áp dụng ưu đãi
                    </Badge>
                  )}
                </div>
              )}

              {/* Dynamic Price & Stock */}
              <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3 rounded-xl bg-[#F6FBF8] px-4 py-3.5 ring-1 ring-[#D8EAE0]">
                <div>
                  <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {formatPrice(activePrice)}
                  </span>
                  {selectedVariant && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      Phiên bản {formatVariantLabel(selectedVariant)}
                    </p>
                  )}
                </div>

                <div
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                    isOutOfStock
                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : isLowStock
                        ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                        : "bg-[#ECFDF5] text-[#047857] ring-1 ring-[#A7F3D0]"
                  )}
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      isOutOfStock
                        ? "bg-rose-500"
                        : isLowStock
                          ? "bg-amber-500"
                          : "bg-[#047857]"
                    )}
                  />
                  {isOutOfStock
                    ? "Hết hàng"
                    : isLowStock
                      ? `Chỉ còn ${activeStock}`
                      : `Còn hàng (${activeStock})`}
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                {product.description}
              </p>

              <Separator className="my-5 bg-[#E6F2EC]" />

              {/* Variant Selectors */}
              <div className="space-y-5">
                {/* Color Selector */}
                {colors.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">
                        Màu sắc
                      </span>
                      <span className="font-medium text-[#047857]">
                        {selectedVariant?.color ?? colors[0]}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {colors.map((color) => {
                        const isSelected = selectedVariant?.color === color;
                        const colorHasStock = variants.some(
                          (v) => v.color === color && v.stock > 0
                        );
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => handleSelectColor(color)}
                            className={cn(
                              "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all",
                              isSelected
                                ? "border-[#047857] bg-[#ECFDF5] text-[#065F46] ring-2 ring-[#047857]/20"
                                : "border-[#D8EAE0] bg-white text-slate-700 hover:border-[#047857]/50 hover:bg-[#F6FBF8]",
                              !colorHasStock && "opacity-55"
                            )}
                          >
                            <span
                              className="size-3.5 rounded-full border border-slate-300 shadow-2xs"
                              style={{
                                backgroundColor: getColorSwatchHex(color),
                              }}
                            />
                            <span>{color}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Size Selector */}
                {sizes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">
                        {product.type === "bike" ? "Cỡ khung" : "Kích cỡ / Thông số"}
                      </span>
                      <span className="font-medium text-[#047857]">
                        {selectedVariant?.size ?? sizes[0]}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map((size) => {
                        const isSelected = selectedVariant?.size === size;
                        const matchingVariant = selectedVariant?.color
                          ? variants.find(
                              (v) =>
                                v.size === size &&
                                v.color === selectedVariant.color
                            )
                          : variants.find((v) => v.size === size);
                        const optionOutOfStock = matchingVariant
                          ? matchingVariant.stock <= 0
                          : !variants.some(
                              (v) => v.size === size && v.stock > 0
                            );

                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => handleSelectSize(size)}
                            className={cn(
                              "min-h-11 min-w-[3rem] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all",
                              isSelected
                                ? "border-[#047857] bg-[#047857] text-white shadow-xs"
                                : "border-[#D8EAE0] bg-white text-slate-700 hover:border-[#047857]/50 hover:bg-[#F6FBF8]",
                              optionOutOfStock &&
                                !isSelected &&
                                "border-dashed text-slate-400 line-through"
                            )}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Fallback Variant Selector when variants have neither color nor size */}
                {colors.length === 0 &&
                  sizes.length === 0 &&
                  variants.length > 1 && (
                    <div className="space-y-2">
                      <span className="text-sm font-semibold text-slate-800">
                        Cấu hình
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {variants.map((variant, idx) => {
                          const isSelected = selectedVariant?.id === variant.id;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              onClick={() => setSelectedVariantId(variant.id)}
                              className={cn(
                                "rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all",
                                isSelected
                                  ? "border-[#047857] bg-[#047857] text-white"
                                  : "border-[#D8EAE0] bg-white text-slate-700 hover:border-[#047857]/50"
                              )}
                            >
                              Lựa chọn {idx + 1} · {formatPrice(variant.price)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Quantity & Primary CTA */}
                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                  <div className="inline-flex w-fit items-center rounded-xl border border-[#D8EAE0] bg-[#F6FBF8] p-1">
                    <button
                      type="button"
                      disabled={isOutOfStock || safeQuantity <= 1}
                      onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
                      aria-label="Giảm số lượng"
                      className="flex size-11 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white hover:text-[#047857] disabled:opacity-40"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold text-slate-900 tabular-nums">
                      {safeQuantity}
                    </span>
                    <button
                      type="button"
                      disabled={isOutOfStock || safeQuantity >= activeStock}
                      onClick={() =>
                        setQuantity(Math.min(activeStock, safeQuantity + 1))
                      }
                      aria-label="Tăng số lượng"
                      className="flex size-11 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white hover:text-[#047857] disabled:opacity-40"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    disabled={!ready || isOutOfStock}
                    onClick={handleAddToCart}
                    className={cn(
                      "min-h-11 w-full rounded-xl text-sm font-semibold whitespace-normal shadow-sm transition-all sm:w-auto sm:flex-1",
                      isOutOfStock
                        ? "bg-slate-200 text-slate-500 hover:bg-slate-200"
                        : justAdded
                          ? "bg-[#065F46] text-white hover:bg-[#065F46]"
                          : "bg-[#047857] text-white hover:bg-[#065F46]"
                    )}
                  >
                    {isOutOfStock ? (
                      "Hết hàng"
                    ) : justAdded ? (
                      <>
                        <Check className="size-4" />
                        Đã thêm vào giỏ
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="size-4" />
                        Thêm vào giỏ · {formatPrice(activePrice * safeQuantity)}
                      </>
                    )}
                  </Button>
                </div>

                {justAdded && (
                  <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="size-4 text-[#047857]" />
                      Đã lưu sản phẩm vào giỏ hàng.
                    </span>
                    <Link
                      href="/cart"
                      className="inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline"
                    >
                      Xem giỏ hàng
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  Bạn có thể chọn sản phẩm trước và đăng nhập khi đặt hàng.
                </p>
              </div>

              <Separator className="my-5 bg-[#E6F2EC]" />

              {/* Storefront Guarantees */}
              <div className="grid grid-cols-1 gap-3 text-xs text-slate-600 sm:grid-cols-3">
                <div className="flex items-start gap-2 rounded-xl bg-[#F6FBF8] p-2.5 ring-1 ring-[#E6F2EC]">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#047857]" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      Đã kiểm tra tại xưởng
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Kỹ thuật viên có chứng nhận
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-[#F6FBF8] p-2.5 ring-1 ring-[#E6F2EC]">
                  <Truck className="mt-0.5 size-4 shrink-0 text-[#047857]" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      Gửi hàng nhanh
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Đóng hộp bảo vệ, có mã theo dõi
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-[#F6FBF8] p-2.5 ring-1 ring-[#E6F2EC]">
                  <RotateCcw className="mt-0.5 size-4 shrink-0 text-[#047857]" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      Trả hàng trong 30 ngày
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Đổi hàng dễ dàng
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specs & Fit / Compatibility Tabs */}
        <section className="mt-10 rounded-2xl border border-[#D8EAE0] bg-white p-5 shadow-2xs sm:p-7">
          <Tabs defaultValue="specs" className="w-full">
            <TabsList className="h-10 w-full justify-start rounded-xl bg-[#F6FBF8] p-1 ring-1 ring-[#D8EAE0] sm:w-fit">
              <TabsTrigger
                value="specs"
                className="rounded-lg px-4 text-sm font-semibold text-slate-600 data-active:bg-white data-active:text-[#047857] data-active:shadow-xs"
              >
                Thông số kỹ thuật
              </TabsTrigger>
              <TabsTrigger
                value="fit"
                className="rounded-lg px-4 text-sm font-semibold text-slate-600 data-active:bg-white data-active:text-[#047857] data-active:shadow-xs"
              >
                <Ruler className="size-3.5" />
                {product.type === "bike"
                  ? "Hướng dẫn chọn cỡ"
                  : "Khả năng tương thích"}
              </TabsTrigger>
            </TabsList>

            {/* Technical Specifications */}
            <TabsContent value="specs" className="mt-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#E6F2EC]">
                  <span className="font-medium text-slate-500">Thương hiệu</span>
                  <span className="font-semibold text-slate-900">
                    {product.brand}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#E6F2EC]">
                  <span className="font-medium text-slate-500">Danh mục</span>
                  <span className="font-semibold text-slate-900">
                    {product.category}
                  </span>
                </div>
                {selectedVariant && (
                  <div className="flex items-center justify-between rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#E6F2EC]">
                    <span className="font-medium text-slate-500">
                      Phiên bản đã chọn
                    </span>
                    <span className="font-semibold text-[#047857]">
                      {formatVariantLabel(selectedVariant)}
                    </span>
                  </div>
                )}
                {selectedVariant && (
                  <div className="flex items-center justify-between rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#E6F2EC]">
                    <span className="font-medium text-slate-500">
                      Mã phiên bản
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      {selectedVariant.id}
                    </span>
                  </div>
                )}
                {specEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-4 rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#E6F2EC]"
                  >
                    <span className="font-medium text-slate-500">{key}</span>
                    <span className="text-right font-semibold text-slate-900">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* Fit & Compatibility */}
            <TabsContent value="fit" className="mt-6">
              {product.type === "bike" ? (
                <div className="space-y-6">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Chọn cỡ khung theo chiều cao
                      </h3>
                      <p className="text-sm text-slate-600">
                        Nếu nằm giữa hai cỡ, bạn có thể chọn khung nhỏ hơn để dễ điều khiển hoặc khung lớn hơn để có tư thế vươn dài và ổn định hơn.
                      </p>
                    </div>
                    {selectedVariant?.size && (
                      <Badge className="w-fit border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[#047857]">
                        Đã chọn {selectedVariant.size}
                      </Badge>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#D8EAE0]">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F6FBF8] text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Cỡ khung</th>
                          <th className="px-4 py-3">Chiều cao (cm)</th>
                          <th className="px-4 py-3">Chiều cao (ft/in)</th>
                          <th className="px-4 py-3">Chiều dài chân</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6F2EC]">
                        {BIKE_FIT_GUIDE.map((row) => {
                          const isCurrent = selectedSizeUpper === row.size;
                          return (
                            <tr
                              key={row.size}
                              className={cn(
                                "transition-colors",
                                isCurrent
                                  ? "bg-[#ECFDF5] font-semibold text-[#065F46]"
                                  : "bg-white text-slate-700"
                              )}
                            >
                              <td className="px-4 py-3 font-bold">
                                {row.size}
                                {isCurrent && (
                                  <span className="ml-2 inline-block rounded-full bg-[#047857] px-2 py-0.5 text-[10px] font-semibold text-white">
                                    Đã chọn
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 tabular-nums">
                                {row.riderHeightCm}
                              </td>
                              <td className="px-4 py-3 tabular-nums">
                                {row.riderHeightImperial}
                              </td>
                              <td className="px-4 py-3 tabular-nums">
                                {row.inseam}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F6FBF8] p-4 ring-1 ring-[#E6F2EC]">
                      <p className="text-sm font-semibold text-slate-900">
                        Lắp xe trước khi đi
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Xe đã được lắp sẵn 90%, căn chỉnh bộ truyền động và rà phanh. Bạn có thể lắp bánh trước, ghi đông và bàn đạp trong chưa đầy 15 phút bằng dụng cụ đa năng đi kèm.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6FBF8] p-4 ring-1 ring-[#E6F2EC]">
                      <p className="text-sm font-semibold text-slate-900">
                        Phụ kiện và nâng cấp
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Xe dùng được với gọng bình nước tiêu chuẩn, bàn đạp phẳng hoặc bàn đạp khóa có ren 9/16 inch và phụ kiện địa hình CycleGo. Xem thông số kỹ thuật để kiểm tra chuẩn trục và bánh xe.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Kiểm tra độ tương thích của linh kiện
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Đối chiếu chuẩn lắp và kích thước dưới đây với xe trước khi lắp.
                    </p>
                  </div>

                  {compatibilitySpecs.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {compatibilitySpecs.map(([key, value]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-4 rounded-xl bg-[#F6FBF8] px-4 py-3 text-sm ring-1 ring-[#D8EAE0]"
                        >
                          <span className="font-medium text-slate-500">
                            {key}
                          </span>
                          <span className="text-right font-semibold text-[#065F46]">
                            {value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F6FBF8] p-4 ring-1 ring-[#E6F2EC]">
                      <p className="text-sm font-semibold text-slate-900">
                        Hướng dẫn lắp đặt và lực siết
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Dùng cờ lê lực đã hiệu chuẩn và siết theo thông số của nhà sản xuất, đặc biệt với ghi đông, pô tăng và cọc yên bằng sợi carbon.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6FBF8] p-4 ring-1 ring-[#E6F2EC]">
                      <p className="text-sm font-semibold text-slate-900">
                        Đảm bảo tương thích
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Bạn chưa chắc {product.category.toLowerCase()} có phù hợp với xe? Bạn có thể đổi linh kiện chưa sử dụng trong vòng 30 ngày để chọn đúng thông số.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-12">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                  Khám phá thêm
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  {product.type === "bike" ? "Xe đạp liên quan" : "Phụ kiện liên quan"}
                </h2>
              </div>
              <Link
                href={`/products?type=${product.type}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#047857] hover:text-[#065F46] hover:underline"
              >
                Xem tất cả
                <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky CTA Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D8EAE0] bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.16)] backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900 tabular-nums">
              {formatPrice(activePrice * safeQuantity)}
            </p>
            <p className="truncate text-xs text-slate-500">
              {isOutOfStock
                ? "Hết hàng"
                : selectedVariant
                  ? `${formatVariantLabel(selectedVariant)} · SL ${safeQuantity}`
                  : `SL ${safeQuantity}`}
            </p>
          </div>

          <Button
            type="button"
            disabled={!ready || isOutOfStock}
            onClick={handleAddToCart}
            className={cn(
              "h-11 shrink-0 rounded-xl px-5 text-sm font-semibold shadow-xs",
              isOutOfStock
                ? "bg-slate-200 text-slate-500"
                : justAdded
                  ? "bg-[#065F46] text-white"
                  : "bg-[#047857] text-white hover:bg-[#065F46]"
            )}
          >
            {isOutOfStock ? (
              "Hết hàng"
            ) : justAdded ? (
              <>
                <Check className="size-4" />
                Đã thêm
              </>
            ) : (
              <>
                <ShoppingBag className="size-4" />
                Thêm vào giỏ
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
