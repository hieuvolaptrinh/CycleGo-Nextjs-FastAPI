"use client"

import * as React from "react"
import { HoldCountdown } from "../hold-countdown";
import { OrderEmailStatus } from "../order-email-status";
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { createStripeSession } from "@/lib/api/payments"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  LogIn,
  Printer,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
} from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { OrderItems, OrderTotals } from "../order-summary"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiRequestError } from "@/lib/api/client"
import {
  cancelOrder,
  getOrders,
  type CustomerOrderDetail,
  type CustomerOrderPage,
  type CustomerOrderSummary,
} from "@/lib/api/orders"
import { ensureAccessToken, getAccessToken, isCurrentSession, subscribeToAuthChanges } from "@/lib/auth-session"
import { formatVnd as formatPrice } from "@/lib/format"
import { useOrderDetail } from "@/lib/use-order-detail"
import { awaitingConfirmation, canPay, newlyPaid, isOrderCode, orderHref, paymentState, stripeDestination } from "@/lib/payment"
import { useCart } from "@/components/section/user/cart/cart-provider"
import { clearCheckoutAttempt } from "@/lib/checkout-attempt"

type LoadState<T> = {
  data: T | null
  error: string | null
  status: "loading" | "ready" | "unauthenticated" | "error"
}

const pageSize = 12
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
})

const orderStatusMeta: Record<string, { label: string; className: string; step: number }> = {
  PENDING_PAYMENT: { label: "Chờ thanh toán", className: "bg-amber-50 text-amber-800", step: 0 },
  PAID: { label: "Đã thanh toán", className: "bg-success-50 text-success-600", step: 1 },
  PROCESSING: { label: "Đang xử lý", className: "bg-brand-50 text-brand-700", step: 2 },
  SHIPPING: { label: "Đang giao", className: "bg-brand-50 text-brand-700", step: 3 },
  COMPLETED: { label: "Hoàn tất", className: "bg-success-50 text-success-600", step: 4 },
  CANCELLED: { label: "Đã hủy", className: "bg-danger-50 text-danger-600", step: 0 },
}

const paymentStatusLabels: Record<string, string> = {
  PENDING: "Đang chờ thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thanh toán thất bại",
  EXPIRED: "Thanh toán hết hạn",
  REFUNDED: "Đã hoàn tiền",
}

function emptyState<T>(): LoadState<T> {
  return { data: null, error: null, status: "loading" }
}

function isUnauthenticated(error: unknown) {
  return error instanceof ApiRequestError && (error.status === 401 || error.code === "SESSION_INVALID")
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiRequestError && error.status === 404) return "Không tìm thấy đơn hàng."
  return fallback
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

function usePaymentSync(
  data: CustomerOrderDetail | CustomerOrderPage | null,
  waiting: boolean,
  refresh: (background?: boolean) => Promise<void>,
) {
  const { refresh: refreshCart } = useCart()
  const previous = React.useRef<CustomerOrderSummary[]>([])
  const checks = React.useRef(0)

  React.useEffect(() => {
    const orders = !data ? [] : "order_code" in data ? [data] : data.items
    if (newlyPaid(previous.current, orders)) void refreshCart()
    previous.current = orders
    if (!waiting) {
      checks.current = 0
      return
    }

    // Wait for the previous response so a slow API never builds up requests.
    if (checks.current >= 15) return
    const timer = window.setTimeout(() => {
      if (document.hidden) return
      ++checks.current
      void refresh(true)
    }, 2000)
    return () => window.clearTimeout(timer)
  }, [data, waiting, refresh, refreshCart])
}

