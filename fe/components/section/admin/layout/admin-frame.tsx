import Link from "next/link";
import {
  ArrowUpRight, Boxes, ChevronRight, LayoutDashboard, LogOut, MessageCircle, Package,
  ShoppingBag, Store, Tag, TicketPercent, Users,
} from "lucide-react";
import type { AuthUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminBrand } from "./admin-brand";

const links = [
  { label: "Sản phẩm", href: "/admin/products", icon: Package },
  { label: "Thương hiệu", href: "/admin/brands", icon: Tag },
  { label: "Kho", href: "/admin/inventory", icon: Boxes },
  { label: "Đơn hàng", href: "/admin/orders", icon: ShoppingBag },
  { label: "Ưu đãi", href: "/admin/promotions", icon: TicketPercent },
  { label: "Khách", href: "/admin/customers", icon: Users },
  { label: "Chatbot", href: "/admin/rag", icon: MessageCircle },
];

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400";

function AdminNavigation({ current }: { current?: string }) {
  return (
    <aside className="bg-navy-900 text-neutral-0 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
      <Link href="/admin" aria-label="CycleGo – Tổng quan quản trị"
        className={cn("m-5 hidden min-h-11 items-center rounded-md lg:flex", focus)}>
        <AdminBrand />
      </Link>
      <div className="mx-5 hidden border-t border-navy-600/60 pt-7 pb-3 text-caption font-medium tracking-widest text-navy-200 uppercase lg:block">
        Quản lý cửa hàng
      </div>
      <nav aria-label="Quản trị" className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-navy-100 bg-bg pb-[env(safe-area-inset-bottom)] lg:static lg:flex-col lg:gap-1.5 lg:overflow-visible lg:border-0 lg:bg-transparent lg:px-3 lg:pb-6">
        {links.map(({ label, href, icon: Icon }) => {
          const selected = current === href;
          return (
            <Link key={href} href={href} aria-current={selected ? "page" : undefined}
              className={cn(
                "flex min-h-16 min-w-[4.75rem] flex-1 shrink-0 flex-col items-center justify-center gap-1 px-2 font-medium transition-colors lg:min-h-12 lg:min-w-0 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-4",
                selected
                  ? "bg-brand-50 text-brand-900 lg:bg-navy-700 lg:text-neutral-0"
                  : "text-navy-600 hover:bg-navy-50 lg:text-navy-100 lg:hover:bg-navy-700/60",
                focus,
              )}>
              <Icon aria-hidden className={cn("size-5", selected && "text-brand-700 lg:text-brand-400")} />
              <span className="text-caption whitespace-nowrap lg:text-body-sm">{label}</span>
              {selected && <span aria-hidden className="ml-auto hidden size-1.5 rounded-full bg-brand-400 lg:block" />}
            </Link>
          );
        })}
      </nav>
      <div className="relative mt-auto hidden lg:block">
        <svg aria-hidden viewBox="0 0 240 150" className="w-full fill-none stroke-navy-600/50">
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d="M-10 38 Q55 6 98 49 T185 38 T270 11" transform={`translate(0 ${i * 10})`} />
          ))}
        </svg>
        <Link href="/" className={cn("mx-4 my-5 flex min-h-11 items-center gap-3 rounded-md px-3 text-body-sm text-navy-100 hover:bg-navy-700", focus)}>
          <Store aria-hidden className="size-5" /> Về cửa hàng <ArrowUpRight aria-hidden className="ml-auto size-4" />
        </Link>
      </div>
    </aside>
  );
}

type AdminFrameProps = {
  children: React.ReactNode;
  pathname: string;
  user: AuthUser;
  signingOut: boolean;
  signOutError: string;
  onSignOut: () => void;
};

export function AdminFrame({ children, pathname, user, signingOut, signOutError, onSignOut }: AdminFrameProps) {
  const name = user.full_name?.trim() || user.email || "Thành viên CycleGo";
  const initials = name.split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
  const current = links.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    ?? (pathname === "/admin/categories" ? links[0] : undefined);

  return (
    <div lang="vi" className="min-h-dvh bg-bg-subtle text-fg lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <AdminNavigation current={current?.href} />
      <div className="min-w-0">
        <header className="flex min-h-18 items-center gap-3 border-b border-navy-100 bg-navy-900 px-4 py-3 lg:bg-bg lg:px-8">
          <Link href="/admin" aria-label="CycleGo – Tổng quan quản trị" className={cn("flex min-h-11 shrink-0 items-center rounded-md lg:hidden", focus)}>
            <AdminBrand />
          </Link>
          <div className="hidden items-center gap-2 text-body-sm lg:flex">
            <Link href="/admin" className={cn("flex min-h-11 items-center gap-2 rounded-md font-medium hover:text-brand-900", focus)}>
              <LayoutDashboard aria-hidden className="size-4" /> Tổng quan
            </Link>
            {current && <><ChevronRight aria-hidden className="size-4 text-fg-muted" />{current.label}</>}
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-2 lg:gap-3">
            <span aria-hidden className="hidden size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-body-sm font-semibold text-brand-900 sm:grid">{initials}</span>
            <div className="min-w-0 text-right text-body-sm lg:text-left">
              <p className="max-w-52 font-semibold wrap-anywhere text-neutral-0 sm:truncate lg:text-fg" title={user.email || undefined}>{name}</p>
              <p className="text-caption text-navy-200 lg:text-fg-muted">Quản trị viên</p>
            </div>
            <button
              type="button" onClick={onSignOut} disabled={signingOut} aria-label="Đăng xuất"
              className={cn("flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md font-medium text-neutral-0 disabled:opacity-50 lg:ml-2 lg:border lg:border-navy-100 lg:px-4 lg:text-fg lg:hover:bg-navy-50", focus)}
            >
              <LogOut aria-hidden className="size-4" />
              <span className="hidden text-body-sm lg:inline">{signingOut ? "Đang đăng xuất…" : "Đăng xuất"}</span>
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1200px] px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:p-8">
          {signOutError && <p role="alert" className="mb-5 text-body-sm text-danger-600">{signOutError}</p>}
          {children}
          <Link href="/" className={cn("mt-4 inline-flex min-h-11 items-center gap-2 rounded-md text-body-sm font-medium lg:hidden", focus)}>
            Về cửa hàng <ArrowUpRight aria-hidden className="size-4" />
          </Link>
        </main>
      </div>
    </div>
  );
}
