import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const policyLinks = [
  { label: "Chính sách đổi trả", href: "/policies/returns" },
  { label: "Chính sách bảo hành", href: "/policies/warranty" },
  { label: "Điều khoản sử dụng", href: "/policies/terms" },
];

export type PolicySection = { id: string; title: string; body?: ReactNode; items?: ReactNode[] };

export function PolicyPage({ href, intro, sections }: { href: string; intro: string; sections: PolicySection[] }) {
  const title = policyLinks.find((link) => link.href === href)?.label ?? "Chính sách";
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-14 sm:px-6 sm:pb-18 lg:px-8">
      <nav aria-label="Đường dẫn" className="mb-5 flex items-center gap-2 text-sm text-zinc-600">
        <PolicyLink href="/">Trang chủ</PolicyLink>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span aria-current="page">{title}</span>
      </nav>

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-9 sm:rounded-3xl sm:px-9 sm:py-13">
        <h1 className="text-4xl font-bold tracking-tight text-emerald-950 sm:text-6xl">{title}</h1>
        <p className="mt-4 max-w-[60ch] leading-7 text-zinc-700 sm:text-lg">{intro}</p>
        <p className="mt-3 text-sm text-zinc-600">Nội dung minh họa cho đồ án CycleGo, chưa phải cam kết của một cửa hàng đang kinh doanh.</p>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:mt-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Các chính sách" className="lg:sticky lg:top-24">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {policyLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={link.href === href ? "page" : undefined}
                  className="inline-flex min-h-11 items-center rounded-full border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 hover:border-emerald-400 hover:bg-emerald-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-[current=page]:border-emerald-700 aria-[current=page]:bg-emerald-50 aria-[current=page]:text-emerald-950 lg:w-full lg:rounded-xl"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-3xl space-y-8">
          {sections.map(({ id, title, body, items }) => (
            <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-44 md:scroll-mt-32 xl:scroll-mt-20">
              <h2 id={`${id}-title`} className="text-2xl font-bold tracking-tight">{title}</h2>
              {body && <p className="mt-3 leading-7 text-zinc-700">{body}</p>}
              {items && (
                <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-zinc-700 marker:text-emerald-700">
                  {items.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}
          <p className="border-t border-zinc-200 pt-6 leading-7 text-zinc-700">
            Cần hỏi thêm? Xem <PolicyLink href="/support">trung tâm hỗ trợ</PolicyLink> hoặc hỏi trợ lý CycleGo trong khung chat.
          </p>
        </div>
      </div>
    </main>
  );
}

export function PolicyLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="rounded-sm font-semibold text-emerald-800 underline underline-offset-4">
      {children}
    </Link>
  );
}
