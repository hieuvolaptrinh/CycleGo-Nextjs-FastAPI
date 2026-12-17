import type { ReactNode } from "react";
import Link from "next/link";
import { Bike, UserRound } from "lucide-react";

import { CartDrawer } from "@/components/section/user/cart/cart-drawer";

const shopLinks = [
  { label: "Bikes", href: "/products?type=bike" },
  { label: "Components", href: "/products?type=part" },
  { label: "Deals", href: "/promotions" },
];

const supportLink = { label: "Support", href: "/support" };

const helpLinks = [
  supportLink,
  { label: "Your account", href: "/account" },
  { label: "Your cart", href: "/cart" },
];

const contentId = "storefront-content";

export function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-white [font-family:var(--font-geist-sans,Arial),sans-serif] text-zinc-950">
      <StorefrontHeader />
      <div id={contentId} tabIndex={-1} className="flex flex-1 scroll-mt-28 flex-col">
        {children}
      </div>
      <StorefrontFooter />
    </div>
  );
}

function BrandLink() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-2.5 rounded-lg">
      <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white">
        <Bike aria-hidden="true" className="size-5" />
      </span>
      <span className="text-[1.4rem] leading-none font-bold tracking-[-0.065em]">
        Cycle<span className="text-emerald-700">Go</span>
      </span>
    </Link>
  );
}

function StorefrontHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
      <a
        href={`#${contentId}`}
        className="sr-only z-10 rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
        <div className="flex h-16 items-center md:h-18">
          <BrandLink />
        </div>
        <nav
          aria-label="Main navigation"
          className="col-span-2 row-start-2 flex min-w-0 items-center justify-between gap-x-3 border-t border-zinc-100 md:col-span-1 md:col-start-2 md:row-start-1 md:gap-x-8 md:border-0"
        >
          {[...shopLinks, supportLink].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center rounded-sm px-1 text-sm font-semibold text-zinc-700 hover:text-emerald-700 md:px-0"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 md:col-start-3">
          <Link
            href="/account"
            aria-label="Your account"
            className="grid size-11 place-items-center rounded-full text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <UserRound aria-hidden="true" className="size-5" />
          </Link>
          <CartDrawer className="min-h-11" />
        </div>
      </div>
    </header>
  );
}

function StorefrontFooter() {
  return (
    <footer className="border-t border-emerald-100 bg-emerald-50/70">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-10 md:grid-cols-[2fr_1fr_1fr] md:py-13">
          <div className="col-span-2 md:col-span-1">
            <BrandLink />
          </div>
          <div>
            <h2 className="text-sm font-bold">Shop</h2>
            <FooterLinks links={shopLinks} label="Shop links" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Help</h2>
            <FooterLinks links={helpLinks} label="Help links" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-emerald-100 py-5 text-xs text-zinc-600">
          <p>© CycleGo</p>
          <Link href="/admin" className="hover:text-emerald-800 hover:underline">Admin demo</Link>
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
              className="inline-flex min-h-9 items-center rounded-sm text-sm text-zinc-600 hover:text-emerald-800 hover:underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
