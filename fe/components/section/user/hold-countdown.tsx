"use client";

import { Clock3 } from "lucide-react";
import { useEffect, useState } from "react";

export function HoldCountdown({ expiresAt }: { expiresAt: string }) {
  const deadline = Date.parse(expiresAt);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) window.clearInterval(timer);
    };
    const timer = window.setInterval(tick, 1000);
    tick();
    return () => window.clearInterval(timer);
  }, [deadline]);

  if (!Number.isFinite(deadline)) return null;
  if (seconds === 0) return <p role="status">Đã hết thời gian giữ hàng.</p>;
  const urgent = seconds !== null && seconds <= 300;
  return (
    <div className={urgent ? "text-danger-600" : "text-navy-700"}>
      <p className="flex items-center gap-2">
        <Clock3 className="size-4 shrink-0" aria-hidden="true" />
        <span>Giữ hàng đến <time dateTime={expiresAt}>{new Date(deadline).toLocaleString("vi-VN")}</time></span>
      </p>
      {seconds !== null && <p role="timer" className="font-semibold tabular-nums">
        {urgent ? "Sắp hết hạn giữ hàng" : "Thời gian giữ hàng còn lại"} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </p>}
    </div>
  );
}
