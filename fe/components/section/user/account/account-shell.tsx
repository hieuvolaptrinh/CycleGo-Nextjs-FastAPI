"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeft, LogOut, MapPin, Package, UserRound } from "lucide-react";
import { useShop } from "@/lib/storefront/store";
import { primaryAction, textAction } from "../auth/form-ui";
import { useAuthSuccess } from "../auth/use-auth-success";

const accountLinks = [
  { href: "/account", label: "Hồ sơ", icon: UserRound },
  { href: "/account/addresses", label: "Địa chỉ", icon: MapPin },
  { href: "/account/orders", label: "Đơn hàng", icon: Package },
];

export function AccountLoading() {
  return <p role="status" className="mx-auto max-w-6xl px-4 py-16 text-sm text-zinc-600 sm:px-6">Đang tải tài khoản…</p>;
}

export function AccountShell({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const { ready, state, signOut, refreshAccount } = useShop();
  const pathname = usePathname();
  const router = useRouter();
  const { showSuccess } = useAuthSuccess("Đăng xuất thành công", false);

  if (!ready) return <AccountLoading />;

  if (state.accountError) return (
    <main lang="vi" className="mx-auto max-w-6xl px-4 py-16">
      <p role="alert" className="text-red-700">Không thể tải tài khoản. Vui lòng thử lại.</p>
      <button type="button" className={primaryAction} onClick={() => void refreshAccount()}>Thử lại</button>
    </main>
  );

  if (!state.profile) {
    const next = pathname || "/account";
    return (
      <main lang="vi" className="bg-zinc-50 px-4 py-12 sm:py-20">
        <section className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-800">
            <UserRound aria-hidden="true" className="size-6" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-emerald-950">Tài khoản của tôi</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">Đăng nhập để quản lý hồ sơ, địa chỉ giao hàng và theo dõi đơn hàng.</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-4">
            <Link className={primaryAction} href={{ pathname: "/sign-in", query: { next } }}>Đăng nhập</Link>
            <Link className={textAction} href={{ pathname: "/sign-up", query: { next } }}>Tạo tài khoản</Link>
          </div>
        </section>
      </main>
    );
  }

  async function leaveAccount() {
    const { revoked } = await signOut();
    if (revoked) showSuccess("/");
    else router.replace("/");
  }

  return (
    <main lang="vi" className="bg-zinc-50 text-zinc-900 print:bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 print:max-w-none print:p-0">
        {compact ? <h1 className="mb-4 text-xl font-semibold text-navy-900">Tài khoản của tôi</h1> :
        <header className="mb-5 rounded-3xl bg-navy-900 px-6 py-6 text-white shadow-sm sm:px-8 sm:py-8 print:hidden">
          <Link className={`mb-3 inline-flex items-center gap-2 text-sm font-medium text-white/80 hover:text-white`} href="/">
            <ArrowLeft aria-hidden="true" className="size-4" /> Về cửa hàng
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Tài khoản của tôi</h1>
        </header>}
        <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] print:block">
          <aside className="min-w-0 rounded-2xl border border-navy-100 bg-white p-2 shadow-sm md:sticky md:top-24 print:hidden">
            <nav aria-label="Điều hướng tài khoản" className="grid grid-cols-3 gap-1 md:grid-cols-1">
              {accountLinks.map(({ href, label, icon: Icon }) => {
                const selected = pathname === href || (href !== "/account" && pathname?.startsWith(`${href}/`));
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={selected ? "page" : undefined}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-700 md:justify-start md:px-3 ${selected ? "bg-navy-900 text-white" : "text-zinc-700 hover:bg-zinc-50"}`}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" /> {label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-2 border-t border-zinc-100 pt-2">
              <button type="button" onClick={() => void leaveAccount()} className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-zinc-700 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-emerald-700">
                <LogOut aria-hidden="true" className="size-4" /> Đăng xuất
              </button>
            </div>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </main>
  );
}
