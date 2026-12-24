"use client";

import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "@/lib/api/client";
import { profilePhonePattern, validateProfile, type ProfileFieldErrors } from "@/lib/profile-validation";
import { useShop, loadPendingProfileEmailChange, resendProfileEmailChange, confirmProfileEmailChange, type Profile, type ProfileSaveResult } from "@/lib/storefront/store";
import type { EmailCodeDelivery } from "@/lib/api/auth";
import { EmailChangeVerification } from "./email-change-verification";
import { Field, primaryAction } from "../auth/form-ui";

const requiredMessages = {
  name: "Vui lòng nhập họ và tên.",
  email: "Vui lòng nhập địa chỉ email.",
  phone: "Vui lòng nhập số điện thoại.",
};

function ProfileField({ error, ...props }: ComponentProps<typeof Field> & { error?: string }) {
  const errorId = `${props.name}-error`;
  return (
    <div className="space-y-2 [&_input[aria-invalid=true]]:border-red-600! [&_input[aria-invalid=true]]:bg-red-50! [&_input[aria-invalid=true]]:ring-red-200!">
      <Field {...props} aria-invalid={Boolean(error) || undefined}
        aria-describedby={[props["aria-describedby"], error ? errorId : ""].filter(Boolean).join(" ") || undefined} />
      {error && <p id={errorId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function ProfileForm({ profile, saveProfile }: { profile: Profile; saveProfile: (profile: Profile) => Promise<ProfileSaveResult> }) {
  const [values, setValues] = useState(profile);
  const [savedValues, setSavedValues] = useState(profile);
  const hasChanges = values.name.trim() !== savedValues.name.trim()
    || values.email.trim().toLowerCase() !== savedValues.email.trim().toLowerCase()
    || (values.phone || "").trim() !== (savedValues.phone || "").trim();
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const pending = useRef(false);
  const [emailVerification, setEmailVerification] = useState<EmailCodeDelivery | null>(null);
  const [checkingEmail, setCheckingEmail] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadPendingProfileEmailChange().then((delivery) => {
      if (!cancelled) setEmailVerification(delivery);
    }).catch(() => {
      if (!cancelled) setNotice({ type: "error", text: "Chưa tải được yêu cầu đổi email. Bạn có thể nhập lại email mới và lưu để tiếp tục." });
    }).finally(() => { if (!cancelled) setCheckingEmail(false); });
    return () => { cancelled = true; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !hasChanges) return;
    const form = event.currentTarget;
    const next = { name: values.name.trim(), email: values.email.trim().toLowerCase(), phone: (values.phone || "").trim() };
    const nextErrors = validateProfile(next);
    const email = form.elements.namedItem("email") as HTMLInputElement;
    if (!email.validity.valid) nextErrors.email = "Vui lòng nhập địa chỉ email hợp lệ.";
    for (const field of ["name", "email", "phone"] as const) {
      if (!next[field]) nextErrors[field] = requiredMessages[field];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setNotice({ type: "error", text: "Vui lòng kiểm tra lại các trường được đánh dấu." });
      (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement)?.focus();
      return;
    }

    pending.current = true;
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveProfile(next);
      setSavedValues(saved);
      setValues(saved);
      setEmailVerification(saved.emailVerification ?? null);
      toast.success("Đã lưu hồ sơ thành công", {
        duration: 2500,
        description: saved.emailVerification ? "Hãy xác thực email mới để hoàn tất đổi email." : undefined,
      });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        const fields = { full_name: "name", phone_number: "phone", email: "email" } as const;
        const fieldErrors: ProfileFieldErrors = {};
        for (const detail of error.errors || []) {
          const field = fields[detail.field as keyof typeof fields];
          if (field) fieldErrors[field] = {
            name: "Vui lòng kiểm tra lại họ và tên.",
            email: "Vui lòng kiểm tra lại địa chỉ email.",
            phone: "Vui lòng nhập số điện thoại từ 8 đến 15 chữ số.",
          }[field];
        }
        setErrors(fieldErrors);
      }
      setNotice({
        type: "error", text: error instanceof ApiRequestError && error.status === 409
          ? "Địa chỉ email này đã được sử dụng."
          : "Không thể lưu hồ sơ. Vui lòng kiểm tra thông tin và thử lại."
      });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function change(field: keyof typeof requiredMessages, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: value.trim() ? undefined : requiredMessages[field] }));
    setNotice(null);
  }

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="text-2xl font-semibold tracking-tight text-navy-900">Hồ sơ cá nhân</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">Cập nhật thông tin liên hệ dùng cho tài khoản CycleGo của bạn.</p>
      <form className="mt-6 border-t border-navy-100 pt-6" onSubmit={save} noValidate aria-label="Hồ sơ cá nhân" aria-busy={saving}>
        <fieldset disabled={saving || checkingEmail || Boolean(emailVerification)} className="grid gap-4 sm:grid-cols-2 [&>p]:sm:col-span-2 [&>div:last-child]:sm:col-span-2">
          <legend className="sr-only">Thông tin liên hệ</legend>
          <ProfileField label="Họ và tên" name="name" placeholder="Nguyễn Minh Anh" autoComplete="name" value={values.name}
            onBlur={(event) => { if (!event.target.value.trim()) change("name", ""); }}
            onChange={(event) => change("name", event.target.value)} maxLength={100} required error={errors.name} />
          <ProfileField label="Địa chỉ email" name="email" type="email" placeholder="minhanh@example.com" autoComplete="email" value={values.email}
            onBlur={(event) => { if (!event.target.value.trim()) change("email", ""); }}
            onChange={(event) => change("email", event.target.value)} maxLength={254} required error={errors.email} />
          <ProfileField label="Số điện thoại" name="phone" type="tel" placeholder="0901 234 567" autoComplete="tel" value={values.phone || ""}
            onBlur={(event) => { if (!event.target.value.trim()) change("phone", ""); }}
            onChange={(event) => change("phone", event.target.value)} maxLength={32} required pattern={profilePhonePattern}
            error={errors.phone} />
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button type="submit" disabled={saving || !hasChanges} className={`${primaryAction} cursor-pointer disabled:cursor-not-allowed`}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</button>
          </div>
        </fieldset>
        {notice && <p role={notice.type === "error" ? "alert" : "status"}
          className={`mt-4 text-sm ${notice.type === "error" ? "text-red-700" : "text-emerald-800"}`}>{notice.text}</p>}
      </form>
      {checkingEmail && <p role="status" className="mt-4 text-sm text-zinc-600">Đang kiểm tra yêu cầu đổi email…</p>}
      {emailVerification && <EmailChangeVerification key={emailVerification.email} delivery={emailVerification}
        onVerify={async (code) => {
          const confirmed = await confirmProfileEmailChange(emailVerification.email, code);
          setSavedValues(confirmed);
          setValues(confirmed);
          setEmailVerification(null);
          setNotice({ type: "success", text: "Đã xác thực và cập nhật email mới." });
        }}
        onResend={() => resendProfileEmailChange(emailVerification.email)}
        onEdit={() => {
          setValues((previous) => ({ ...previous, email: emailVerification.email }));
          setEmailVerification(null);
          setNotice(null);
        }} />}
    </section>
  );
}

export function ProfilePanel() {
  const { state, updateProfile } = useShop();
  if (!state.profile) return null;
  return <ProfileForm key={state.userId} profile={state.profile} saveProfile={updateProfile} />;
}
