"use client";

import { useState, type FormEvent } from "react";
import { MapPin, Plus } from "lucide-react";
import { useShop, type Address } from "@/lib/storefront/store";
import { Field, fieldValue, primaryAction, secondaryAction, textAction } from "../auth/form-ui";

export function AddressesPanel() {
  const { state, saveAddress, setDefaultAddress, removeAddress } = useShop();
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const { addresses, profile } = state;

  async function save(address: Address) {
    await saveAddress(address);
    setEditor(null);
    setMessage("Address saved.");
  }

  async function changeAddress(action: () => Promise<void>, success: string) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setRemoving(null);
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the address.");
    } finally { setBusy(false); }
  }

  function openEditor(id: string) {
    setRemoving(null);
    setEditor(id);
    setMessage("");
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-emerald-950">Delivery addresses</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">Save addresses for checkout and choose your default.</p>
        </div>
        {editor !== "new" && (
          <button type="button" className={primaryAction} onClick={() => openEditor("new")}>
            <Plus aria-hidden="true" className="size-4" /> Add address
          </button>
        )}
      </div>

      <p role="status" className="text-sm text-emerald-800 not-empty:mt-2">{message}</p>

      {editor === "new" && (
        <div className="mt-6">
          <AddressEditor
            address={{ id: "", label: "", name: profile?.name ?? "", phone: profile?.phone ?? "", line1: "", city: "", isDefault: !addresses.some((address) => address.isDefault) }}
            onSave={save}
            onCancel={() => setEditor(null)}
          />
        </div>
      )}

      {!addresses.length && editor !== "new" && (
        <div className="mt-6 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-7 text-center">
          <MapPin aria-hidden="true" className="mx-auto mb-3 size-6 text-emerald-800" />
          <h3 className="font-semibold text-emerald-950">No saved addresses</h3>
          <p className="mt-2 text-sm text-zinc-600">Add your first delivery address to use at checkout.</p>
        </div>
      )}

      {addresses.length > 0 && (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className={editor === address.id ? "lg:col-span-2" : undefined}>
              {editor === address.id ? (
                <AddressEditor address={address} onSave={save} onCancel={() => setEditor(null)} />
              ) : (
                <article className="flex h-full min-w-0 flex-col rounded-2xl border border-zinc-200 px-4 py-5 sm:px-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                    <h3 className="font-semibold break-words text-zinc-900">{address.label}</h3>
                    {address.isDefault && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">Default</span>}
                  </div>
                  <AddressDetails address={address} />
                  <div className="mt-auto pt-4">
                    {removing === address.id ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-zinc-800">Remove this address?</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <button type="button" className="rounded-sm text-sm font-semibold text-red-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700" disabled={busy} onClick={() => void changeAddress(() => removeAddress(address.id), "Address removed.")}>Remove address</button>
                          <button type="button" className={textAction} onClick={() => setRemoving(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        <button type="button" className={textAction} onClick={() => openEditor(address.id)} aria-label={`Edit ${address.label}`}>Edit</button>
                        <button type="button" className={textAction} onClick={() => setRemoving(address.id)} aria-label={`Remove ${address.label}`}>Remove</button>
                        {!address.isDefault && (
                          <button type="button" className={textAction} aria-label={`Make ${address.label} the default address`} disabled={busy} onClick={() => void changeAddress(() => setDefaultAddress(address.id), "Default address updated.")}>Make default</button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AddressDetails({ address }: { address: Pick<Address, "name" | "phone" | "line1" | "city" | "postalCode"> }) {
  return (
    <address className="text-sm leading-6 break-words text-zinc-700 not-italic">
      <span className="block font-medium text-zinc-900">{address.name}</span>
      <span className="block">{address.line1}</span>
      <span className="block">{[address.city, address.postalCode].filter(Boolean).join(" ")}</span>
      <span className="block">{address.phone}</span>
    </address>
  );
}

export function AddressEditor({ address, onSave, onCancel }: { address: Address; onSave: (address: Address) => Promise<void>; onCancel: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const label = fieldValue(form, "label");
    const name = fieldValue(form, "name");
    const phone = fieldValue(form, "phone");
    const line1 = fieldValue(form, "line1");
    const city = fieldValue(form, "city");

    if (!label || !name || !phone || !line1 || !city) {
      setError("Complete all required address fields.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        id: address.id,
        label,
        name,
        phone,
        line1,
        city,
        postalCode: fieldValue(form, "postalCode") || undefined,
        isDefault: address.isDefault || form.has("isDefault"),
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the address.");
    } finally { setSaving(false); }
  }

  return (
    <form className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5" onSubmit={submit}>
      <h3 className="text-lg font-semibold text-emerald-950">{address.id ? "Edit address" : "New address"}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Address label" name="label" defaultValue={address.label} placeholder="Home, work…" maxLength={60} required />
        <Field label="Recipient name" name="name" defaultValue={address.name} autoComplete="shipping name" maxLength={100} required />
        <Field label="Phone number" name="phone" type="tel" defaultValue={address.phone} autoComplete="shipping tel" maxLength={32} pattern="[+0-9 .\(\)\-]{8,32}" required />
        <Field label="Street address" name="line1" defaultValue={address.line1} autoComplete="shipping address-line1" minLength={5} maxLength={180} required />
        <Field label="City" name="city" defaultValue={address.city} autoComplete="shipping address-level2" minLength={2} maxLength={100} required />
        <Field label="Postal code (optional)" name="postalCode" defaultValue={address.postalCode} autoComplete="shipping postal-code" maxLength={20} />
      </div>
      {address.isDefault ? (
        <p className="text-sm text-emerald-900">Default delivery address</p>
      ) : (
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
          <input type="checkbox" name="isDefault" className="size-4 accent-emerald-700" /> Set as default address
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={primaryAction}>{saving ? "Saving…" : "Save address"}</button>
        <button type="button" disabled={saving} className={secondaryAction} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
