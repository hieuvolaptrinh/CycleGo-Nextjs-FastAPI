export type ProfileFieldErrors = Partial<Record<"name" | "phone" | "email", string>>;

// HTML patterns use Unicode sets: parentheses and hyphens must be escaped.
export const profilePhonePattern = String.raw`\+?(?=(?:[^0-9]*[0-9]){8,15}[^0-9]*$)[0-9 .\(\)\-]{8,32}`;

export function validateProfile(values: { name: string; phone?: string }): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const name = values.name.trim();
  const phone = (values.phone || "").trim();
  if (!name) errors.name = "Vui lòng nhập họ và tên.";
  else if (Array.from(name).length > 100) errors.name = "Họ và tên tối đa 100 ký tự.";

  const digits = (phone.match(/[0-9]/g) || []).length;
  if (phone.length > 32 || !/^\+?[0-9 ().-]+$/.test(phone) || digits < 8 || digits > 15) {
    errors.phone = "Vui lòng nhập số điện thoại từ 8 đến 15 chữ số.";
  }
  return errors;
}
