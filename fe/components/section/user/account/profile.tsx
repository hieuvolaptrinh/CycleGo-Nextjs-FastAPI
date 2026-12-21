"use client";

import { useState, type FormEvent } from "react";
import { useShop } from "@/lib/storefront/store";
import { Field, fieldValue, primaryAction } from "../auth/form-ui";

export function ProfilePanel() {
  const { state, updateProfile } = useShop();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const profile = state.profile;
  if (!profile) return null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const name = fieldValue(form, "name");

    if (!name) {
      setMessage("Enter your full name.");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ name, email: fieldValue(form, "email").toLowerCase(), phone: fieldValue(form, "phone") });
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your profile.");
    } finally { setSaving(false); }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="text-2xl font-semibold tracking-tight text-emerald-950">Profile</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">Update the contact details you use for CycleGo.</p>
      <form className="mt-6 max-w-xl space-y-4" onSubmit={save} onChange={() => setMessage("")}>
        <Field label="Full name" name="name" autoComplete="name" defaultValue={profile.name} maxLength={100} required />
        <Field label="Email address" name="email" type="email" autoComplete="email" defaultValue={profile.email} maxLength={254} required={Boolean(profile.email)} />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} maxLength={32} required pattern="[+0-9 .\(\)\-]{8,32}" />
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button type="submit" disabled={saving} className={primaryAction}>{saving ? "Saving…" : "Save changes"}</button>
          <p role="status" className="text-sm text-zinc-700">{message}</p>
        </div>
      </form>
    </section>
  );
}
