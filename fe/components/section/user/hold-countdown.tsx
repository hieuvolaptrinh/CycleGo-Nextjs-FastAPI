"use client"

import { useEffect, useState } from "react"
import { Clock3 } from "lucide-react"

const due = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit",
  day: "2-digit", month: "2-digit", year: "numeric", hourCycle: "h23",
})

export function HoldCountdown({ expiresAt, deadline }: { expiresAt: string; deadline: number }) {
  const [seconds, setSeconds] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - performance.now()) / 1000)))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [deadline])

  return <div className="space-y-1 text-body-sm">
    <p role="timer" className="flex flex-wrap items-center gap-2 font-medium text-navy-900">
      <Clock3 className="size-4" aria-hidden="true" />
      {seconds !== null && seconds <= 300 ? "Sắp hết hạn giữ hàng" : "Thời gian còn lại"}
      <strong className={seconds !== null && seconds <= 300 ? "text-danger-600 tabular-nums" : "tabular-nums"}>
        {seconds === null ? "–:–" : [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":")}
      </strong>
    </p>
    <p className="text-fg-muted">Hạn thanh toán <time dateTime={expiresAt}>{due.format(new Date(expiresAt))}</time></p>
  </div>
}
