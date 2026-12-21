import { getAccessToken, clearAccessToken } from "./auth-session";
import { createAdminApi } from "./api/admin";
import { apiRequest, ApiRequestError } from "./api/client";

export { apiRequest, ApiRequestError };
export const adminApi = createAdminApi(apiRequest, ApiRequestError, getAccessToken, clearAccessToken);
