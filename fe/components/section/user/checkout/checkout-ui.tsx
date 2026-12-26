import { ArrowLeft, Check, LockKeyhole, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { formatPrice } from "@/lib/storefront/catalog";
import type { Address, Order } from "@/lib/storefront/store";
import styles from "./checkout.module.css";

export const deliveryOptions = {
  standard: { label: "Giao thường", days: "3–5 ngày làm việc" },
  express: { label: "Giao nhanh", days: "1–2 ngày làm việc" },
};

export const receiptPath = (code: string) => `/checkout/result/${encodeURIComponent(code)}`;

export function CheckoutFrame({ step, title, description, children }: {
  step: 0 | 1 | 2;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={styles.frame}>
      <div className="mx-auto max-w-[74rem] px-4 py-8 sm:px-8 sm:py-12">
        {step === 0 && (
          <Link href="/cart" className={`${styles.link} mb-5 inline-flex items-center gap-2 text-sm`}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại giỏ hàng
          </Link>
        )}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 id={headingId} className={`${styles.heading} text-4xl font-semibold tracking-tight`}>
              {title}
            </h1>
            {description && <p className={`${styles.muted} mt-2 text-sm sm:text-base`}>{description}</p>}
          </div>
          <ol aria-label="Tiến trình đặt hàng" className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-medium sm:gap-x-4 sm:text-sm">
            {["Giao hàng", "Thanh toán", "Xác nhận"].map((label, index) => {
              const stepClass = index < step ? styles.completeStep : index === step ? styles.currentStep : styles.step;
              return (
                <li key={label} aria-current={step === index ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-2">
                  <span className={`${stepClass} grid size-6 place-items-center rounded-full text-xs`} aria-hidden="true">
                    {index < step ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>
        </div>
        <div className="mt-7 sm:mt-8">{children}</div>
      </div>
    </section>
  );
}

export function CheckoutLoading() {
  return <p className={`${styles.card} ${styles.muted} p-6 text-sm`} role="status">Đang tải thông tin đặt hàng…</p>;
}

export function CheckoutGate({ ready, signedIn, children, next = "/checkout" }: {
  ready: boolean; signedIn: boolean; children: ReactNode; next?: string;
}) {
  if (!ready) return <CheckoutLoading />;
  if (signedIn) return children;

  return (
    <CheckoutMessage icon={<LockKeyhole aria-hidden="true" />} title="Đăng nhập để tiếp tục" description="Đăng nhập để dùng địa chỉ đã lưu và xem đơn hàng của bạn.">
      <Link className={styles.primary} href={`/sign-in?next=${encodeURIComponent(next)}`}>Đăng nhập</Link>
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
    <div className={`${styles.card} mx-auto max-w-2xl p-8 text-center sm:p-12`}>
      <div className={`${styles.tint} mx-auto mb-4 grid size-12 place-items-center rounded-xl [&>svg]:size-6`}>{icon}</div>
      <h2 className={`${styles.heading} text-2xl font-semibold tracking-tight`}>{title}</h2>
      <p className={`${styles.muted} mt-2 text-sm leading-6`}>{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export function AddressDetails({ address }: { address: Address }) {
  return (
    <span className={`${styles.muted} block text-sm leading-6`}>
      <span className="block font-semibold text-zinc-900">{address.name}</span>
      <span className="block">{address.line1}</span>
      <span className="block">{address.city}{address.postalCode && `, ${address.postalCode}`}</span>
      <span className="block">{address.phone}</span>
    </span>
  );
}

type ReviewItem = {
  id: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  size?: string;
  color?: string;
};

export function ReviewItems({ items }: { items: ReviewItem[] }) {
  return (
    <ul className="divide-y divide-zinc-100">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 py-3.5">
          <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-zinc-100 text-zinc-500">
            {item.image ? (
              <Image src={item.image} alt="" unoptimized fill sizes="56px" className="object-cover" />
            ) : <Package className="size-5" aria-hidden="true" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold">{item.name}</p>
            <p className={`${styles.muted} mt-0.5 text-xs leading-5`}>
              {[item.size, item.color, `Số lượng ${item.quantity}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <p className="shrink-0 text-right text-sm font-semibold tabular-nums">{formatPrice(item.price)}</p>
        </li>
      ))}
    </ul>
  );
}

export function OrderItems({ order }: { order: Order }) {
  return <ReviewItems items={order.lines.map((line) => ({
    id: line.variantId,
    name: line.name,
    image: line.image,
    size: line.size,
    color: line.color,
    quantity: line.quantity,
    price: line.unitPrice * line.quantity,
  }))} />;
}
