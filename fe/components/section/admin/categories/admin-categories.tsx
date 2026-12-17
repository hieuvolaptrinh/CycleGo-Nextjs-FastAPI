"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAdmin, upsert, type NamedEntry } from "../data";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

type Group = "categories" | "brands";

export function AdminCategories() {
  const { data, apply } = useAdmin();
  const [editing, setEditing] = useState<{ group: Group; entry?: NamedEntry } | null>(null);
  const [feedback, setFeedback] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const { group, entry } = editing;
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name) return;
    if (data[group].some((item) => item.id !== entry?.id && item.name.toLowerCase() === name.toLowerCase())) {
      setFeedback("This name already exists.");
      return;
    }
    const column = group === "brands" ? "brand" : "category";
    apply((previous) => ({
      ...previous,
      [group]: upsert(previous[group], { id: entry?.id ?? crypto.randomUUID(), name }),
      products: entry ? previous.products.map((product) => product[column] === entry.name ? { ...product, [column]: name } : product) : previous.products,
    }));
    setEditing(null);
  }

  function remove(group: Group, entry: NamedEntry) {
    const column = group === "brands" ? "brand" : "category";
    if (data.products.some((product) => product[column] === entry.name)) {
      setFeedback(`${entry.name} is assigned to a product. Reassign those products first.`);
      return;
    }
    setFeedback("");
    apply((previous) => ({ ...previous, [group]: previous[group].filter(({ id }) => id !== entry.id) }));
  }

  return (
    <>
      <AdminHeading title="Categories & brands" description="Organize the demo catalog so products are easier to find." />
      {feedback && !editing && <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{feedback}</p>}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {(["categories", "brands"] as const).map((group) => (
          <section key={group} className="rounded-2xl border border-emerald-950/10 bg-white">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="text-xl font-bold capitalize">{group}</h2>
              <Button variant="outline" onClick={() => { setFeedback(""); setEditing({ group }); }}><Plus aria-hidden /> {group === "brands" ? "Add brand" : "Add category"}</Button>
            </div>
            {data[group].length ? <ul className="divide-y">{data[group].map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="font-medium">{entry.name}</span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label={`Edit ${entry.name}`} onClick={() => { setFeedback(""); setEditing({ group, entry }); }}><Pencil aria-hidden /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${entry.name}`} onClick={() => remove(group, entry)}><Trash2 aria-hidden /></Button>
                </div>
              </li>
            ))}</ul> : <AdminEmpty>No {group} yet.</AdminEmpty>}
          </section>
        ))}
      </div>
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) { setEditing(null); setFeedback(""); } }}>
        <DialogContent className="p-6">
          <DialogHeader><DialogTitle>{editing?.entry ? "Edit" : "Add"} {editing?.group === "brands" ? "brand" : "category"}</DialogTitle><DialogDescription>Choose a unique name for the catalog.</DialogDescription></DialogHeader>
          <form key={editing?.entry?.id ?? "new"} onSubmit={save} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">Name<Input name="name" required defaultValue={editing?.entry?.name} /></label>
            {feedback && <p role="alert" className="text-sm text-red-800">{feedback}</p>}
            <Button type="submit">Save</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
