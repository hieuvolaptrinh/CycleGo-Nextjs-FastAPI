"use client";
import { addressLabel, customerMessage } from "@/lib/storefront/display-text";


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
    setMessage("Đã lưu địa chỉ.");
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
      setMessage(customerMessage(error, "Không thể cập nhật địa chỉ. Vui lòng thử lại."));
    } finally { setBusy(false); }
  }

  function openEditor(id: string) {
    setRemoving(null);
    setEditor(id);
    setMessage("");
  }

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-navy-900">Sổ địa chỉ</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">Lưu địa chỉ nhận hàng và chọn địa chỉ mặc định khi thanh toán.</p>
        </div>
        {editor !== "new" && (
          <button type="button" className={primaryAction} onClick={() => openEditor("new")}>
            <Plus aria-hidden="true" className="size-4" /> Thêm địa chỉ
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
          <h3 className="font-semibold text-emerald-950">Bạn chưa có địa chỉ nào</h3>
          <p className="mt-2 text-sm text-zinc-600">Thêm địa chỉ nhận hàng đầu tiên để thanh toán nhanh hơn.</p>
        </div>
      )}

      {addresses.length > 0 && (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className={editor === address.id ? "lg:col-span-2" : undefined}>
              {editor === address.id ? (
                <AddressEditor address={address} onSave={save} onCancel={() => setEditor(null)} />
              ) : (
                <article className="flex h-full min-w-0 flex-col rounded-2xl border border-navy-100 bg-slate-50/60 px-4 py-5 sm:px-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                    <h3 className="font-semibold break-words text-zinc-900">{addressLabel(address.label)}</h3>
                    {address.isDefault && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">Mặc định</span>}
                  </div>
                  <AddressDetails address={address} />
                  <div className="mt-auto pt-4">
                    {removing === address.id ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-zinc-800">Bạn muốn xóa địa chỉ này?</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <button type="button" className="rounded-sm text-sm font-semibold text-red-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700" disabled={busy} onClick={() => void changeAddress(() => removeAddress(address.id), "Đã xóa địa chỉ.")}>Xóa địa chỉ</button>
                          <button type="button" className={textAction} onClick={() => setRemoving(null)}>Hủy</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        <button type="button" className={textAction} onClick={() => openEditor(address.id)} aria-label={`Chỉnh sửa ${addressLabel(address.label)}`}>Chỉnh sửa</button>
                        <button type="button" className={textAction} onClick={() => setRemoving(address.id)} aria-label={`Xóa ${addressLabel(address.label)}`}>Xóa</button>
                        {!address.isDefault && (
                          <button type="button" className={textAction} aria-label={`Đặt ${addressLabel(address.label)} làm địa chỉ mặc định`} disabled={busy} onClick={() => void changeAddress(() => setDefaultAddress(address.id), "Đã cập nhật địa chỉ mặc định.")}>Đặt làm mặc định</button>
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
      setError("Vui lòng điền đầy đủ các trường bắt buộc.");
      return;
    }
    if (!event.currentTarget.checkValidity()) {
      setError("Vui lòng kiểm tra số điện thoại, địa chỉ và tỉnh/thành phố.");
      event.currentTarget.querySelector<HTMLInputElement>("input:invalid")?.focus();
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
      setError(customerMessage(error, "Không thể lưu địa chỉ. Vui lòng kiểm tra thông tin và thử lại."));
    } finally { setSaving(false); }
  }

  return (
    <form className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5" onSubmit={submit} noValidate>
      <h3 className="text-lg font-semibold text-emerald-950">{address.id ? "Chỉnh sửa địa chỉ" : "Địa chỉ mới"}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên gợi nhớ" name="label" defaultValue={address.label} placeholder="Nhà riêng, công ty…" maxLength={60} required />
        <Field label="Tên người nhận" name="name" defaultValue={address.name} autoComplete="shipping name" maxLength={100} required />
        <Field label="Số điện thoại" name="phone" type="tel" defaultValue={address.phone} autoComplete="shipping tel" maxLength={32} pattern="[+0-9 .\(\)\-]{8,32}" required />
        <Field label="Số nhà, tên đường" name="line1" defaultValue={address.line1} autoComplete="shipping address-line1" minLength={5} maxLength={180} required />
        <Field label="Tỉnh/thành phố" name="city" defaultValue={address.city} autoComplete="shipping address-level2" minLength={2} maxLength={100} required />
        <Field label="Mã bưu chính (không bắt buộc)" name="postalCode" defaultValue={address.postalCode} autoComplete="shipping postal-code" maxLength={20} />
      </div>
      {address.isDefault ? (
        <p className="text-sm text-emerald-900">Địa chỉ giao hàng mặc định</p>
      ) : (
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
          <input type="checkbox" name="isDefault" className="size-4 accent-emerald-700" /> Đặt làm địa chỉ mặc định
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={primaryAction}>{saving ? "Đang lưu…" : "Lưu địa chỉ"}</button>
        <button type="button" disabled={saving} className={secondaryAction} onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}
