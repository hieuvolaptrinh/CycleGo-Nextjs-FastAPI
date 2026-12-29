import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, Boxes, ChevronRight, LayoutDashboard, LogOut, MessageCircle, Package,
  PanelLeftClose, PanelLeftOpen, ShoppingBag, Tag, TicketPercent, Users,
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

const SIDEBAR_KEY = "cyclego-admin-sidebar-collapsed";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400";

function readCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_KEY, value ? "1" : "0");
  } catch {
    // Storage unavailable: the toggle still works for this page view.
  }
}

type NavItemProps = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  selected: boolean;
  collapsed: boolean;
};

function NavItem({ href, label, icon: Icon, selected, collapsed }: NavItemProps) {
  return (
    <Link href={href} aria-current={selected ? "page" : undefined} title={collapsed ? label : undefined}
      className={cn(
        "flex min-h-16 min-w-[4.75rem] flex-1 shrink-0 flex-col items-center justify-center gap-1 px-2 font-medium transition-colors lg:min-h-12 lg:min-w-0 lg:flex-none lg:flex-row lg:gap-3 lg:rounded-md lg:px-4",
        collapsed ? "lg:justify-center lg:px-0" : "lg:justify-start",
        selected
          ? "bg-brand-50 text-brand-900 lg:bg-navy-700 lg:text-neutral-0"
          : "text-navy-600 hover:bg-navy-50 lg:text-navy-100 lg:hover:bg-navy-700/60",
        focus,
      )}>
      <Icon aria-hidden className={cn("size-5", selected && "text-brand-700 lg:text-brand-400")} />
      <span className={cn("text-caption whitespace-nowrap lg:text-body-sm", collapsed && "lg:sr-only")}>{label}</span>
    </Link>
  );
}

