"use client";

import { cn } from "cn";

/**
 * VariantPicker — design-system.md mục 2.4 (HN02 · #137).
 * Nhóm theo thuộc tính ("Khung", "Màu"…). Chip 40px, radius-md.
 * Chọn: viền brand-600 2px + nền brand-50. Hết hàng: gạch chéo nền nhẹ,
 * aria-disabled (vẫn đọc được bởi trình đọc màn hình) — bấm được để xem giá,
 * việc chặn nút mua do trang chi tiết quyết định.
 */
export type VariantChoice = {
  id: string;
  /** Nhãn hiển thị trên chip, VD "M", "Slate", "700c × 42 mm". */
  label: string;
  /** Tên nhóm thuộc tính, VD "Khung", "Màu". */
  group: string;
  available?: boolean;
};

export function VariantPicker({
  choices,
  selectedId,
  onSelect,
  className,
}: {
  choices: VariantChoice[];
  selectedId?: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const groups: { group: string; choices: VariantChoice[] }[] = [];
  for (const choice of choices) {
    const last = groups[groups.length - 1];
    if (last && last.group === choice.group) {
      last.choices.push(choice);
    } else {
      groups.push({ group: choice.group, choices: [choice] });
    }
  }

  return (
    <div data-slot="store-variant-picker" className={cn("flex flex-col gap-4", className)}>
      {groups.map(({ group, choices: groupChoices }) => (
        <div key={group} className="flex flex-col gap-2">
          <p className="text-body-sm text-fg-muted">{group}</p>
          <div role="radiogroup" aria-label={group} className="flex flex-wrap gap-2">
            {groupChoices.map((choice) => {
              const selected = choice.id === selectedId;
              const available = choice.available !== false;
              return (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-disabled={!available || undefined}
                  title={available ? undefined : "Hết hàng — chọn option khác"}
                  className={cn(
                    "inline-flex h-10 min-w-10 items-center justify-center rounded-md border-2 px-3 text-body-sm transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                    selected
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-border bg-bg text-fg hover:bg-bg-subtle",
                    !available && "cursor-not-allowed text-fg-muted",
                  )}
                  style={
                    available
                      ? undefined
                      : {
                        backgroundImage:
                          "repeating-linear-gradient(45deg, transparent 0 6px, var(--color-neutral-200) 6px 7px)",
                      }
                  }
                  onClick={() => onSelect(choice.id)}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
