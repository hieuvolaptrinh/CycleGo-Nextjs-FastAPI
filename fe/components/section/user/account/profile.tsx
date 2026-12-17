"use client";

import { useState, type FormEvent } from "react";
import { useShop } from "@/lib/storefront/store";
import { Field, fieldValue, primaryAction } from "../auth/form-ui";

export function ProfilePanel() {
  const { state, updateProfile } = useShop();
  const [message, setMessage] = useState("");
  const profile = state.profile;
  if (!profile) return null;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = fieldValue(form, "name");

    if (!name) {
      setMessage("Enter your full name.");
      return;
    }

    updateProfile({ name, email: fieldValue(form, "email").toLowerCase(), phone: fieldValue(form, "phone") || undefined });
    setMessage("Profile saved.");
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="text-2xl font-semibold tracking-tight text-emerald-950">Profile</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">Update the contact details you use for CycleGo.</p>
      <form className="mt-6 max-w-xl space-y-4" onSubmit={save} onChange={() => setMessage("")}>
        <Field label="Full name" name="name" autoComplete="name" defaultValue={profile.name} maxLength={100} required />
        <Field label="Email address" name="email" type="email" autoComplete="email" defaultValue={profile.email} maxLength={254} required />
        <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} maxLength={32} />
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button type="submit" className={primaryAction}>Save changes</button>
          <p role="status" className="text-sm text-zinc-700">{message}</p>
        </div>
      </form>
    </section>
  );
}
