import { apiRequest } from "./client"

export type AuthUser = {
  id: number
  role: string
  full_name: string | null
  email: string
  phone_number: string | null
}

type AuthResponse = {
  access_token: string
  expiration: string
  user_info: AuthUser
}

export function signInWithApi(email: string, password: string) {
  return apiRequest<AuthResponse>("/auth/sign-in", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
}

export function signUpWithApi(input: {
  fullName: string
  email: string
  password: string
  phoneNumber: string
}) {
  const body = new FormData()
  body.set("full_name", input.fullName)
  body.set("email", input.email)
  body.set("password", input.password)
  body.set("phone_number", input.phoneNumber)
  return apiRequest<AuthResponse>("/auth/sign-up", { method: "POST", body })
}
