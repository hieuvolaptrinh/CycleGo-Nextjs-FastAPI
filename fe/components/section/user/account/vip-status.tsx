"use client";

import { useEffect, useState } from "react";
import { getMyVipTier, type VipTierResponse } from "@/lib/api/vip";
import { ensureAccessToken, isCurrentSession } from "@/lib/auth-session";
import { formatVnd } from "@/lib/format";
import { useShop } from "@/lib/storefront/store";

type Result = { key: string; data: VipTierResponse | null };

export function VipStatus() {
  const { state } = useShop();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = `${state.userId}:${attempt}`;

  useEffect(() => {
    if (!state.userId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await ensureAccessToken();
        if (!token) throw new Error("no session");
        const data = await getMyVipTier(token, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
        if (!controller.signal.aborted && isCurrentSession(token)) setResult({ key, data });
      } catch {
        if (!controller.signal.aborted) setResult({ key, data: null });
      }
    })();
    return () => controller.abort();
  }, [state.userId, key]);

  const current = result?.key === key ? result : null;

  return (
    <section aria-labelledby="vip-status-title" className="rounded-xl border border-navy-100 bg-white p-5 shadow-sm">
      <h2 id="vip-status-title" className="text-h3 text-navy-900">Hạng thành viên</h2>
      {!current && (
        <p role="status" className="mt-2 text-body-sm text-fg-muted">Đang tải hạng thành viên…</p>
      )}
      {current && !current.data && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-body-sm text-danger-600">Chưa tải được hạng thành viên.</p>
          <button type="button" className="text-body-sm font-semibold text-brand-700 underline" onClick={() => setAttempt((value) => value + 1)}>
            Thử lại
          </button>
        </div>
      )}
      {current?.data && (
        <dl className="mt-3 grid gap-3 text-body-sm sm:grid-cols-2">
          <div>
            <dt className="text-fg-muted">Hạng hiện tại</dt>
            <dd className="font-semibold text-navy-900">{current.data.tier ? current.data.tier.code : "Chưa đạt hạng"}</dd>
          </div>
          <div>
            <dt className="text-fg-muted">Chi tiêu từ đơn hoàn tất</dt>
            <dd className="font-semibold text-navy-900 tabular-nums">{formatVnd(current.data.total_completed_spend_minor)}</dd>
          </div>
          {!current.data.tier && (
            <p className="text-fg-muted sm:col-span-2">Hoàn tất thêm đơn hàng để đạt hạng thành viên đầu tiên.</p>
          )}
        </dl>
      )}
    </section>
  );
}