function useOrderPage(page: number) {
  const [state, setState] = React.useState<LoadState<CustomerOrderPage>>(emptyState)
  const active = React.useRef<AbortController | null>(null)

  const refresh = React.useCallback(async (background = false) => {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    if (!background) setState(emptyState)
    try {
      const token = await ensureAccessToken()
      if (signal.aborted) return
      if (!token) {
        setState({ data: null, error: null, status: "unauthenticated" })
        return
      }
      const data = await getOrders(token, page, pageSize, AbortSignal.any([signal, AbortSignal.timeout(15_000)]))
      if (signal.aborted || !isCurrentSession(token)) return
      setState({ data, error: null, status: "ready" })
    } catch (error) {
      if (signal.aborted) return
      if (isUnauthenticated(error)) {
        setState({ data: null, error: null, status: "unauthenticated" })
        return
      }
      setState((current) => background && current.data
        ? { ...current, error: "Chưa cập nhật được trạng thái thanh toán." }
        : { data: null, error: errorMessage(error, "Bạn có thể thử lại sau ít phút."), status: "error" })
    }
  }, [page])

  React.useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    const unsubscribe = subscribeToAuthChanges(() => void refresh())
    const onReturn = () => { if (!document.hidden) void refresh(true) }
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) onReturn() }
    window.addEventListener("focus", onReturn)
    window.addEventListener("pageshow", onRestore)
    document.addEventListener("visibilitychange", onReturn)
    return () => {
      active.current?.abort()
      window.clearTimeout(timer)
      unsubscribe()
      window.removeEventListener("focus", onReturn)
      window.removeEventListener("pageshow", onRestore)
      document.removeEventListener("visibilitychange", onReturn)
    }
  }, [refresh])

  return { ...state, refresh }
}

const paymentMessages = {
  pending: "Đang chờ xác nhận thanh toán. Nếu đã trả tiền, bạn không cần thanh toán lại.",
  paid: "Thanh toán thành công.",
  failed: "Thanh toán chưa thành công. Mở chi tiết đơn để thử lại nếu còn thời gian giữ hàng.",
  unpaid: "Đơn hàng chưa được thanh toán.",
  expired: "Đã hết thời gian giữ hàng.",
  cancelled: "Đơn hàng đã hủy.",
  refunded: "Đã hoàn tiền.",
  review: "CycleGo đang kiểm tra giao dịch. Vui lòng không thanh toán lại.",
}

function PaymentReturn({ code, refreshHistory }: { code: string; refreshHistory: (background?: boolean) => Promise<void> }) {
  const { data, payment, refresh, error, status } = useOrderDetail(code)
  usePaymentSync(data, payment === "pending", refresh)
  React.useEffect(() => {
    if (payment && payment !== "pending") void refreshHistory(true)
  }, [payment, refreshHistory])

  if (status === "loading") return <p role="status">Đang kiểm tra thanh toán…</p>
  if (!data || !payment) return <LoadFailure message={error || "Chưa xác minh được đơn hàng."} onRetry={() => void refresh()} />
  return <section aria-label="Kết quả thanh toán" className="space-y-3 rounded-xl border border-navy-100 bg-navy-50 p-4 text-body-sm">
    <p className="font-semibold break-all text-navy-900">{code} · {formatPrice(data.total_minor)}</p>
    <p role="status" className={cn("font-medium", payment === "paid" ? "text-success-600" : payment === "failed" ? "text-danger-600" : "text-navy-900")}>
      {paymentMessages[payment]}
    </p>
    {payment === "paid" && <OrderEmailStatus order={data} refresh={refresh} />}
    <div className="flex flex-wrap gap-3">
      <Link className={cn(buttonVariants(), "min-h-11")} href={orderHref(code)}>Xem đơn hàng</Link>
      {payment === "pending" && <Button variant="outline" className="min-h-11" onClick={() => void refresh(true)}>Kiểm tra lại</Button>}
    </div>
  </section>
}

export function OrderHistory() {
  const code = useSearchParams().get("order_code")
  const [page, setPage] = React.useState(1)
  const { data, error, status, refresh } = useOrderPage(page)
  const waiting = !!data?.items.some(order => order.order_code !== code && awaitingConfirmation(order))
  usePaymentSync(data, waiting, refresh)

  return (
    <section className="space-y-5 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-8">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-navy-900">Lịch sử đơn hàng</h2>
        <p className="mt-2 text-body-sm leading-6 text-fg-muted">Theo dõi tiến độ giao hàng và xem chi tiết từng đơn đã đặt.</p>
      </header>

      {isOrderCode(code) && <PaymentReturn key={code} code={code} refreshHistory={refresh} />}
      {status === "loading" && <OrderListLoading />}
      {status === "unauthenticated" && <SignInRequired next="/account/orders" />}
      {status === "error" && <LoadFailure message={error} onRetry={() => void refresh()} />}
      {status === "ready" && (waiting || error) &&
        <p role="status" className="text-body-sm text-fg-muted">
          {error || "Đang chờ xác nhận thanh toán. Trạng thái tự cập nhật trong 30 giây đầu."}{" "}
          <button type="button" className="font-semibold text-brand-700 underline" onClick={() => void refresh()}>Cập nhật ngay</button>
        </p>}
      {status === "ready" && data && <OrderList page={page} data={data} onPageChange={setPage} />}
    </section>
  )
}

