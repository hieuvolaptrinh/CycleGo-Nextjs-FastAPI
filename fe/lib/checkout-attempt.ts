type Attempt = {
  userId: number;
  context: string;
  key: string;
  orderCode?: string;
};

type AttemptStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const storageKey = "cyclego.checkout-attempt";

export function readExistingOrderCode(errors: unknown): string | null {
  if (!Array.isArray(errors)) return null;
  const existing = errors.find((error) => error && typeof error === "object" &&
    error.message === "existing_order" && typeof error.order_code === "string" &&
    /^CG-[0-9]{8}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(error.order_code));
  return existing?.order_code ?? null;
}

function readAttempt(storage: AttemptStorage): Attempt | null {
  try {
    const value = JSON.parse(storage.getItem(storageKey) ?? "null");
    if (!value || !Number.isSafeInteger(value.userId) || typeof value.context !== "string" ||
        typeof value.key !== "string" || !value.key || value.key.length > 128 ||
        (value.orderCode !== undefined && typeof value.orderCode !== "string")) return null;
    return value;
  } catch {
    return null;
  }
}

export function prepareCheckoutAttempt(
  userId: number, context: string, newKey: string, storage: AttemptStorage = window.sessionStorage,
): Attempt {
  const existing = readAttempt(storage);
  if (existing?.userId === userId && existing.context === context) return existing;
  const attempt = { userId, context, key: newKey };
  storage.setItem(storageKey, JSON.stringify(attempt));
  return attempt;
}

export function rememberCheckoutOrder(
  attempt: Attempt, orderCode: string, storage: AttemptStorage = window.sessionStorage,
) {
  const current = readAttempt(storage);
  if (current?.userId !== attempt.userId || current.key !== attempt.key) return;
  storage.setItem(storageKey, JSON.stringify({ ...attempt, orderCode }));
}

export function clearCheckoutAttempt(orderCode: string, storage: AttemptStorage = window.sessionStorage) {
  if (readAttempt(storage)?.orderCode === orderCode) storage.removeItem(storageKey);
}
