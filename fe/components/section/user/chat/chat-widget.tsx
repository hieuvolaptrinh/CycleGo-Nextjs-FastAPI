"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MessageCircle, RotateCcw, Send, X } from "lucide-react"
import { cn } from "cn"

import { StoreButton, storeInputClasses } from "@/components/storefront"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { askChatbot, type ChatAnswer, type ChatProduct } from "@/lib/api/rag"
import { getSessionId, subscribeToAuthChanges } from "@/lib/auth-session"
import { Price } from "@/components/storefront/price"
import { formatVariantOptionsLabel } from "@/lib/variant-options"

import { ProductThumbnail } from "../cart/product-thumbnail"

type Turn = { question: string; result?: ChatAnswer; error?: string }

const suggestions = [
  "Mình cao 1m70 thì chọn xe size nào?",
  "Có xe địa hình nào dưới 5 triệu không?",
  "Đi xe nên mua thêm phụ kiện gì?",
]

export function ChatWidget() {
  const sessionId = React.useSyncExternalStore(subscribeToAuthChanges, getSessionId, () => null)
  return <ChatSession key={sessionId} />
}

function ChatSession() {
  const pathname = usePathname()
  const checkout = pathname === "/checkout" || pathname.startsWith("/checkout/")
  const authForm = pathname === "/sign-in" || pathname === "/sign-up"
  const [open, setOpen] = React.useState(false)
  const [question, setQuestion] = React.useState("")
  const [turns, setTurns] = React.useState<Turn[]>([])
  const thread = React.useRef<HTMLDivElement>(null)
  const last = turns.at(-1)
  const asking = Boolean(last && !last.result && !last.error)

  React.useEffect(() => {
    // Show the start of the newest exchange, so long answers are read from the top.
    const box = thread.current
    const latest = box?.lastElementChild
    // Scroll only the chat box; scrollIntoView would also move the page behind it.
    if (open && turns.length && box && latest) {
      box.scrollTop += latest.getBoundingClientRect().top - box.getBoundingClientRect().top - 16
    }
  }, [open, turns])

  async function ask(text: string, previous = turns) {
    const value = text.trim()
    if (!value || asking) return
    setQuestion("")
    setTurns([...previous, { question: value }])
    try {
      const result = await askChatbot(value, previous)
      setTurns([...previous, { question: value, result }])
    } catch (error) {
      setTurns([...previous, {
        question: value,
        error: error instanceof Error ? error.message : "Chưa gửi được câu hỏi. Bạn thử lại nhé.",
      }])
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next, { reason }) => {
        // Stay open while the customer browses the page behind the chat.
        if (reason !== "outside-press" && reason !== "focus-out") setOpen(next)
      }}
    >
      <PopoverTrigger
        aria-label={open ? "Đóng trợ lý tư vấn" : "Mở trợ lý tư vấn CycleGo"}
        title="Tư vấn chọn xe"
        // Keep mobile checkout totals clear and leave room for the product page buy bar.
        className={cn(
          "right-4 grid cursor-pointer place-items-center rounded-full bg-brand-600 text-white shadow-lg transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
          authForm
            ? "max-lg:mx-auto max-lg:mt-2 max-lg:mb-4 max-lg:min-h-11 max-lg:w-fit max-lg:grid-flow-col max-lg:gap-2 max-lg:bg-navy-50 max-lg:px-4 max-lg:text-sm max-lg:font-semibold max-lg:text-navy-900 max-lg:shadow-none max-lg:hover:bg-navy-100 lg:fixed lg:right-6 lg:bottom-6 lg:z-30 lg:size-12"
            : "md:fixed md:right-6 md:bottom-6 md:z-30 md:size-12",
          !authForm && (checkout ? "max-md:absolute max-md:top-2.5 max-md:z-10 max-md:size-11" : "max-md:fixed max-md:bottom-24 max-md:z-30 max-md:size-12"),
        )}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <MessageCircle className="size-5" aria-hidden="true" />}
        {authForm && <span className="lg:hidden">{open ? "Đóng trợ lý tư vấn" : "Mở trợ lý tư vấn CycleGo"}</span>}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        positionMethod="fixed"
        lang="vi"
        className="h-[min(34rem,calc(var(--available-height)-0.5rem))] w-[min(23rem,calc(100vw-2rem))] gap-0 overflow-hidden rounded-xl bg-white p-0 shadow-xl"
      >
        <PopoverHeader className="border-b border-navy-100 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle className="text-body font-semibold text-navy-900">Trợ lý CycleGo</PopoverTitle>
            {turns.length > 0 && (
              <button
                type="button"
                disabled={asking}
                onClick={() => { setTurns([]); setQuestion("") }}
                className="cursor-pointer text-caption font-medium text-brand-700 hover:underline disabled:opacity-50"
              >
                Hội thoại mới
              </button>
            )}
          </div>
          <PopoverDescription className="text-caption text-fg-muted">
            Hỏi để tìm xe, phụ kiện, size, giá và tồn kho.
          </PopoverDescription>
        </PopoverHeader>

        <div ref={thread} role="log" aria-label="Hội thoại" aria-busy={asking} className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-4">
          {!turns.length && (
            <div className="space-y-3">
              <p className="text-body text-navy-900">Chào bạn, bạn đang tìm xe hay phụ kiện nào?</p>
              {suggestions.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => void ask(text)}
                  className="block min-h-11 w-full cursor-pointer rounded-md border border-navy-100 px-4 py-2 text-left text-body-sm font-medium text-navy-700 hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
                >
                  {text}
                </button>
              ))}
            </div>
          )}
          {turns.map((turn, index) => (
            <article key={index} className="space-y-3">
              <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-navy-900 px-4 py-2.5 text-body-sm wrap-anywhere text-white">{turn.question}</p>
              {turn.result ? (
                <>
                  <p className="text-body-sm leading-6 wrap-anywhere whitespace-pre-line text-navy-900">{turn.result.answer}</p>
                  {turn.result.products.length > 0 && (
                    <ul className="space-y-2">
                      {turn.result.products.map((product) => (
                        <li key={product.variant_id}><ProductLink product={product} onNavigate={() => { if (!window.matchMedia("(min-width: 768px)").matches) setOpen(false) }} /></li>
                      ))}
                    </ul>
                  )}
                  {turn.result.sources.length > 0 && (
                    <details className="text-caption text-fg-muted">
                      <summary className="cursor-pointer py-1 font-medium">Nguồn tham khảo</summary>
                      <ol className="mt-1 space-y-1">
                        {turn.result.sources.map((source, i) => <li key={i}>[{i + 1}] {source.title}</li>)}
                      </ol>
                    </details>
                  )}
                </>
              ) : turn.error ? (
                <div role="alert" className="rounded-md bg-danger-50 p-3 text-body-sm text-danger-600">
                  <p>{turn.error}</p>
                  {index === turns.length - 1 && (
                    <StoreButton variant="ghost" className="mt-1 px-0 text-danger-600" onClick={() => void ask(turn.question, turns.slice(0, -1))}>
                      <RotateCcw aria-hidden="true" /> Thử lại
                    </StoreButton>
                  )}
                </div>
              ) : (
                <p role="status" className="text-body-sm text-fg-muted motion-safe:animate-pulse">Đang tìm câu trả lời…</p>
              )}
            </article>
          ))}
        </div>

        <form
          onSubmit={(event) => { event.preventDefault(); void ask(question) }}
          className="flex gap-2 border-t border-navy-100 bg-bg-subtle p-3"
        >
          <input
            aria-label="Câu hỏi"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={2000}
            placeholder="Nhập câu hỏi…"
            autoComplete="off"
            className={cn(storeInputClasses, "min-w-0")}
          />
          <StoreButton type="submit" aria-label="Gửi câu hỏi" disabled={!question.trim() || asking}>
            <Send aria-hidden="true" />
          </StoreButton>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function ProductLink({ product, onNavigate }: { product: ChatProduct; onNavigate: () => void }) {
  const inStock = product.available_quantity > 0
  return (
    <Link
      href={`/products/${encodeURIComponent(product.slug)}?variant_id=${product.variant_id}`}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-lg border border-navy-100 p-2.5 hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
    >
      <ProductThumbnail src={product.image_url ?? undefined} alt="" className="size-16" />
      <div className="min-w-0 flex-1">
        <span className="block text-body-sm font-semibold wrap-anywhere text-navy-900">{product.name}</span>
        <span className="block text-caption text-fg-muted">
          {[formatVariantOptionsLabel(product, ""), product.sku].filter(Boolean).join(" · ")}
        </span>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <Price size="sm" amount={product.final_price_minor ?? product.unit_price_minor} originalAmount={product.unit_price_minor} />
          <span className={cn("text-caption font-medium", inStock ? "text-success-600" : "text-danger-600")}>{inStock ? "Còn hàng" : "Hết hàng"}</span>
        </div>
      </div>
    </Link>
  )
}
