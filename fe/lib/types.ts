export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: Array<{ field: string | null; message: string }> | null;
};

export type AuthUser = {
  id: number;
  role: string;
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
};

export type AuthResponse = {
  access_token: string;
  expiration: string;
  user_info: AuthUser;
};
