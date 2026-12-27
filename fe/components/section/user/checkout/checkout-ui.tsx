import { cn } from "cn";
import { ArrowLeft, Check, LockKeyhole } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { CustomerOrderDetail } from "@/lib/api/orders";
import type { Address } from "@/lib/storefront/store";
import { OrderItems, OrderTotals } from "../order-summary";

export const primary = "h-12 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700";
export const primaryLink = cn(buttonVariants({ size: "lg" }), primary);
export const outlineLink = cn(buttonVariants({ variant: "outline", size: "lg" }),
  "h-11 border-navy-200 bg-white px-4 text-navy-700 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700");
export const textLink = "inline-flex min-h-11 items-center gap-2 text-body-sm font-semibold text-brand-700 hover:underline";

export function CheckoutFrame({ step, title, description, children }: {
  step: 0 | 1 | 2;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main lang="vi" className="min-h-[calc(100vh-4rem)] flex-1 bg-bg-subtle pb-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <nav aria-label="Đường dẫn" className="mb-5 flex flex-wrap items-center gap-2 text-caption text-fg-muted max-md:pr-14">
          <Link href="/" className="-my-3 inline-flex min-h-11 items-center hover:text-brand-700 hover:underline">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link href="/cart" className="-my-3 inline-flex min-h-11 items-center hover:text-brand-700 hover:underline">Giỏ hàng</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-navy-700">{title}</span>
        </nav>
        <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-h1 text-navy-900">{title}</h1>
            <p className="mt-1 text-body-sm text-fg-muted">
              {description ?? (step === 1 ? "Kiểm tra thông tin đơn hàng trước khi thanh toán." : "Theo dõi trạng thái giao dịch và thông tin đơn hàng.")}
            </p>
          </div>
          <ol aria-label="Các bước đặt hàng" className="flex gap-1.5 text-caption sm:gap-3 sm:text-body-sm">
            {["Giao hàng", "Thanh toán", "Kết quả"].map((label, index) => (
              <li key={label} aria-current={step === index ? "step" : undefined}
                className={cn("flex flex-1 items-center justify-center gap-1 rounded-lg border px-1 py-2 font-semibold whitespace-nowrap max-[360px]:flex-col sm:flex-none sm:gap-2 sm:px-3",
                  index === step ? "border-brand-200 bg-brand-50 text-brand-800" : "border-navy-100 bg-white text-fg-muted")}>
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-xs sm:size-6",
                  index < step ? "bg-brand-50 text-brand-700" : index === step ? "bg-white" : "bg-navy-50")} aria-hidden="true">
                  {index < step ? <Check className="size-3.5" /> : index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </div>
        {children}
      </div>
    </main>
  );
}

export function CheckoutLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" role="status">
      <span className="sr-only">Đang tải thông tin đơn hàng…</span>
      <Skeleton className="h-52 rounded-xl lg:col-span-8" />
      <Skeleton className="h-72 rounded-xl lg:col-span-4" />
    </div>
  );
}

export function CheckoutGate({ ready, signedIn, children }: { ready: boolean; signedIn: boolean; children: ReactNode }) {
  if (!ready) return <CheckoutLoading />;
  if (signedIn) return children;
  return (
    <CheckoutMessage icon={<LockKeyhole aria-hidden="true" />} title="Đăng nhập để tiếp tục" description="Đăng nhập để sử dụng địa chỉ đã lưu và xem đơn hàng.">
      <Link className={primaryLink} href="/sign-in?next=/checkout">Đăng nhập</Link>
    </CheckoutMessage>
  );
}

export function CheckoutMessage({ icon, title, description, children }: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="mx-auto max-w-xl border-navy-100 bg-white text-center shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-brand-50 text-brand-700 [&>svg]:size-7">{icon}</div>
        <h2 className="mt-5 text-h2 text-navy-900">{title}</h2>
        <p className="mt-2 text-body-sm leading-6 text-fg-muted">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>
      </CardContent>
    </Card>
  );
}

export function AddressDetails({ address }: { address: Address }) {
  return (
    <span className="block text-body-sm leading-6 text-fg-muted">
      <span className="block font-semibold text-navy-900">{address.name}</span>
      <span className="block">{address.line1}</span>
      <span className="block">{address.city}{address.postalCode && `, ${address.postalCode}`}</span>
      <span className="block">{address.phone}</span>
    </span>
  );
}

export function PaymentLayout({ order, children, actions }: {
  order: CustomerOrderDetail;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-8">
        {children}
      </div>
      <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-4 lg:row-span-2 lg:col-start-9 lg:row-start-1">
        <Card className="border-navy-100 bg-white shadow-sm">
          <CardHeader className="border-b border-navy-100 pb-4">
            <CardTitle className="text-h3 text-navy-900">Tóm tắt đơn hàng</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <OrderTotals order={order} />
            <div className="grid gap-3">{actions}</div>
          </CardContent>
        </Card>
      </aside>
      <div className="min-w-0 space-y-5 lg:col-span-8">
        <OrderItems order={order} title="Sản phẩm trong đơn" />
        <Card className="border-navy-100 bg-white shadow-sm">
          <CardHeader><CardTitle className="text-h3 text-navy-900">Thông tin giao hàng</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap justify-between gap-3 text-body-sm leading-6 text-fg-muted">
            <div className="min-w-0 space-y-1 wrap-anywhere">
              <p className="font-semibold text-navy-900">{order.recipient_name}</p>
              <p>{order.recipient_phone}</p>
              <p>{order.shipping_address_text}</p>
            </div>
            <p className="font-medium text-navy-700">{order.delivery_method === "express" ? "Giao nhanh" : "Giao thường"}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function CartLink() {
  return <Link href="/cart" className={outlineLink}><ArrowLeft aria-hidden="true" className="size-4" /> Về giỏ hàng</Link>;
}
