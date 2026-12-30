"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { SearchCombobox } from "@/components/storefront/search-combobox";

/** Searches inside the current listing. `query` holds the other active filters. */
export function CatalogSearch({ q, query, label }: { q: string; query: string; label: string }) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [applied, setApplied] = useState(q);
  // Follow changes made elsewhere, such as removing the search chip.
  if (q !== applied) {
    setApplied(q);
    setValue(q);
  }

  function search(text: string) {
    const params = new URLSearchParams(query);
    if (text.trim()) params.set("q", text.trim());
    router.push(params.size ? `/products?${params}` : "/products", { scroll: false });
  }

  return (
    <form role="search" aria-label={label} onSubmit={(event) => { event.preventDefault(); search(value); }}
      className="relative flex h-11 w-full items-center rounded-[8px] border border-neutral-400 bg-white focus-within:border-navy-900 sm:ml-auto sm:w-72 lg:w-80">
      <SearchCombobox label={label} placeholder={`${label}…`} value={value} onChange={setValue} filters={query}
        className="h-full min-w-0 flex-1 bg-transparent pl-4 text-sm text-navy-900 outline-none placeholder:text-neutral-600" />
      {value && (
        <button type="button" aria-label="Xóa từ khóa" onClick={() => { setValue(""); if (q) search(""); }}
          className="grid size-9 shrink-0 cursor-pointer place-items-center text-neutral-600 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-brand-600">
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
      <button type="submit" aria-label="Tìm" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-r-[7px] text-navy-900 hover:text-brand-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
        <Search aria-hidden="true" className="size-5" />
      </button>
    </form>
  );
}
