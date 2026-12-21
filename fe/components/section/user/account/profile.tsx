"use client";

import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { ApiRequestError } from "@/lib/api/client";
import { profilePhonePattern, validateProfile, type ProfileFieldErrors } from "@/lib/profile-validation";
import { useShop, loadPendingProfileEmailChange, resendProfileEmailChange, confirmProfileEmailChange, type Profile, type ProfileSaveResult } from "@/lib/storefront/store";
import type { EmailCodeDelivery } from "@/lib/api/auth";
import { EmailChangeVerification } from "./email-change-verification";
import { Field, primaryAction } from "../auth/form-ui";

function ProfileField({ error, ...props }: ComponentProps<typeof Field> & { error?: string }) {
  const errorId = `${props.name}-error`;
  return (
    <div className="space-y-2">
      <Field {...props} aria-invalid={Boolean(error) || undefined}
        aria-describedby={[props["aria-describedby"], error ? errorId : ""].filter(Boolean).join(" ") || undefined} />
      {error && <p id={errorId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function ProfileForm({ profile, saveProfile }: { profile: Profile; saveProfile: (profile: Profile) => Promise<ProfileSaveResult> }) {
  const [values, setValues] = useState(profile);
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
    if (pending.current) return;
    const form = event.currentTarget;
    const next = { name: values.name.trim(), email: values.email.trim().toLowerCase(), phone: (values.phone || "").trim() };
    const nextErrors = validateProfile(next);
    const email = form.elements.namedItem("email") as HTMLInputElement;
    if (!email.validity.valid) nextErrors.email = "Enter a valid email address.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setNotice({ type: "error", text: "Please check the highlighted fields." });
      (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement)?.focus();
      return;
    }

    pending.current = true;
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveProfile(next);
      setValues(saved);
      setEmailVerification(saved.emailVerification ?? null);
      setNotice({ type: "success", text: saved.emailVerification
        ? "Hồ sơ đã lưu. Hãy xác thực email mới để hoàn tất đổi email."
        : "Profile saved." });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        const fields = { full_name: "name", phone_number: "phone", email: "email" } as const;
        const fieldErrors: ProfileFieldErrors = {};
        for (const detail of error.errors || []) {
          const field = fields[detail.field as keyof typeof fields];
          if (field) fieldErrors[field] = detail.message.replace(/^Value error, /, "");
        }
        setErrors(fieldErrors);
      }
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not save your profile. Please try again." });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function change(field: keyof Profile, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setNotice(null);
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="text-2xl font-semibold tracking-tight text-emerald-950">Profile</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">Update the contact details you use for CycleGo.</p>
      <form className="mt-6 max-w-xl" onSubmit={save} noValidate aria-label="Profile" aria-busy={saving}>
        <fieldset disabled={saving || checkingEmail || Boolean(emailVerification)} className="space-y-4">
          <legend className="sr-only">Contact details</legend>
          <ProfileField label="Full name" name="name" autoComplete="name" value={values.name}
            onChange={(event) => change("name", event.target.value)} maxLength={100} required error={errors.name} />
          <ProfileField label="Email address" name="email" type="email" autoComplete="email" value={values.email}
            onChange={(event) => change("email", event.target.value)} maxLength={254} required={Boolean(profile.email)} error={errors.email} />
          <ProfileField label="Phone number" name="phone" type="tel" autoComplete="tel" value={values.phone || ""}
            onChange={(event) => change("phone", event.target.value)} maxLength={32} required pattern={profilePhonePattern}
            aria-describedby="profile-phone-hint" error={errors.phone} />
          <p id="profile-phone-hint" className="text-sm leading-6 text-zinc-500">Use 8–15 digits. Spaces, parentheses, dots, hyphens and a leading + are allowed.</p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button type="submit" disabled={saving} className={primaryAction}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </fieldset>
        {notice && <p role={notice.type === "error" ? "alert" : "status"}
          className={`mt-4 text-sm ${notice.type === "error" ? "text-red-700" : "text-emerald-800"}`}>{notice.text}</p>}
      </form>
      {checkingEmail && <p role="status" className="mt-4 text-sm text-zinc-600">Đang kiểm tra yêu cầu đổi email…</p>}
      {emailVerification && <EmailChangeVerification key={emailVerification.email} delivery={emailVerification}
        onVerify={async (code) => {
          setValues(await confirmProfileEmailChange(emailVerification.email, code));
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
