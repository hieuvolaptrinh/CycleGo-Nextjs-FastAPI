export type ProfileFieldErrors = Partial<Record<"name" | "phone" | "email", string>>;

// HTML patterns use Unicode sets: parentheses and hyphens must be escaped.
export const profilePhonePattern = String.raw`\+?(?=(?:[^0-9]*[0-9]){8,15}[^0-9]*$)[0-9 .\(\)\-]{8,32}`;

export function validateProfile(values: { name: string; phone?: string }): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const name = values.name.trim();
  const phone = (values.phone || "").trim();
  if (!name) errors.name = "Enter your full name.";
  else if (Array.from(name).length > 100) errors.name = "Use no more than 100 characters for your name.";

  const digits = (phone.match(/[0-9]/g) || []).length;
  if (phone.length > 32 || !/^\+?[0-9 ().-]+$/.test(phone) || digits < 8 || digits > 15) {
    errors.phone = "Enter a valid phone number with 8 to 15 digits.";
  }
  return errors;
}
