"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";
import { useAdmin, upsert, type AdminPromotion } from "../data";

export function AdminPromotions() {
  const { data, apply } = useAdmin();
  const [editing, setEditing] = useState<AdminPromotion | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminPromotion | null>(null);
  const promotion = typeof editing === "object" ? editing : null;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const description = String(form.get("description")).trim();
    if (!name || !description) return;
    const entry = { id: promotion?.id ?? crypto.randomUUID(), name, description, enabled: form.has("enabled") };
    apply((previous) => ({ ...previous, promotions: upsert(previous.promotions, entry) }));
    setEditing(null);
  }

  return (
    <>
      <AdminHeading title="Promotions" description="Draft and manage offers in the admin demo." action={<Button size="lg" onClick={() => setEditing("new")}><Plus aria-hidden /> Add promotion</Button>} />
      {data.promotions.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.promotions.map((item) => (
            <article key={item.id} className="rounded-2xl border border-emerald-950/10 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-800"><TicketPercent size={20} aria-hidden /></span>
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium">{item.enabled ? "Active" : "Draft"}</span>
              </div>
              <h2 className="mt-4 text-xl font-bold">{item.name}</h2>
              <p className="mt-2 text-sm text-zinc-600">{item.description}</p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" onClick={() => setEditing(item)}><Pencil aria-hidden /> Edit</Button>
                <Button variant="ghost" onClick={() => setDeleting(item)}><Trash2 aria-hidden /> Delete</Button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="rounded-2xl border bg-white"><AdminEmpty>No promotions yet.</AdminEmpty></div>}
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="p-6 sm:max-w-md">
          <DialogHeader><DialogTitle>{promotion ? "Edit promotion" : "Add promotion"}</DialogTitle><DialogDescription>Enter the name and offer details.</DialogDescription></DialogHeader>
          <form onSubmit={save} key={promotion?.id ?? "new"} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">Name<Input name="name" required defaultValue={promotion?.name} /></label>
            <label className="grid gap-1.5 font-medium">Terms<Textarea name="description" required defaultValue={promotion?.description} /></label>
            <label className="flex gap-2"><input name="enabled" type="checkbox" className="accent-trail" defaultChecked={promotion?.enabled ?? true} /> Active</label>
            <Button type="submit">Save promotion</Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>Delete {deleting?.name}?</DialogTitle><DialogDescription>This removes the offer from the admin demo.</DialogDescription></DialogHeader>
          <Button variant="destructive" onClick={() => { apply((previous) => ({ ...previous, promotions: previous.promotions.filter(({ id }) => id !== deleting?.id) })); setDeleting(null); }}>Delete promotion</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