function OrderList({ data, onPageChange, page }: { data: CustomerOrderPage; page: number; onPageChange: (page: number) => void }) {
  const pageCount = Math.max(1, Math.ceil(data.total / data.page_size))
  if (data.items.length === 0) return <EmptyOrders />

  return (
    <>
      <Card className="overflow-hidden border-navy-100 bg-white shadow-sm">
        <CardHeader className="flex-row items-center justify-between border-b border-navy-100 pb-4">
          <CardTitle className="text-h3 text-navy-900">Đơn đã đặt</CardTitle>
          <span className="text-body-sm text-fg-muted">{data.total} đơn hàng</span>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-navy-100">
            {data.items.map((order) => <OrderRow key={order.order_code} order={order} />)}
          </ul>
        </CardContent>
      </Card>
      {pageCount > 1 && (
        <nav aria-label="Phân trang đơn hàng" className="flex items-center justify-between gap-3">
          <Button type="button" variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="border-navy-200 text-navy-700 hover:bg-navy-50">
            <ArrowLeft className="size-4" aria-hidden="true" /> Trước
          </Button>
          <span className="text-body-sm text-fg-muted">Trang {page} / {pageCount}</span>
          <Button type="button" variant="outline" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="border-navy-200 text-navy-700 hover:bg-navy-50">
            Sau <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </>
  )
}

function OrderRow({ order }: { order: CustomerOrderSummary }) {
  return (
    <li>
      <Link href={orderHref(order.order_code)} className="group flex flex-col gap-4 p-5 transition hover:bg-navy-50/60 focus-visible:outline-2 focus-visible:outline-brand-600 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold break-all text-navy-900">{order.order_code}</span>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-2 text-body-sm text-fg-muted">{formatDate(order.created_at)} <span aria-hidden="true">·</span> {order.item_count} sản phẩm</p>
          <p className="mt-1 text-caption text-fg-muted">Thanh toán: {awaitingConfirmation(order) ? "Đang chờ xác nhận" : paymentLabel(order.payment_status)}</p>
        </div>
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <span className="text-price tabular-nums text-navy-900">{formatPrice(order.total_minor)}</span>
          <span className="inline-flex items-center gap-1 text-body-sm font-semibold text-brand-700 group-hover:underline">Xem đơn <ArrowRight className="size-4" aria-hidden="true" /></span>
        </div>
      </Link>
    </li>
  )
}

export function OrderDetail({ code, invoice = false }: { code: string; invoice?: boolean }) {
  const { data, error, status, refresh, payment } = useOrderDetail(code)
  usePaymentSync(data, payment === "pending", refresh)
  const cancelled = useSearchParams().get("cancelled") === "1"
  const next = invoice ? `${orderHref(code)}/invoice` : orderHref(code)

  if (status === "loading") return <OrderDetailLoading />
  if (status === "unauthenticated") return <SignInRequired next={next} />
  if (status === "error" || !data) return <LoadFailure message={error || "Không tìm thấy đơn hàng này."} onRetry={() => void refresh()} backToOrders />
  if (invoice) return <Invoice order={data} />

  return <>
    {payment && ["pending", "unpaid", "failed", "paid"].includes(payment) && <p role="status" className="mb-4 text-body-sm font-medium text-navy-900">
      {cancelled && (payment === "pending" || payment === "unpaid")
        ? "Bạn đã rời Stripe. Đơn chưa bị hủy. Bạn có thể tiếp tục thanh toán khi còn thời gian giữ hàng."
        : payment === "failed" ? "Thanh toán chưa thành công. Bạn có thể thử lại với cùng mã đơn." : paymentMessages[payment]}
    </p>}
    <OrderDetailContent order={data} onRefresh={refresh} payable={!!payment && canPay(payment)} />
  </>
}

function OrderStockStatus({ order, onRefresh, payable }: { payable: boolean; order: CustomerOrderDetail; onRefresh: () => Promise<void> }) {
  const { refresh: refreshCart } = useCart()
  const router = useRouter()
  const [action, setAction] = React.useState<"pay" | "cancel" | null>(null)
  const pending = action !== null
  const [error, setError] = React.useState("")
  const busy = React.useRef(false)
  const payButton = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return
      busy.current = false
      setAction(null)
    }
    window.addEventListener("pageshow", restore)
    return () => window.removeEventListener("pageshow", restore)
  }, [])

  async function pay() {
    if (busy.current) return
    if (!canPay(paymentState(order, Date.now()))) return onRefresh()
    const login = `/sign-in?next=${encodeURIComponent(orderHref(order.order_code))}`
    const token = getAccessToken()
    if (!token) return router.replace(login)
    busy.current = true
    setAction("pay")
    setError("")
    try {
      const session = await createStripeSession(token, order.order_code)
      if (isCurrentSession(token) && payButton.current?.isConnected) {
        window.location.assign(stripeDestination(session.url))
        return
      }
    } catch (cause) {
      if (isUnauthenticated(cause)) router.replace(login)
      else if (cause instanceof ApiRequestError && cause.message === "order_hold_too_short") {
        setError("Thời gian giữ hàng còn lại không đủ để mở phiên Stripe mới.")
      } else if (cause instanceof ApiRequestError && (cause.status === 422 || cause.message === "stripe_session_mismatch")) {
        setError("Không thể xác nhận số tiền của đơn. Vui lòng liên hệ hỗ trợ.")
      } else if (cause instanceof ApiRequestError && [403, 404, 409].includes(cause.status)) {
        await onRefresh()
      } else {
        setError("Không thể mở Stripe. Kiểm tra kết nối và thử lại với đơn này.")
      }
    }
    busy.current = false
    setAction(null)
  }

  async function cancel() {
    const token = getAccessToken()
    if (!token || busy.current) return
    busy.current = true
    setAction("cancel")
    setError("")
    try {
      await cancelOrder(token, order.order_code)
      if (!isCurrentSession(token)) return
      try { clearCheckoutAttempt(order.order_code) } catch { /* Cancellation already succeeded on the server. */ }
      await Promise.all([refreshCart(), onRefresh()])
    } catch (requestError) {
      if (isCurrentSession(token)) setError(errorMessage(requestError, "Chưa hủy được đơn hàng. Hãy thử lại sau ít phút."))
    } finally {
      busy.current = false
      setAction(null)
    }
  }

  return <section className="space-y-3 rounded-xl border border-navy-100 bg-white p-5" aria-label="Giữ hàng">
    {payable && <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pr-10 font-semibold text-navy-900">
      Stripe <span className="text-price tabular-nums">{formatPrice(order.total_minor)}</span>
    </p>}
    {order.reservation_status === "held" && order.expires_at &&
      <HoldCountdown expiresAt={order.expires_at} />}
    {order.reservation_status === "expired" &&
      <p>Đã hết thời gian giữ hàng. Hãy mở giỏ hàng để xem sản phẩm còn hàng không trước khi đặt lại.</p>}
    {order.reservation_status === "released" && <p>CycleGo đã ngừng giữ sản phẩm cho đơn này.</p>}
    {order.payment_needs_review && <p role="alert">CycleGo đang kiểm tra khoản thanh toán này. Trước khi trả tiền lần nữa, hãy gửi mã đơn hàng cho bộ phận hỗ trợ.</p>}
    <div className="flex flex-wrap gap-3">
      {payable && <Button ref={payButton} type="button" size="lg" disabled={pending} aria-busy={action === "pay"} onClick={pay}
        className="min-h-11 bg-brand-600 text-white hover:bg-brand-700">
        {action === "pay" ? "Đang mở Stripe…" : order.payment_status === "FAILED" || order.payment_status === "EXPIRED" ? "Thử thanh toán lại" : "Thanh toán"}
      </Button>}
      {order.status === "PENDING_PAYMENT" && !order.payment_needs_review &&
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={cancel}>
          {action === "cancel" ? "Đang hủy…" : "Hủy đơn và trả lại hàng"}
        </Button>}
      <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => void onRefresh()}>Cập nhật trạng thái</Button>
      {order.status === "PENDING_PAYMENT" && <Link className="inline-flex min-h-11 items-center text-body-sm font-semibold text-brand-700 hover:underline" href="/cart">Về giỏ hàng</Link>}
    </div>
    {error && <p role="alert" className="text-danger-600">{error}</p>}
  </section>
}

