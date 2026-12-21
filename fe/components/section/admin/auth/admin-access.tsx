import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LogOut, ShieldAlert } from "lucide-react";
import { StoreButton } from "@/components/storefront";
import { AdminBrand } from "../layout/admin-brand";

export function AdminAccess({ children }: { children: React.ReactNode }) {
  return (
    <main lang="vi" className="grid min-h-dvh grid-rows-[auto_1fr] bg-bg text-fg lg:grid-cols-[1.05fr_1fr] lg:grid-rows-1">
      <div className="relative isolate flex h-48 flex-col justify-between overflow-hidden bg-navy-900 p-6 sm:h-64 sm:p-10 lg:h-auto lg:p-12">
        <Image
          src="/images/cyclego/hero.webp"
          alt=""
          fill
          sizes="(min-width: 1024px) max(52vw, 150vh), 100vw"
          loading="eager"
          className="-z-20 object-cover object-center lg:object-[58%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-navy-900/70 via-transparent to-navy-900/20 lg:to-navy-900/85" />
        <Link href="/" className="inline-flex min-h-11 w-fit items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-400">
          <AdminBrand />
        </Link>
        <div aria-hidden="true" className="hidden items-center gap-3 text-body-sm font-medium text-neutral-0 lg:flex">
          <span className="h-0.5 w-9 bg-brand-600" /> Ridge Gravel 1
        </div>
      </div>
      <div className="flex min-w-0 flex-col justify-center px-6 py-9 sm:px-10 sm:py-14">
        <div className="mx-auto w-full max-w-sm">
          {children}
          <Link
            href="/"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md text-body-sm font-medium text-navy-600 hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <ArrowLeft aria-hidden className="size-4" />
            Về cửa hàng
          </Link>
        </div>
      </div>
    </main>
  );
}

export function AdminAccessDenied({
  email, signingOut, error, onSignOut,
}: {
  email: string;
  signingOut: boolean;
  error: string;
  onSignOut: () => void;
}) {
  return (
    <div role="alert" className="wrap-anywhere">
      <ShieldAlert aria-hidden className="mb-5 size-10 text-danger-600" />
      <h1 className="text-h2 text-navy-900">Truy cập bị từ chối</h1>
      <p className="mt-3 text-body-sm text-navy-600">
        Tài khoản <strong>{email}</strong> không có quyền truy cập trang quản trị.
        Hãy đăng nhập bằng tài khoản quản trị của cửa hàng.
      </p>
      {error && <p className="mt-3 text-body-sm text-danger-600">{error}</p>}
      <StoreButton className="mt-6 w-full" loading={signingOut} onClick={onSignOut}>
        <LogOut aria-hidden className="size-4" /> Đăng xuất và đổi tài khoản
      </StoreButton>
    </div>
  );
}
