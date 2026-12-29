"use client";

import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "@/lib/api/client";
import { changePassword } from "@/lib/api/profile";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { profilePhonePattern, validateProfile, type ProfileFieldErrors } from "@/lib/profile-validation";
import { clearSession, useShop, loadPendingProfileEmailChange, resendProfileEmailChange, confirmProfileEmailChange, type Profile, type ProfileSaveResult } from "@/lib/storefront/store";
import type { EmailCodeDelivery } from "@/lib/api/auth";
import { EmailChangeVerification } from "./email-change-verification";
import { Field, primaryAction } from "../auth/form-ui";
import { VipStatus } from "./vip-status";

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
      if (!cancelled) setNotice({ type: "error", text: "Chưa kiểm tra được yêu cầu đổi email. Bạn có thể nhập lại địa chỉ email mới rồi bấm Lưu thay đổi." });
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
        description: saved.emailVerification ? "Nhập mã đã gửi đến địa chỉ email mới để hoàn tất việc đổi email." : undefined,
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
          setNotice({ type: "success", text: "Đã đổi sang địa chỉ email mới." });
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

function PasswordSection({ provider }: { provider: Profile["authProvider"] }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const pending = useRef(false);
  const providerName = provider === "google" ? "Google" : "Facebook";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getAccessToken();
    if (pending.current || !token) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("current_password") ?? "");
    const newPassword = String(data.get("new_password") ?? "");
    if (!currentPassword || !newPassword || !data.get("confirm_password")) {
      setNotice({ error: true, text: "Vui lòng điền đầy đủ cả ba trường mật khẩu." });
      form.querySelector<HTMLInputElement>("input:invalid")?.focus();
      return;
    }
    if (newPassword !== data.get("confirm_password")) {
      setNotice({ error: true, text: "Mật khẩu nhập lại chưa khớp." });
      form.querySelector<HTMLInputElement>("[name=confirm_password]")?.focus();
      return;
    }
    const passwordTooShort = [...newPassword].length < 8;
    if (passwordTooShort || new TextEncoder().encode(newPassword).length > 72) {
      setNotice({ error: true, text: passwordTooShort
        ? "Mật khẩu mới quá ngắn. Hãy nhập ít nhất 8 ký tự."
        : "Mật khẩu mới quá dài. Hãy dùng mật khẩu ngắn hơn." });
      form.querySelector<HTMLInputElement>("[name=new_password]")?.focus();
      return;
    }
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await changePassword(currentPassword, newPassword, token);
      if (!isCurrentSession(token)) return;
      form.reset();
      setNotice({ error: false, text: "Đã đổi mật khẩu. Bạn cần đăng nhập lại ở những nơi khác đang mở tài khoản này." });
    } catch (error) {
      if (!isCurrentSession(token)) return;
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "SESSION_INVALID")) {
        clearSession();
        return;
      }
      const incorrect = error instanceof ApiRequestError && error.message === "Incorrect current password";
      setNotice({ error: true, text: incorrect ? "Mật khẩu hiện tại chưa đúng." : "Không thể đổi mật khẩu. Vui lòng kiểm tra thông tin và thử lại." });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!provider) return null;
  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-8" aria-labelledby="password-title">
      <h2 id="password-title" className="text-xl font-semibold text-navy-900">Đổi mật khẩu</h2>
      {provider !== "local" ? (
        <p className="mt-3 text-sm leading-6 text-zinc-600">Để vào tài khoản này, hãy chọn {providerName} trên trang đăng nhập CycleGo.</p>
      ) : (
        <form className="mt-4 max-w-lg space-y-4" onSubmit={submit} noValidate aria-labelledby="password-title" aria-busy={busy}>
          <p id="change-password-hint" className="text-sm text-zinc-600">Mật khẩu mới cần ít nhất 8 ký tự. Sau khi đổi, bạn vẫn đăng nhập ở đây. Ở những nơi khác đang mở tài khoản này, bạn sẽ cần đăng nhập lại.</p>
          <fieldset className="space-y-4" disabled={busy}>
            <Field name="current_password" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" required />
            <Field name="new_password" label="Mật khẩu mới" type="password" autoComplete="new-password" aria-describedby="change-password-hint" required />
            <Field name="confirm_password" label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" required />
            <button className={primaryAction} type="submit">{busy ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}</button>
          </fieldset>
          {notice && <p className={`text-sm ${notice.error ? "text-red-700" : "text-emerald-800"}`} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
        </form>
      )}
    </section>
  );
}

export function ProfilePanel() {
  const { state, updateProfile } = useShop();
  if (!state.profile) return null;
  return (
    <div className="space-y-6" key={state.userId}>
      <VipStatus />
      <ProfileForm profile={state.profile} saveProfile={updateProfile} />
      <PasswordSection provider={state.profile.authProvider} />
    </div>
  );
}
