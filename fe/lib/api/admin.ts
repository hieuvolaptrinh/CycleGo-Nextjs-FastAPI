import type { apiRequest, ApiRequestError } from "./client";

export function adminPath(path: string): string {
  const index = path.indexOf("?");
  const query = index === -1 ? "" : path.slice(index);
  const raw = index === -1 ? path : path.slice(0, index);
  const relative = raw.replace(/^\/(?:api\/v1\/)?admin(?=\/|$)/, "").replace(/^\//, "");
  const segments = relative.split("/");
  if (path.includes("#") || segments.some((part) => {
    try {
      const value = decodeURIComponent(part);
      return !value || value === "." || value === ".." || /[\\/\s?#%]/.test(value);
    } catch {
      return true;
    }
  })) {
    throw new TypeError("Đường dẫn API quản trị không hợp lệ.");
  }
  return `/admin/${relative}${query}`;
}

export function createAdminApi(
  request: typeof apiRequest,
  RequestError: typeof ApiRequestError,
  readToken: () => string | null,
  expireSession: () => void,
) {
  async function send<T>(path: string, init: RequestInit): Promise<T> {
    const endpoint = adminPath(path);
    const token = readToken();
    if (!token) throw new RequestError("Chưa đăng nhập.", 401);
    try {
      return await request<T>(endpoint, init, token);
    } catch (error) {
      // A late 401 from an old account must never clear the new session.
      if (error instanceof RequestError && error.status === 401 && token === readToken()) {
        expireSession();
      }
      throw error;
    }
  }

  return {
    get: <T>(path: string, options?: RequestInit) => send<T>(path, { ...options, method: "GET" }),
    post: <T>(path: string, body?: unknown, options?: RequestInit) =>
      send<T>(path, { ...options, method: "POST", body: body instanceof FormData ? body : JSON.stringify(body) }),
    patch: <T>(path: string, body: unknown, options?: RequestInit) =>
      send<T>(path, { ...options, method: "PATCH", body: body instanceof FormData ? body : JSON.stringify(body) }),
    put: <T>(path: string, body: unknown, options?: RequestInit) =>
      send<T>(path, { ...options, method: "PUT", body: JSON.stringify(body) }),
    delete: <T = void>(path: string, options?: RequestInit) => send<T>(path, { ...options, method: "DELETE" }),
  };
}