function OrderDetailContent({ order, onRefresh, payable }: { payable: boolean; order: CustomerOrderDetail; onRefresh: () => Promise<void> }) {
  return (
    <div className="space-y-5">
      <section>
        <Link href="/account/orders" className="inline-flex items-center gap-2 text-body-sm font-semibold text-brand-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Quay lại lịch sử đơn</Link>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><p className="text-caption font-semibold tracking-wide text-brand-700 uppercase">Đơn hàng</p><h2 className="mt-1 text-h2 break-all text-navy-900">{order.order_code}</h2><p className="mt-2 text-body-sm text-fg-muted">Đặt ngày {formatDate(order.created_at)}</p></div>
          <OrderStatusBadge status={order.status} />
        </div>
      </section>

      <OrderStockStatus payable={payable} order={order} onRefresh={onRefresh} />
      <OrderEmailStatus order={order} refresh={onRefresh} />
      <Tracking order={order} />
      <p>Phương thức giao hàng: {order.delivery_method === "express" ? "Giao nhanh" : "Giao thường"}</p>

      <OrderItems order={order} title="Sản phẩm trong đơn" />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="border-navy-100 bg-white shadow-sm"><CardHeader><CardTitle className="text-h3 text-navy-900">Thông tin giao hàng</CardTitle></CardHeader><CardContent className="space-y-1 text-body-sm leading-6 text-fg-muted"><p className="font-semibold text-navy-900">{order.recipient_name}</p><p>{order.recipient_phone}</p><p>{order.shipping_address_text}</p></CardContent></Card>
        <Card className="border-navy-100 bg-white shadow-sm"><CardHeader><CardTitle className="text-h3 text-navy-900">Thanh toán</CardTitle></CardHeader><CardContent><OrderTotals order={order} status={paymentLabel(order.payment_status)} /></CardContent></Card>
      </div>

      {isPaid(order.payment_status) && <Link href={`${orderHref(order.order_code)}/invoice`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 border-navy-200 bg-white text-navy-700 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700")}><ReceiptText className="size-4" aria-hidden="true" /> Xem hóa đơn</Link>}
    </div>
  )
}

function Tracking({ order }: { order: CustomerOrderDetail }) {
  const currentStep = orderStatusMeta[order.status.toUpperCase()]?.step ?? 0
  const labels = ["Thanh toán", "Đã thanh toán", "Đang xử lý", "Đang giao", "Hoàn tất"]
  const isCancelled = order.status.toUpperCase() === "CANCELLED"
  return <Card className="border-navy-100 bg-white shadow-sm"><CardHeader className="border-b border-navy-100 pb-4"><CardTitle className="text-h3 text-navy-900">Theo dõi đơn hàng</CardTitle></CardHeader><CardContent className="pt-5"><ol className="grid gap-3 sm:grid-cols-5">{labels.map((label, index) => { const active = index <= currentStep && !isCancelled; const current = index === currentStep; return <li key={label} aria-current={current ? "step" : undefined} className={cn("flex items-center gap-2 rounded-lg border p-3 text-caption font-semibold", active ? "border-brand-200 bg-brand-50 text-brand-800" : "border-navy-100 text-fg-muted")}><span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs">{index < currentStep ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}</span>{label}</li> })}</ol>{isCancelled && <p className="mt-4 flex items-center gap-2 text-body-sm text-danger-600"><CircleAlert className="size-4 shrink-0" aria-hidden="true" /> Đơn hàng này đã hủy.</p>}</CardContent></Card>
}

function Invoice({ order }: { order: CustomerOrderDetail }) {
  if (!isPaid(order.payment_status)) return <Card className="border-navy-100 bg-white"><CardContent className="p-8 text-center"><ReceiptText className="mx-auto size-7 text-brand-700" aria-hidden="true" /><h2 className="mt-4 text-h2 text-navy-900">Hóa đơn chưa sẵn sàng</h2><p className="mt-2 text-body-sm leading-6 text-fg-muted">Hóa đơn hiển thị sau khi hệ thống có xác nhận thanh toán.</p><Link href={orderHref(order.order_code)} className={cn(buttonVariants({ variant: "outline" }), "mt-6 border-navy-200 text-navy-700")}>Quay lại đơn hàng</Link></CardContent></Card>

  return <article className="rounded-xl border border-navy-100 bg-white p-5 shadow-sm print:border-0 print:p-0 print:shadow-none sm:p-8"><div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-navy-100 pb-6 print:hidden"><Link href={orderHref(order.order_code)} className="inline-flex items-center gap-2 text-body-sm font-semibold text-brand-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Quay lại đơn hàng</Link><Button type="button" onClick={() => window.print()} className="bg-brand-600 text-white hover:bg-brand-700"><Printer className="size-4" aria-hidden="true" /> In hóa đơn</Button></div><div className="flex flex-wrap justify-between gap-5 border-b border-navy-100 pb-6"><div><p className="text-body font-semibold text-brand-700">CycleGo</p><h2 className="mt-2 text-display-sm text-navy-900">Hóa đơn</h2><p className="mt-2 text-body-sm text-fg-muted">Đơn {order.order_code}</p></div><div className="text-body-sm sm:text-right"><PaymentStatusBadge status={order.payment_status} /><p className="mt-2 text-fg-muted">Ngày đặt: {formatDate(order.created_at)}</p></div></div><section className="my-6"><h3 className="font-semibold text-navy-900">Giao đến</h3><p className="mt-2 text-body-sm leading-6 text-fg-muted">{order.recipient_name}<br />{order.recipient_phone}<br />{order.shipping_address_text}</p></section><table className="w-full border-collapse text-left text-body-sm"><thead className="border-y border-navy-100 text-caption text-fg-muted"><tr><th className="py-3 pr-2">Sản phẩm</th><th className="px-2 py-3 text-right">SL</th><th className="px-2 py-3 text-right">Đơn giá</th><th className="py-3 pl-2 text-right">Thành tiền</th></tr></thead><tbody className="divide-y divide-navy-100">{order.items.map((item) => <tr key={item.variant_id}><td className="py-3 pr-2 font-medium text-navy-900">{item.product_name_at_purchase}{(item.size_at_purchase || item.color_at_purchase) && <p className="mt-1 text-caption font-normal text-fg-muted">{[item.size_at_purchase, item.color_at_purchase].filter(Boolean).join(" · ")}</p>}</td><td className="px-2 py-3 text-right">{item.quantity}</td><td className="px-2 py-3 text-right">{formatPrice(item.unit_price_minor)}</td><td className="py-3 pl-2 text-right font-medium">{formatPrice(item.line_subtotal_minor)}</td></tr>)}</tbody></table><div className="ml-auto mt-5 max-w-sm"><OrderTotals order={order} status={paymentLabel(order.payment_status)} /></div></article>
}

function OrderStatusBadge({ status }: { status: string }) {
  const meta = orderStatusMeta[status.toUpperCase()] || { label: "Chưa rõ trạng thái", className: "bg-navy-50 text-navy-700", step: 0 }
  return <Badge className={cn("rounded-full", meta.className)}>{meta.label}</Badge>
}

function PaymentStatusBadge({ status }: { status: string | null }) {
  return <Badge className={cn("rounded-full", isPaid(status) ? "bg-success-50 text-success-600" : "bg-navy-50 text-navy-700")}>{paymentLabel(status)}</Badge>
}

function paymentLabel(status: string | null) {
  return status ? paymentStatusLabels[status.toUpperCase()] || "Chưa rõ trạng thái" : "Chưa tạo thanh toán"
}

function isPaid(status: string | null) {
  return status?.toUpperCase() === "PAID"
}

function SignInRequired({ next }: { next: string }) {
  return <Card className="mx-auto max-w-xl border-navy-100 bg-white text-center shadow-sm"><CardContent className="flex flex-col items-center p-8 sm:p-12"><div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-700"><LogIn className="size-7" aria-hidden="true" /></div><h2 className="mt-5 text-h2 text-navy-900">Đăng nhập để xem đơn hàng</h2><p className="mt-2 max-w-md text-body-sm leading-6 text-fg-muted">Lịch sử đơn hàng chỉ hiển thị cho đúng tài khoản đã đặt hàng.</p><Link href={{ pathname: "/sign-in", query: { next } }} className={cn(buttonVariants({ size: "lg" }), "mt-6 h-11 rounded-lg bg-brand-600 px-6 text-white hover:bg-brand-700")}>Đăng nhập <ArrowRight className="size-4" aria-hidden="true" /></Link></CardContent></Card>
}

function EmptyOrders() {
  return <Card className="border-navy-100 bg-white text-center shadow-sm"><CardContent className="flex flex-col items-center p-8 sm:p-12"><div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-700"><ShoppingBag className="size-7" aria-hidden="true" /></div><h2 className="mt-5 text-h2 text-navy-900">Bạn chưa có đơn hàng nào</h2><p className="mt-2 max-w-md text-body-sm leading-6 text-fg-muted">Khi đặt hàng thành công, lịch sử và chi tiết đơn sẽ xuất hiện tại đây.</p><Link href="/products" className={cn(buttonVariants({ size: "lg" }), "mt-6 h-11 rounded-lg bg-brand-600 px-6 text-white hover:bg-brand-700")}>Khám phá sản phẩm <ArrowRight className="size-4" aria-hidden="true" /></Link></CardContent></Card>
}

function LoadFailure({ backToOrders = false, message, onRetry }: { backToOrders?: boolean; message: string | null; onRetry: () => void }) {
  const Heading = backToOrders ? "h2" : "h3"

  return (
    <div className="@container rounded-xl bg-navy-50/70 px-4 py-4 sm:px-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 @lg:grid-cols-[auto_minmax(0,1fr)_auto] @lg:items-center @lg:gap-x-4">
        <span className="grid size-10 place-items-center rounded-lg bg-danger-50 text-danger-600">
          <CircleAlert aria-hidden="true" className="size-5" />
        </span>
        <div role="alert" className="min-w-0 self-center">
          <Heading className="font-semibold text-navy-900">Không tải được đơn hàng</Heading>
          <p className="mt-1 text-sm leading-5 text-fg-muted">{message || "Bạn có thể thử lại sau ít phút."}</p>
        </div>
        <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-2 @lg:col-auto">
          <Button type="button" onClick={onRetry} className="h-11 gap-2 bg-navy-900 px-3.5 font-semibold text-white hover:bg-navy-700">
            <RefreshCw aria-hidden="true" className="size-4" /> Thử lại
          </Button>
          {backToOrders && (
            <Link href="/account/orders" className={cn(buttonVariants({ variant: "ghost" }), "h-11 px-2 text-navy-700")}>
              Về danh sách đơn
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

function OrderListLoading() {
  return <Card className="border-navy-100 bg-white shadow-sm"><CardContent className="space-y-4 p-5">{[0, 1, 2].map((item) => <div key={item} className="flex items-center justify-between gap-4 border-b border-navy-100 pb-4 last:border-0"><div className="flex-1 space-y-2"><Skeleton className="h-5 w-48 bg-navy-50" /><Skeleton className="h-4 w-32 bg-navy-50" /></div><Skeleton className="h-6 w-24 bg-navy-50" /></div>)}</CardContent></Card>
}

function OrderDetailLoading() {
  return <div className="space-y-5"><Skeleton className="h-6 w-44 bg-navy-50" /><Card className="border-navy-100 bg-white"><CardContent className="space-y-4 p-6"><Skeleton className="h-8 w-64 bg-navy-50" /><Skeleton className="h-5 w-48 bg-navy-50" /></CardContent></Card><Card className="border-navy-100 bg-white"><CardContent className="space-y-4 p-6"><Skeleton className="h-6 w-48 bg-navy-50" /><Skeleton className="h-20 w-full bg-navy-50" /></CardContent></Card></div>
}
