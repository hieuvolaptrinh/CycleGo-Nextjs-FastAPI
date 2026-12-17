import { ArrowRight, Bike, ChevronDown, ChevronRight, Package, Wrench } from "lucide-react";
import Link from "next/link";

const helpTopics = [
  {
    id: "bike-fit",
    title: "Bike fit and sizing",
    description: "Choose a bike for your terrain and check the right frame size.",
    icon: Bike,
    answers: [
      {
        question: "Which type of bike should I choose?",
        answer:
          "Choose a road bike for paved routes, a gravel bike for mixed pavement and dirt, or a mountain bike for rougher trails. Compare the specifications on each bike’s product page before deciding.",
      },
      {
        question: "How do I choose a frame size?",
        answer:
          "Measure your height and inseam, then compare them with the manufacturer’s sizing guide for the bike you’re considering. Sizing can differ between brands and models.",
      },
    ],
  },
  {
    id: "part-compatibility",
    title: "Parts and compatibility",
    description: "Know which measurements and standards to check before buying.",
    icon: Wrench,
    answers: [
      {
        question: "How can I tell whether a part fits my bike?",
        answer:
          "Compare the part’s specifications with your bike’s model and current setup. For drivetrain parts, check the speed count and the manufacturer’s compatibility list. For wheels and tires, confirm the wheel diameter, axle standard, and frame clearance.",
      },
      {
        question: "Where can I see the available options?",
        answer:
          "Open a product page to see its available sizes, colors, or other options. Check the selected option before adding it to your cart.",
      },
    ],
  },
  {
    id: "orders",
    title: "Cart and orders",
    description: "Review what’s in your cart or find an order in your account.",
    icon: Package,
    answers: [
      {
        question: "Where can I change the items in my cart?",
        answer: (
          <>
            Open <SupportLink href="/cart">your cart</SupportLink> to change quantities or remove
            items before checkout.
          </>
        ),
      },
      {
        question: "Where can I see my order details?",
        answer: (
          <>
            Open <SupportLink href="/account/orders">your order history</SupportLink> and select
            an order to review its details.
          </>
        ),
      },
    ],
  },
];

export function SupportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pt-5 pb-14 sm:px-6 sm:pb-18 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-zinc-600">
        <SupportLink href="/">Home</SupportLink>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span aria-current="page">Support</span>
      </nav>

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-9 sm:rounded-3xl sm:px-9 sm:py-13">
        <h1 className="text-4xl font-bold tracking-tight text-emerald-950 sm:text-6xl">
          CycleGo support
        </h1>
        <p className="mt-4 max-w-[54ch] leading-7 text-zinc-700 sm:text-lg">
          Find answers about bike fit, part compatibility, carts, and orders.
        </p>
      </div>

      <ul aria-label="Browse help topics" className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4">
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
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-32">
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
