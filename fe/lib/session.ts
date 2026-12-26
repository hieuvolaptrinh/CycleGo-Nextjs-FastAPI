import { ensureAccessToken, getAccessToken } from "./auth-session";
import { getCurrentUser } from "./api/auth";
import { ApiRequestError } from "./api/client";
import { evaluateAdminAccess, sessionRecheckDelay, type AdminAccessResult } from "./admin-guard";

export { adminSignInUrl, type AdminAccessResult } from "./admin-guard";

export async function checkAdminAccess(): Promise<AdminAccessResult> {
  try {
    const token = await ensureAccessToken();
    if (!token) return evaluateAdminAccess(null);
    const user = await getCurrentUser(token);
    if (!user.role || !user.id) return { status: "error", message: "Không thể xác minh tài khoản." };
    const result = evaluateAdminAccess(user);
    return result.status === "authorized"
      ? { ...result, recheckAfterMs: sessionRecheckDelay(getAccessToken() ?? token) }
      : result;
  } catch (error) {
    return evaluateAdminAccess(null, error instanceof ApiRequestError
      ? error
      : { message: "Không thể kiểm tra phiên đăng nhập." });
  }
}