function AdminNavigation({
  pathname,
  current,
  collapsed,
  onToggle,
}: {
  pathname: string;
  current?: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside className="bg-navy-900 text-neutral-0 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
      <div className={cn("hidden items-center lg:flex", collapsed ? "justify-center px-3 pt-5 pb-6" : "px-5 pt-5 pb-6")}>
        <Link href="/" aria-label="CycleGo – Trang chủ" title="Trang chủ"
          className={cn("flex min-h-11 items-center rounded-md", focus)}>
          <AdminBrand compact={collapsed} />
        </Link>
      </div>
      <nav aria-label="Quản trị" className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-navy-100 bg-bg pb-[env(safe-area-inset-bottom)] lg:static lg:flex-col lg:gap-1.5 lg:overflow-visible lg:border-0 lg:bg-transparent lg:px-3 lg:pb-6">
        <NavItem href="/admin" label="Tổng quan" icon={LayoutDashboard}
          selected={pathname === "/admin"} collapsed={collapsed} />
        <div aria-hidden className="mx-2 mt-3 hidden border-t border-navy-600/60 lg:block" />
        {links.map(({ label, href, icon }) => (
          <NavItem key={href} href={href} label={label} icon={icon}
            selected={current === href} collapsed={collapsed} />
        ))}
      </nav>
      <div className="relative mt-auto hidden lg:block">
        {!collapsed && (
          <svg aria-hidden viewBox="0 0 240 150" className="w-full fill-none stroke-navy-600/50">
            {Array.from({ length: 10 }, (_, i) => (
              <path key={i} d="M-10 38 Q55 6 98 49 T185 38 T270 11" transform={`translate(0 ${i * 10})`} />
            ))}
          </svg>
        )}
        <div className={cn("flex p-3", collapsed ? "justify-center" : "justify-end")}>
          <button type="button" onClick={onToggle} aria-expanded={!collapsed}
            aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            title={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            className={cn("grid min-h-11 min-w-11 place-items-center rounded-md text-navy-200 hover:bg-navy-700 hover:text-neutral-0", focus)}>
            {collapsed
              ? <PanelLeftOpen aria-hidden className="size-5" />
              : <PanelLeftClose aria-hidden className="size-5" />}
          </button>
        </div>
      </div>
    </aside>
  );
}

// Custom page scrollbar: an overlay thumb that takes no layout space, shown while scrolling and hidden after 2s.
function AdminScrollbar() {
  const thumbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    let timer: number | undefined;

    function update() {
      const doc = document.documentElement;
      const viewport = window.innerHeight;
      const max = doc.scrollHeight - viewport;
      if (max <= 0) {
        thumb!.style.display = "none";
        return;
      }
      // The track starts below the sticky header so the thumb never overlaps it.
      const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const track = Math.max(0, viewport - top);
      const height = Math.max(40, (track * viewport) / doc.scrollHeight);
      thumb!.style.display = "block";
      thumb!.style.height = `${height}px`;
      thumb!.style.transform = `translateY(${top + (window.scrollY / max) * (track - height)}px)`;
    }

    function onScroll() {
      update();
      thumb!.setAttribute("data-visible", "true");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => thumb!.removeAttribute("data-visible"), 2000);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      ref={thumbRef}
      aria-hidden
      className="pointer-events-none fixed top-0 right-0.5 z-50 w-1.5 rounded-full bg-[rgb(51_65_85/0.85)] opacity-0 transition-opacity duration-300 data-[visible=true]:opacity-100"
      style={{ display: "none" }}
    />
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
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("admin-autohide-scroll");
    return () => root.classList.remove("admin-autohide-scroll");
  }, []);
  const name = user.full_name?.trim() || user.email || "Thành viên CycleGo";
  const initials = name.split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
  const isCategories = pathname === "/admin/categories" || pathname.startsWith("/admin/categories/");
  const current = links.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    ?? (isCategories ? links[0] : undefined);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    writeCollapsed(next);
  }

  return (
    <div lang="vi" className={cn(
      "min-h-dvh bg-bg-subtle text-fg lg:grid",
      collapsed ? "lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid-cols-[240px_minmax(0,1fr)]",
    )}>
      <AdminNavigation pathname={pathname} current={current?.href} collapsed={collapsed} onToggle={toggleCollapsed} />
      <AdminScrollbar />
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-18 items-center gap-3 border-b border-navy-100 bg-navy-900 px-4 py-3 lg:bg-bg lg:px-8">
          <Link href="/" aria-label="CycleGo – Trang chủ" className={cn("flex min-h-11 shrink-0 items-center rounded-md lg:hidden", focus)}>
            <AdminBrand />
          </Link>
          <div className="hidden items-center gap-2 text-body-sm lg:flex">
            <Link href="/admin" className={cn("flex min-h-11 items-center gap-2 rounded-md font-medium hover:text-brand-900", focus)}>
              <LayoutDashboard aria-hidden className="size-4" /> Tổng quan
            </Link>
            {current && (
              isCategories ? (
                <>
                  <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                  <Link href={current.href} className={cn("rounded-md font-medium hover:text-brand-900", focus)}>
                    {current.label}
                  </Link>
                  <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                  <span>Danh mục</span>
                </>
              ) : (
                <>
                  <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                  {current.label}
                </>
              )
            )}
          </div>
          <details className="relative ml-auto min-w-0 [&_summary::-webkit-details-marker]:hidden">
            <summary className={cn("flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md lg:gap-3", focus)}>
              <span aria-hidden className="hidden size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-body-sm font-semibold text-brand-900 sm:grid">{initials}</span>
              <span className="min-w-0 text-right text-body-sm lg:text-left">
                <span className="block max-w-52 font-semibold wrap-anywhere text-neutral-0 sm:truncate lg:text-fg" title={user.email || undefined}>{name}</span>
                <span className="block text-caption text-navy-200 lg:text-fg-muted">Quản trị viên</span>
              </span>
            </summary>
            <div className="absolute top-full right-0 z-30 mt-2 w-48 rounded-md border border-navy-100 bg-neutral-0 p-1 shadow-lg">
              <button
                type="button" onClick={onSignOut} disabled={signingOut}
                className={cn("flex min-h-11 w-full items-center gap-2 rounded px-3 text-left text-body-sm font-medium text-fg hover:bg-bg-subtle disabled:opacity-50", focus)}
              >
                <LogOut aria-hidden className="size-4" />
                {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
              </button>
            </div>
          </details>
        </header>
        <main className="px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:p-8 lg:[zoom:0.9]">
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
