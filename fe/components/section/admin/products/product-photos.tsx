"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, Star, X } from "lucide-react";
import { MAX_PRODUCT_IMAGES, validateImageFile } from "@/lib/admin-product";

export type Photo = { src: string; index: number; file?: never } | { src: string; file: File; index?: never };

export function ProductPhotos({ photos, onChange, error }: {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  error?: string;
}) {
  const [warning, setWarning] = useState("");
  const [dragging, setDragging] = useState(false);
  const blobs = useRef(new Set<string>());
  useEffect(() => {
    const urls = blobs.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);

  function add(list: FileList) {
    const files = Array.from(list);
    if (!files.length) return;
    if (photos.length + files.length > MAX_PRODUCT_IMAGES)
      return setWarning(`Mỗi sản phẩm có tối đa ${MAX_PRODUCT_IMAGES} ảnh.`);
    for (const file of files) {
      const message = validateImageFile(file);
      if (message) return setWarning(message);
    }
    const selected = [...photos.flatMap(p => p.file ? [p.file] : []), ...files];
    if (selected.reduce((sum, file) => sum + file.size, 0) > 25 * 1024 ** 2)
      return setWarning("Mỗi lần lưu được tải lên tối đa 25 MB.");
    if (new Set(selected.map(f => JSON.stringify([f.name, f.size, f.lastModified]))).size !== selected.length)
      return setWarning("Có ảnh đã được chọn. Hãy bỏ ảnh trùng và thử lại.");
    setWarning("");
    onChange([...photos, ...files.map(file => {
      const src = URL.createObjectURL(file);
      blobs.current.add(src);
      return { file, src };
    })]);
  }

  function move(from: number, to: number) {
    const next = [...photos];
    const [item] = next.splice(from, 1);
    if (to >= 0) next.splice(to, 0, item);
    else if (item.file) {
      URL.revokeObjectURL(item.src);
      blobs.current.delete(item.src);
    }
    setWarning("");
    onChange(next);
  }

  const action = "grid size-8 place-items-center rounded-md text-navy-700 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-25";
  return <fieldset className="grid min-w-0 gap-3 border-t border-border pt-3">
    <legend className="pr-2 font-semibold text-navy-700">Ảnh sản phẩm <span className="ml-1 text-caption font-normal text-fg-muted">{photos.length}/{MAX_PRODUCT_IMAGES}</span></legend>
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 transition-colors focus-within:ring-2 focus-within:ring-brand-600 ${dragging ? "border-brand-600 bg-brand-50" : "border-navy-200 bg-bg-subtle hover:border-brand-600"}`}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (!event.currentTarget.querySelector("input")?.matches(":disabled")) add(event.dataTransfer.files);
      }}>
      <input className="sr-only" name="image_urls" type="file" multiple accept="image/jpeg,image/png,image/webp"
        onChange={event => { if (event.target.files) add(event.target.files); event.target.value = ""; }} />
      <ImagePlus className="size-6 shrink-0 text-brand-700" aria-hidden />
      <span><span className="block font-medium text-brand-700">Chọn nhiều ảnh hoặc kéo thả vào đây</span>
        <span className="text-caption text-fg-muted">JPG, PNG, WebP · 5 MB/ảnh · 25 MB/lần lưu</span></span>
    </label>
    {(warning || error) && <p role="alert" className="text-sm text-danger-600">{warning || error}</p>}
    {photos.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((photo, i) => <li key={photo.index ?? photo.src} className={`overflow-hidden rounded-xl border bg-white ${i === 0 ? "border-brand-600" : "border-border"}`}>
        <div className="relative aspect-[3/2]">
          <Image unoptimized fill src={photo.src} alt={photo.file?.name ?? `Ảnh sản phẩm ${i + 1}`} className="object-contain" />
          {i === 0 && <span className="absolute left-2 top-2 rounded-md bg-brand-700 px-2 py-1 text-xs text-white">Ảnh bìa</span>}
        </div>
        <div className="flex justify-between border-t border-border p-1">
          <button type="button" className={action} disabled={!i} aria-label={`Đặt ảnh ${i + 1} làm ảnh bìa`} title="Đặt làm ảnh bìa" onClick={() => move(i, 0)}><Star size={16} fill={i ? "none" : "currentColor"} /></button>
          <button type="button" className={action} disabled={!i} aria-label={`Di chuyển ảnh ${i + 1} sang trái`} onClick={() => move(i, i - 1)}><ArrowLeft size={16} /></button>
          <button type="button" className={action} disabled={i === photos.length - 1} aria-label={`Di chuyển ảnh ${i + 1} sang phải`} onClick={() => move(i, i + 1)}><ArrowRight size={16} /></button>
          <button type="button" className={action + " text-danger-600"} aria-label={`Gỡ ảnh ${i + 1}`} title="Gỡ ảnh" onClick={() => move(i, -1)}><X size={16} /></button>
        </div>
      </li>)}
    </ul>}
  </fieldset>;
}
