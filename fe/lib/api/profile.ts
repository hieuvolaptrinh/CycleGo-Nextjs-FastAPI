import { apiRequest } from "./client";
import type { AuthUser } from "../types";
import type { EmailCodeDelivery } from "./auth";

export type ProfileUpdateResponse = AuthUser & { email_verification?: EmailCodeDelivery };
import type { Address, Profile } from "../storefront/store";

type ApiAddress = {
  id: number; label: string; recipient_name: string; recipient_phone: string;
  address_text: string; city: string; postal_code: string | null; is_default: boolean;
};

function fromApi(address: ApiAddress): Address {
  return { id: String(address.id), label: address.label, name: address.recipient_name,
    phone: address.recipient_phone, line1: address.address_text, city: address.city,
    postalCode: address.postal_code || undefined, isDefault: address.is_default };
}

export async function listAddresses(token: string) {
  return (await apiRequest<ApiAddress[]>("/user/me/addresses", { signal: AbortSignal.timeout(10_000) }, token)).map(fromApi);
}

export function patchProfile(profile: Profile, token: string) {
  return apiRequest<ProfileUpdateResponse>("/user/me", { method: "PATCH", body: JSON.stringify({
    full_name: profile.name, email: profile.email || undefined, phone_number: profile.phone,
  }), signal: AbortSignal.timeout(10_000) }, token);
}

export function changePassword(currentPassword: string, newPassword: string, token: string) {
  return apiRequest<void>("/user/me/password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    signal: AbortSignal.timeout(10_000),
  }, token);
}

export async function persistAddress(address: Address, token: string) {
  const existing = Boolean(address.id);
  return fromApi(await apiRequest<ApiAddress>(`/user/me/addresses${existing ? `/${address.id}` : ""}`, {
    method: existing ? "PATCH" : "POST", body: JSON.stringify({
      label: address.label, recipient_name: address.name, recipient_phone: address.phone,
      address_text: address.line1, city: address.city, postal_code: address.postalCode || null,
      is_default: address.isDefault,
    }), signal: AbortSignal.timeout(10_000),
  }, token));
}

export function defaultAddress(id: string, token: string) {
  return apiRequest<ApiAddress>(`/user/me/addresses/${id}`, {
    method: "PATCH", body: JSON.stringify({ is_default: true }), signal: AbortSignal.timeout(10_000),
  }, token);
}

export function deleteAddress(id: string, token: string) {
  return apiRequest<void>(`/user/me/addresses/${id}`, { method: "DELETE", signal: AbortSignal.timeout(10_000) }, token);
}

export function getPendingEmailChange(token: string) {
  return apiRequest<{ pending: EmailCodeDelivery | null }>("/user/me/email-change", {
    signal: AbortSignal.timeout(10_000),
  }, token);
}

export function resendEmailChange(email: string, token: string) {
  return apiRequest<EmailCodeDelivery>("/user/me/email-change", {
    method: "POST", body: JSON.stringify({ email }), signal: AbortSignal.timeout(15_000),
  }, token);
}

export function verifyEmailChange(email: string, code: string, token: string) {
  return apiRequest<AuthUser>("/user/me/email-change/verify", {
    method: "POST", body: JSON.stringify({ email, code }), signal: AbortSignal.timeout(10_000),
  }, token);
}
