import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Bike } from "lucide-react";

import { AuthSuccessNotice } from "@/components/section/user/auth/use-auth-success";
import { CartDrawer } from "@/components/section/user/cart/cart-drawer";
import { CartProvider } from "@/components/section/user/cart/cart-provider";
import { StorefrontAccountMenu } from "./storefront-account-menu";
import { StorefrontSearch } from "./storefront-search";
import { ChatWidget } from "@/components/section/user/chat/chat-widget";

const shopLinks = [
  { label: "Xe đạp", href: "/products?type=bike" },
  { label: "Phụ kiện", href: "/products?type=part" },
  { label: "Khuyến mãi", href: "/promotions" },
];

const supportLink = { label: "Hỗ trợ", href: "/support" };

const cartLink = { label: "Giỏ hàng", href: "/cart" };

const helpLinks = [
  supportLink,
  { label: "Tài khoản", href: "/account" },
  cartLink,
];

const contentId = "storefront-content";

export function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <div lang="vi" className="flex min-h-screen flex-1 flex-col bg-white font-sans text-zinc-950">
        <StorefrontHeader />
        <div id={contentId} tabIndex={-1} className="flex flex-1 scroll-mt-44 flex-col md:scroll-mt-32 xl:scroll-mt-20">
          {children}
        </div>
        <Suspense fallback={null}><AuthSuccessNotice /></Suspense>
        <StorefrontFooter />
        <ChatWidget />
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
  return (
    <header lang="vi" className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
      <a
        href={`#${contentId}`}
        className="sr-only z-10 rounded-lg bg-[#173350] px-4 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Đến nội dung chính
      </a>
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center px-4 sm:px-6 md:grid-cols-[auto_1fr_auto] md:gap-x-5 lg:px-8 xl:grid-cols-[auto_1fr_auto_auto] xl:gap-x-8">
        <div className="flex h-16 items-center md:h-18">
          <BrandLink />
        </div>
        <StorefrontSearch />
        <nav
          aria-label="Điều hướng chính"
          className="col-span-2 row-start-3 flex min-w-0 items-center justify-between gap-x-3 border-t border-zinc-100 md:col-span-3 md:row-start-2 md:justify-center md:gap-x-8 xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:border-0"
        >
          {[...shopLinks, cartLink].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center rounded-sm px-1 text-sm font-semibold text-zinc-700 hover:text-[#173350] md:px-0"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 md:col-start-3 xl:col-start-4">
          <StorefrontAccountMenu />
          <CartDrawer className="min-h-11" />
        </div>
      </div>
    </header>
  );
}

function StorefrontFooter() {
  return (
    <footer lang="vi" className="bg-[#152c48] text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-10 md:grid-cols-[2fr_1fr_1fr] md:py-13">
          <div className="col-span-2 md:col-span-1">
            <BrandLink />
          </div>
          <div>
            <h2 className="text-sm font-bold">Mua sắm</h2>
            <FooterLinks links={shopLinks} label="Liên kết mua sắm" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Trợ giúp</h2>
            <FooterLinks links={helpLinks} label="Liên kết trợ giúp" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-emerald-100 py-5 text-xs text-slate-200">
          <p>© CycleGo</p>
          <Link href="/admin" className="hover:text-emerald-800 hover:underline">Trang quản trị</Link>
        </div>
      </div>
    </footer>
  );
}

function FooterLinks({ links, label }: { links: typeof shopLinks; label: string }) {
  return (
    <nav aria-label={label} className="mt-2">
      <ul>
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-9 items-center rounded-sm text-sm text-slate-200 hover:text-white hover:underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
