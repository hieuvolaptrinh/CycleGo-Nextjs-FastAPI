import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cache, Suspense } from "react";
import { homeCategories, type Category } from "@/lib/home-categories";
import { apiRequest } from "@/lib/api/client";
import type { StoreProductCardModel } from "@/components/storefront/product-card";
import { StoreSkeleton } from "@/components/storefront/skeleton";
import { RideStory } from "./ride-story";
import { HomeMotion } from "./home-motion";
import { BikeShowcase } from "./bike-showcase";
import { AccessoryStory } from "./accessory-story";
import "./home.css";
import "./cinematic.css";

const bikesHref = "/products?type=bike";
const getBikeLines = cache(async () => {
  try {
    return homeCategories(await apiRequest<Category[]>("/categories", { signal: AbortSignal.timeout(5000) }));
  } catch { return null; }
});
const rideStories = [
  { image: "road", title: "Đường trường", english: "ROAD", description: "Tìm nhịp điệu trên những con đường dài.", query: "đường trường", number: "01" },
  { image: "gravel", title: "Đường sỏi", english: "GRAVEL", description: "Rẽ một hướng khác. Khám phá nhiều hơn.", query: "gravel", number: "02" },
  { image: "trail", title: "Địa hình", english: "MTB", description: "Theo dấu những cung đường chưa biết.", query: "địa hình", number: "03" },
];

export function HomePage() {
  return (
    <HomeMotion>
      <main lang="vi" className="cycle-home">
        <RideStory />
        <div className="home-ticker" aria-label="Tinh thần CycleGo">
          <span>ĐẠP XA HƠN</span><span aria-hidden="true">✳</span><span>KHÁM PHÁ NHIỀU HƠN</span><span aria-hidden="true">✳</span><span>THEO CÁCH CỦA BẠN</span><span aria-hidden="true">✳</span><span className="home-ticker-last">RIDE YOUR OWN WAY</span>
        </div>
        <section id="bo-suu-tap" className="home-section home-collections" aria-labelledby="collection-title">
          <div className="home-section-heading" data-home-reveal>
            <div><p className="home-kicker">01 / CHỌN CUNG ĐƯỜNG</p><h2 id="collection-title">MỖI HÀNH TRÌNH.<br /><span>MỘT CHẤT RIÊNG.</span></h2></div>
            <p className="home-section-description">Từ phố quen đến những lối rẽ mới.<br />Luôn có một chiếc xe hợp với cách bạn đi.</p>
          </div>
          <Suspense fallback={<StoreSkeleton className="h-80" />}><RideCollections /></Suspense>
        </section>
        <Suspense fallback={<div className="home-section"><StoreSkeleton className="h-72" /></div>}><FeaturedProducts /></Suspense>
        <AccessoryStory />
      </main>
    </HomeMotion>
  );
}

async function RideCollections() {
  const categories = await getBikeLines();
  return (
    <div className="home-collection-grid">
      {rideStories.map((ride) => {
        const category = categories?.find((line) => line.image === ride.image);
        const href = category?.href ?? `${bikesHref}&${new URLSearchParams({ q: ride.query })}`;
        return (
          <Link key={ride.image} href={href} className={`home-collection-card home-collection-${ride.image}`} data-home-reveal>
            <div className="home-collection-top"><span>{ride.number} / {ride.english}</span><ArrowUpRight aria-hidden="true" size={21} /></div>
            <div className="home-collection-image"><Image src={`/images/cyclego/${ride.image}.webp`} alt={`Ảnh minh họa xe ${ride.title.toLowerCase()}`} fill sizes="(min-width: 1280px) 400px, (min-width: 768px) 33vw, 90vw" /></div>
            <div className="home-collection-copy"><h3>{category?.name ?? ride.title}</h3><p>{ride.description}</p></div>
          </Link>
        );
      })}
    </div>
  );
}

async function FeaturedProducts() {
  let products: StoreProductCardModel[] = [];
  let unavailable = false;
  try {
    const page = await apiRequest<{ items: StoreProductCardModel[] }>(
      "/products?product_type=bicycle&page_size=6", { signal: AbortSignal.timeout(5000) },
    );
    products = page.items;
  } catch { unavailable = true; }
  return (
    <section id="xe-dang-ban" className="home-section home-featured" aria-labelledby="featured-title">
      <div className="home-section-heading" data-home-reveal>
        <div><p className="home-kicker">02 / TÌM BẠN ĐỒNG HÀNH</p><h2 id="featured-title">SẴN SÀNG CHO<br /><span>VÒNG QUAY MỚI.</span></h2></div>
        <Link href={bikesHref} className="home-text-link">Xem tất cả xe <ArrowUpRight aria-hidden="true" size={21} /></Link>
      </div>
      {products.length ? (
        <BikeShowcase products={products} />
      ) : (
        <div className="home-product-empty"><p role="status">{unavailable ? "Chưa tải được danh sách xe. Bạn có thể thử lại ở cửa hàng." : "Chưa có xe để hiển thị tại đây."}</p><Link href={bikesHref}>Khám phá cửa hàng <ArrowUpRight aria-hidden="true" size={18} /></Link></div>
      )}
    </section>
  );
}
