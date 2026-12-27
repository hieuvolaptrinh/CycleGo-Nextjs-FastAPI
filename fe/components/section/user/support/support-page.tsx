import { ArrowRight, Bike, ChevronDown, ChevronRight, Package, Wrench } from "lucide-react";
import Link from "next/link";

const helpTopics = [
  {
    id: "bike-fit",
    title: "Chọn xe và cỡ khung",
    description: "Chọn loại xe phù hợp với đường đi và cỡ khung vừa với bạn.",
    icon: Bike,
    answers: [
      {
        question: "Tôi nên chọn loại xe nào?",
        answer:
          "Nếu thường đi đường nhựa, bạn có thể chọn xe đường trường. Xe gravel phù hợp khi đi cả đường nhựa lẫn đường đất. Với đường mòn gồ ghề, hãy cân nhắc xe địa hình. Bạn có thể so sánh thông số trên trang chi tiết từng xe.",
      },
      {
        question: "Làm sao để chọn đúng cỡ khung?",
        answer:
          "Đo chiều cao và chiều dài chân từ mặt đất đến đáy quần, rồi đối chiếu với bảng cỡ khung của nhà sản xuất. Hãy tra đúng mẫu xe vì kích thước có thể khác nhau giữa các hãng và từng mẫu.",
      },
    ],
  },
  {
    id: "part-compatibility",
    title: "Linh kiện và phụ kiện",
    description: "Kiểm tra kích thước và tiêu chuẩn tương thích trước khi mua.",
    icon: Wrench,
    answers: [
      {
        question: "Làm sao để biết linh kiện có phù hợp với xe của tôi?",
        answer:
          "Đối chiếu thông số linh kiện với mẫu xe và cấu hình hiện tại. Với bộ truyền động, hãy kiểm tra số tốc độ và danh sách linh kiện tương thích của hãng. Với bánh và lốp, hãy kiểm tra đường kính bánh, chuẩn trục và khoảng hở giữa lốp với khung.",
      },
      {
        question: "Tôi có thể xem các lựa chọn ở đâu?",
        answer:
          "Mở trang chi tiết sản phẩm để xem kích cỡ, màu sắc và các lựa chọn khác. Kiểm tra lại phiên bản đã chọn trước khi thêm vào giỏ hàng.",
      },
    ],
  },
  {
    id: "orders",
    title: "Giỏ hàng và đơn hàng",
    description: "Kiểm tra giỏ hàng hoặc tìm lại đơn đã đặt trong tài khoản.",
    icon: Package,
    answers: [
      {
        question: "Tôi có thể chỉnh sửa giỏ hàng ở đâu?",
        answer: (
          <>
            Mở <SupportLink href="/cart">giỏ hàng</SupportLink> để đổi số lượng hoặc xóa sản phẩm trước khi đặt hàng.
          </>
        ),
      },
      {
        question: "Tôi xem chi tiết đơn hàng ở đâu?",
        answer: (
          <>
            Mở <SupportLink href="/account/orders">lịch sử đơn hàng</SupportLink> rồi chọn đơn bạn muốn xem.
          </>
        ),
      },
    ],
  },
];

export function SupportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-14 sm:px-6 sm:pb-18 lg:px-8">
      <nav aria-label="Đường dẫn" className="mb-5 flex items-center gap-2 text-sm text-zinc-600">
        <SupportLink href="/">Trang chủ</SupportLink>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span aria-current="page">Hỗ trợ</span>
      </nav>

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-9 sm:rounded-3xl sm:px-9 sm:py-13">
        <h1 className="text-4xl font-bold tracking-tight text-emerald-950 sm:text-6xl">
          Trung tâm hỗ trợ CycleGo
        </h1>
        <p className="mt-4 max-w-[54ch] leading-7 text-zinc-700 sm:text-lg">
          Tìm câu trả lời về cách chọn xe, linh kiện, giỏ hàng và đơn hàng.
        </p>
      </div>

      <ul aria-label="Các chủ đề hỗ trợ" className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4">
        {helpTopics.map(({ id, title, description, icon: Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex h-full items-start gap-3 rounded-2xl border border-zinc-200 p-4 hover:border-emerald-400 hover:bg-emerald-50/50 sm:flex-col sm:p-5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2 font-bold">
                  {title}
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                </span>
                <span className="mt-1 block text-sm leading-6 text-zinc-600">{description}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mx-auto mt-10 max-w-3xl space-y-8 sm:mt-14">
        {helpTopics.map(({ id, title, answers }) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-44 md:scroll-mt-32 xl:scroll-mt-20">
            <h2 id={`${id}-title`} className="mb-3 text-2xl font-bold tracking-tight">
              {title}
            </h2>
            <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200">
              {answers.map(({ question, answer }) => (
                <details key={question} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-sm font-semibold hover:bg-emerald-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden sm:px-5 sm:text-base">
                    {question}
                    <ChevronDown
                      aria-hidden="true"
                      className="size-4 shrink-0 text-emerald-800 group-open:rotate-180"
                    />
                  </summary>
                  <p className="px-4 pt-1 pb-4 text-sm leading-7 text-zinc-700 sm:px-5 sm:text-base">
                    {answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

function SupportLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="rounded-sm font-semibold text-emerald-800 underline underline-offset-4">
      {children}
    </Link>
  );
}
