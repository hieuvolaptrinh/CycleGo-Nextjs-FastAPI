import { getAccessToken } from "./auth-session";
import { getCurrentUser } from "./api/auth";
import { ApiRequestError } from "./api/client";
import { evaluateAdminAccess, sessionRecheckDelay, type AdminAccessResult } from "./admin-guard";

export { adminSignInUrl, type AdminAccessResult } from "./admin-guard";

export async function checkAdminAccess(): Promise<AdminAccessResult> {
  const token = getAccessToken();
  if (!token) return evaluateAdminAccess(null);
  try {
    const user = await getCurrentUser(token);
    if (!user.role || !user.email) return { status: "error", message: "Không thể xác minh tài khoản." };
    const result = evaluateAdminAccess(user);
    return result.status === "authorized"
      ? { ...result, recheckAfterMs: sessionRecheckDelay(token) }
      : result;
  } catch (error) {
    return evaluateAdminAccess(null, error instanceof ApiRequestError
      ? error
      : { message: "Không thể kiểm tra phiên đăng nhập." });
  }
}
