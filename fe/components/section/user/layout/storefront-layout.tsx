import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUp, ArrowUpRight, Bike, LifeBuoy } from "lucide-react";

import { AuthSuccessNotice } from "@/components/section/user/auth/use-auth-success";
import { CartDrawer } from "@/components/section/user/cart/cart-drawer";
import { CartProvider } from "@/components/section/user/cart/cart-provider";
import { StorefrontAccountMenu } from "./storefront-account-menu";
import { StorefrontSearch } from "./storefront-search";
import { CopyrightYear } from "./copyright-year";
import { ChatWidget } from "@/components/section/user/chat/chat-widget";
import { StorefrontHeaderContent } from "./storefront-header-content";

const shopLinks = [
  { label: "Xe đạp", href: "/products?type=bike" },
  { label: "Phụ kiện", href: "/products?type=part" },
  { label: "Khuyến mãi", href: "/promotions" },
];

const cartLink = { label: "Giỏ hàng", href: "/cart" };

const footerGroups = [
  {
    label: "Dòng xe",
    links: [
      { label: "Tất cả xe đạp", href: "/products?type=bike" },
      { label: "Xe địa hình", href: "/products?type=bike&q=%C4%91%E1%BB%8Ba+h%C3%ACnh" },
      { label: "Xe đường trường", href: "/products?type=bike&q=%C4%91%C6%B0%E1%BB%9Dng+tr%C6%B0%E1%BB%9Dng" },
      { label: "Xe gravel", href: "/products?type=bike&q=gravel" },
    ],
  },
  {
    label: "Mua sắm",
    links: [
      { label: "Tất cả sản phẩm", href: "/products" },
      ...shopLinks.slice(1),
      cartLink,
    ],
  },
  {
    label: "Hướng dẫn",
    links: [
      { label: "Chọn xe và cỡ khung", href: "/support#bike-fit" },
      { label: "Kiểm tra linh kiện", href: "/support#part-compatibility" },
      { label: "Giỏ hàng và đơn hàng", href: "/support#orders" },
    ],
  },
  {
    label: "Tài khoản",
    links: [
      { label: "Tổng quan tài khoản", href: "/account" },
      { label: "Lịch sử đơn hàng", href: "/account/orders" },
      { label: "Địa chỉ giao hàng", href: "/account/addresses" },
    ],
  },
];

const contentId = "storefront-content";

export function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <div id="storefront-top" lang="vi" className="storefront-shell flex min-h-screen flex-1 flex-col bg-white font-sans text-zinc-950">
        <StorefrontHeader />
        <div id={contentId} tabIndex={-1} className="flex flex-1 scroll-mt-44 flex-col md:scroll-mt-32 xl:scroll-mt-20 max-md:relative">
          {children}
          <Suspense fallback={null}><ChatWidget /></Suspense>
        </div>
        <Suspense fallback={null}><AuthSuccessNotice /></Suspense>
        <StorefrontFooter />
      </div>
    </CartProvider>
  );
}

function BrandLink() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-2.5 rounded-lg">
      <span className="grid size-9 place-items-center rounded-xl bg-[#173350] text-white">
        <Bike aria-hidden="true" className="size-5" />
      </span>
      <span className="text-[1.4rem] leading-none font-bold tracking-[-0.065em]">
        CycleGo
      </span>
    </Link>
  );
}

function StorefrontHeader() {
  const shop = <ShopHeaderContent />;

  return (
    <header lang="vi" className="storefront-header sticky top-0 z-30 border-b border-zinc-200 bg-white">
      <a
        href={`#${contentId}`}
        className="sr-only z-10 rounded-lg bg-[#173350] px-4 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Đến nội dung chính
      </a>
      <Suspense fallback={shop}>
        <StorefrontHeaderContent shop={shop} auth={<AuthHeaderContent />} />
      </Suspense>
    </header>
  );
}

function AuthHeaderContent() {
  return (
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLink />
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-navy-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700">
          <ArrowLeft aria-hidden="true" className="size-4" /> Về cửa hàng
        </Link>
      </div>
  );
}

function ShopHeaderContent() {
  return (
      <div className="storefront-header-inner mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-4 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-5 lg:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto_auto] xl:gap-x-8">
        <div className="flex h-16 items-center md:h-18">
          <BrandLink />
        </div>
        <StorefrontSearch />
        <nav
          aria-label="Điều hướng chính"
          className="col-span-2 row-start-3 flex min-w-0 items-center justify-between gap-x-2 overflow-x-auto border-t border-zinc-100 md:col-span-3 md:row-start-2 md:justify-center md:gap-x-8 xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:border-0"
        >
          {[...shopLinks, cartLink].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center rounded-sm px-1 text-xs font-semibold whitespace-nowrap text-zinc-700 hover:text-[#173350] sm:text-sm md:px-0"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="storefront-header-actions col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-2 md:col-start-3 xl:col-start-4">
          <StorefrontAccountMenu />
          <CartDrawer className="min-h-11" />
        </div>
      </div>
  );
}

function StorefrontFooter() {
  return (
    <footer lang="vi" className="storefront-footer border-t border-white/10 bg-[#141b18] text-[#f7f5ed]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-white/15 py-7 sm:py-9">
          <div>
            <BrandLink />
            <p className="mt-2 text-sm text-[#c7d0c8]">Xe đạp và phụ kiện cho mọi hành trình.</p>
          </div>
          <Link href="/support" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold hover:border-[#ff936c] hover:text-[#ffb298] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff936c]">
            <LifeBuoy aria-hidden="true" className="size-4" />
            Trung tâm hỗ trợ
            <ArrowUpRight aria-hidden="true" className="ml-1 size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 py-7 md:grid-cols-4 md:gap-x-8 md:py-10">
          {footerGroups.map(({ label, links }) => <FooterLinks key={label} label={label} links={links} />)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 py-4 pr-12 text-xs text-[#c7d0c8] sm:pr-0">
          <p>© <CopyrightYear /> CycleGo</p>
          <a href="#storefront-top" className="inline-flex min-h-11 items-center gap-2 rounded-sm hover:text-[#ffb298] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff936c]">
            Về đầu trang <ArrowUp aria-hidden="true" className="size-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}

function FooterLinks({ links, label }: { links: typeof shopLinks; label: string }) {
  return (
    <nav aria-label={label}>
      <h2 className="text-sm font-bold text-[#f7f5ed]">{label}</h2>
      <ul className="mt-2">
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-10 items-center rounded-sm text-sm text-[#c7d0c8] hover:text-[#ffb298] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff936c]"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
