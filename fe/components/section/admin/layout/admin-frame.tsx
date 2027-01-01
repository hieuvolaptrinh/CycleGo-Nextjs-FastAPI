"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowUpRight,
  BookOpenText,
  Boxes,
  ChevronRight,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Sparkles,
  Sun,
  Tag,
  TicketPercent,
  Users,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { AuthUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminBrand } from "./admin-brand";

export type AdminNavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  badge?: string;
};

export type AdminNavGroup = {
  id: string;
  title: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "overview",
    title: "Tổng quan",
    items: [{ label: "Bảng điều khiển", href: "/admin", icon: LayoutDashboard }],
  },
  {
    id: "catalog",
    title: "Sản phẩm & Kho",
    items: [
      { label: "Sản phẩm", href: "/admin/products", icon: Package },
      { label: "Danh mục", href: "/admin/categories", icon: FolderTree },
      { label: "Thương hiệu", href: "/admin/brands", icon: Tag },
      { label: "Kho hàng", href: "/admin/inventory", icon: Boxes },
    ],
  },
  {
    id: "sales",
    title: "Bán hàng & Khách",
    items: [
      { label: "Đơn hàng", href: "/admin/orders", icon: ShoppingBag },
      { label: "Khách hàng", href: "/admin/customers", icon: Users },
      { label: "Ưu đãi", href: "/admin/promotions", icon: TicketPercent },
    ],
  },
  {
    id: "ai",
    title: "Hỗ trợ",
    items: [
      { label: "Trợ lý AI", href: "/admin/ai", icon: Sparkles },
      { label: "Kho tri thức RAG", href: "/admin/rag", icon: BookOpenText },
    ],
  },
];

const ALL_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

const MOBILE_BAR_ITEMS: AdminNavItem[] = [
  { label: "Tổng quan", href: "/admin", icon: LayoutDashboard },
  { label: "Sản phẩm", href: "/admin/products", icon: Package },
  { label: "Đơn hàng", href: "/admin/orders", icon: ShoppingBag },
  { label: "Trợ lý AI", href: "/admin/ai", icon: Sparkles },
];

const SIDEBAR_KEY = "cyclego-admin-sidebar-collapsed";
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400";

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
    // Storage unavailable: the toggle still works for this view.
  }
}

function isNavSelected(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ThemeToggleButton({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const label = isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-navy-200/30 px-2.5 text-caption font-normal transition-colors lg:border-border/80 lg:bg-bg lg:text-fg lg:hover:border-navy-200 lg:hover:bg-bg-subtle",
        "text-neutral-0 hover:bg-navy-700",
        compact ? "size-8 px-0" : "px-2.5",
        focus,
      )}
    >
      {isDark ? (
        <Sun aria-hidden className="size-4 text-brand-400" />
      ) : (
        <Moon aria-hidden className="size-4 text-brand-400 lg:text-navy-600" />
      )}
      {!compact && <span className="hidden sm:inline">{isDark ? "Sáng" : "Tối"}</span>}
    </button>
  );
}

function SidebarNavContent({
  pathname,
  collapsed,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Điều hướng quản trị" className="flex flex-1 flex-col gap-5 px-2.5 pb-4">
      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.id} className="space-y-0.5">
          {!collapsed ? (
            <p className="px-2.5 pb-1 text-[11px] font-normal tracking-wide text-navy-200/60">
              {group.title}
            </p>
          ) : (
            <div aria-hidden className="mx-2 my-2 border-t border-white/10" />
          )}
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon, badge }) => {
              const selected = isNavSelected(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={selected ? "page" : undefined}
                    title={collapsed ? label : undefined}
                    className={cn(
                      "group relative flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-[13.5px] transition-colors",
                      collapsed ? "justify-center px-0" : "justify-start",
                      selected
                        ? "bg-white/[0.11] font-medium text-white before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-brand-400"
                        : "font-normal text-navy-100/75 hover:bg-white/[0.06] hover:text-white",
                      focus,
                    )}
                  >
                    <Icon
                      aria-hidden
                      className={cn(
                        "size-4 shrink-0 transition-colors",
                        selected ? "text-brand-400" : "text-navy-200/80 group-hover:text-brand-400",
                      )}
                    />
                    <span className={cn("truncate", collapsed && "sr-only")}>{label}</span>
                    {badge && !collapsed ? (
                      <span
                        className={cn(
                          "ml-auto rounded-full px-1.5 py-0.5 text-caption font-semibold",
                          selected
                            ? "bg-white/20 text-white"
                            : "bg-brand-600/25 text-brand-400",
                        )}
                      >
                        {badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function DesktopSidebar({
  pathname,
  collapsed,
  onToggle,
}: {
  pathname: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside className="hidden bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-sidebar-border">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-white/[0.08]",
          collapsed ? "justify-center px-2" : "justify-between px-3.5",
        )}
      >
        <Link
          href="/admin"
          aria-label="CycleGo Quản trị"
          title="CycleGo Quản trị"
          className={cn("flex min-h-9 items-center rounded-md", focus)}
        >
          <AdminBrand compact={collapsed} />
        </Link>
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label="Thu gọn thanh điều hướng"
            title="Thu gọn thanh điều hướng"
            className={cn(
              "grid size-8 place-items-center rounded-[8px] text-navy-200/75 transition-colors hover:bg-white/[0.08] hover:text-white",
              focus,
            )}
          >
            <PanelLeftClose aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pt-3.5">
        <SidebarNavContent pathname={pathname} collapsed={collapsed} />
        <div className="mx-2.5 mt-2 border-t border-white/[0.08] pt-3 pb-14">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1">
              <Link
                href="/"
                aria-label="Mở cửa hàng CycleGo"
                title="Mở cửa hàng CycleGo"
                className={cn(
                  "grid size-8 place-items-center rounded-[8px] text-navy-200/80 transition-colors hover:bg-white/[0.08] hover:text-white",
                  focus,
                )}
              >
                <ArrowUpRight aria-hidden className="size-4 text-brand-400" />
              </Link>
              <button
                type="button"
                onClick={onToggle}
                aria-expanded={!collapsed}
                aria-label="Mở rộng thanh điều hướng"
                title="Mở rộng thanh điều hướng"
                className={cn(
                  "grid size-8 place-items-center rounded-[8px] text-navy-200/75 transition-colors hover:bg-white/[0.08] hover:text-white",
                  focus,
                )}
              >
                <PanelLeftOpen aria-hidden className="size-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/"
              className={cn(
                "flex h-9 items-center justify-between rounded-[8px] px-2.5 text-[13px] font-normal text-navy-100/80 transition-colors hover:bg-white/[0.07] hover:text-white",
                focus,
              )}
            >
              <span>Mở cửa hàng</span>
              <ArrowUpRight aria-hidden className="size-3.5 text-brand-400" />
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}

// Subtle overlay scroll thumb that does not shift page width.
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
      className="pointer-events-none fixed top-0 right-0.5 z-50 w-1.5 rounded-full bg-navy-400/50 opacity-0 transition-opacity duration-300 data-[visible=true]:opacity-100"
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

export function AdminFrame({
  children,
  pathname,
  user,
  signingOut,
  signOutError,
  onSignOut,
}: AdminFrameProps) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("admin-autohide-scroll");
    return () => root.classList.remove("admin-autohide-scroll");
  }, []);

  const name = user.full_name?.trim() || user.email || "Quản trị viên CycleGo";
  const initials =
    name
      .split(/\s+/)
      .slice(-2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "AD";

  const currentItem = ALL_NAV_ITEMS.find(
    ({ href }) => href !== "/admin" && isNavSelected(pathname, href),
  );
  const subDetailSegment =
    currentItem && pathname.length > currentItem.href.length + 1
      ? decodeURIComponent(pathname.slice(currentItem.href.length + 1))
      : null;

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    writeCollapsed(next);
  }

  return (
    <div
      lang="vi"
      className={cn(
        "min-h-dvh bg-bg-subtle text-fg transition-colors lg:grid [&_svg]:stroke-[1.6]",
        collapsed
          ? "lg:grid-cols-[68px_minmax(0,1fr)]"
          : "lg:grid-cols-[228px_minmax(0,1fr)]",
      )}
    >
      <DesktopSidebar pathname={pathname} collapsed={collapsed} onToggle={toggleCollapsed} />
      <AdminScrollbar />

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/75 bg-sidebar px-4 text-sidebar-foreground lg:bg-bg lg:px-6 lg:text-fg">
          {/* Mobile menu trigger */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              aria-label="Mở menu quản trị"
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-lg text-white hover:bg-white/10 lg:hidden",
                focus,
              )}
            >
              <Menu aria-hidden className="size-5" />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-72 flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetHeader className="border-b border-white/10 px-4 py-4">
                <SheetTitle className="flex items-center gap-2 text-white">
                  <AdminBrand />
                </SheetTitle>
                <SheetDescription className="text-caption text-navy-200">
                  Hệ thống quản trị CycleGo
                </SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto pt-4">
                <SidebarNavContent
                  pathname={pathname}
                  collapsed={false}
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </div>
              <div className="border-t border-white/10 p-3">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-10 items-center justify-between rounded-lg bg-white/5 px-3 text-caption font-medium text-navy-100 hover:bg-white/10 hover:text-white"
                >
                  <span>Về cửa hàng</span>
                  <ArrowUpRight aria-hidden className="size-4 text-brand-400" />
                </Link>
              </div>
            </SheetContent>
          </Sheet>

          <Link
            href="/admin"
            aria-label="CycleGo – Quản trị"
            className={cn("flex min-h-10 shrink-0 items-center rounded-md lg:hidden", focus)}
          >
            <AdminBrand compact />
          </Link>

          {/* Breadcrumb on desktop */}
          <nav aria-label="Đường dẫn trang quản trị" className="hidden items-center gap-1.5 text-body-sm lg:flex">
            <Link
              href="/admin"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg",
                pathname === "/admin" && "text-navy-900 font-semibold",
                focus,
              )}
            >
              <LayoutDashboard aria-hidden className="size-4 text-brand-600" />
              <span>Tổng quan</span>
            </Link>
            {currentItem ? (
              <>
                <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                <Link
                  href={currentItem.href}
                  className={cn(
                    "rounded-md px-2 py-1 font-medium transition-colors hover:bg-bg-subtle",
                    subDetailSegment ? "text-fg-muted hover:text-fg" : "font-semibold text-navy-900",
                    focus,
                  )}
                >
                  {currentItem.label}
                </Link>
              </>
            ) : null}
            {subDetailSegment ? (
              <>
                <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                <span className="max-w-48 truncate font-mono text-caption font-semibold text-navy-900">
                  {subDetailSegment}
                </span>
              </>
            ) : null}
          </nav>

          {/* Right actions */}
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/admin/ai"
              className={cn(
                "hidden h-8 items-center gap-1.5 rounded-[8px] border border-border/80 bg-bg px-2.5 text-caption font-normal text-fg transition-colors hover:border-navy-200 hover:bg-bg-subtle md:inline-flex",
                focus,
              )}
            >
              <Sparkles aria-hidden className="size-3.5 text-brand-600" />
              <span>Trợ lý AI</span>
            </Link>

            <ThemeToggleButton />

            <details className="relative min-w-0 [&_summary::-webkit-details-marker]:hidden">
              <summary
                className={cn(
                  "flex h-8 cursor-pointer list-none items-center gap-2 rounded-[8px] px-1.5 transition-colors hover:bg-white/10 lg:hover:bg-bg-subtle",
                  focus,
                )}
              >
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white"
                >
                  {initials}
                </span>
                <span className="hidden min-w-0 text-left sm:block">
                  <span
                    className="block max-w-40 truncate text-caption font-semibold text-white lg:text-fg"
                    title={user.email || undefined}
                  >
                    {name}
                  </span>
                  <span className="block text-caption text-navy-200 lg:text-fg-muted">
                    Quản trị viên
                  </span>
                </span>
              </summary>
              <div className="absolute top-full right-0 z-40 mt-2 w-56 rounded-xl border border-border bg-bg p-1.5 text-fg shadow-md">
                <div className="border-b border-border px-3 py-2">
                  <p className="truncate text-caption font-semibold text-navy-900">{name}</p>
                  {user.email ? (
                    <p className="truncate text-caption text-fg-muted">{user.email}</p>
                  ) : null}
                </div>
                <Link
                  href="/"
                  className={cn(
                    "mt-1 flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-body-sm font-medium text-fg hover:bg-bg-subtle",
                    focus,
                  )}
                >
                  <span>Về cửa hàng</span>
                  <ArrowUpRight aria-hidden className="size-4 text-fg-muted" />
                </Link>
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={signingOut}
                  className={cn(
                    "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-body-sm font-medium text-danger-600 hover:bg-danger-50 disabled:opacity-50",
                    focus,
                  )}
                >
                  <LogOut aria-hidden className="size-4" />
                  {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                </button>
              </div>
            </details>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-6 lg:pb-10">
          {signOutError ? (
            <p role="alert" className="mb-4 rounded-lg bg-danger-50 px-4 py-3 text-body-sm text-danger-600">
              {signOutError}
            </p>
          ) : null}
          {children}
        </main>

        {/* Mobile bottom quick navigation */}
        <nav
          aria-label="Điều hướng nhanh trên di động"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-bg px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {MOBILE_BAR_ITEMS.map(({ href, label, icon: Icon }) => {
            const selected = isNavSelected(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex min-h-14 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-caption font-medium transition-colors",
                  selected ? "text-brand-600" : "text-fg-muted hover:text-fg",
                )}
              >
                <Icon aria-hidden className="size-5" />
                <span className="max-w-full truncate px-1 text-caption">{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-h-14 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-caption font-medium text-fg-muted hover:text-fg"
          >
            <Menu aria-hidden className="size-5" />
            <span className="text-caption">Thêm</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
