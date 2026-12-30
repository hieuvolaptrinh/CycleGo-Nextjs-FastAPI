"use client"

import * as React from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react"
import { cn } from "cn"

const Combobox = ComboboxPrimitive.Root

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
  return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />
}

function ComboboxTrigger({
  className,
  children,
  ...props
}: ComboboxPrimitive.Trigger.Props) {
  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      className={cn(
        "flex h-8 w-52 shrink-0 cursor-pointer items-center justify-between gap-1.5 rounded-md border border-navy-100 bg-bg px-2.5 text-left text-[12px] leading-4 text-fg transition-colors outline-none hover:border-navy-200 focus-visible:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-400/40 disabled:cursor-not-allowed disabled:opacity-50 data-[popup-open]:border-brand-400",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.Icon className="shrink-0 text-fg-muted">
        <ChevronDownIcon className="size-3.5" />
      </ComboboxPrimitive.Icon>
    </ComboboxPrimitive.Trigger>
  )
}

function ComboboxContent({
  className,
  children,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  anchor,
  ...props
}: ComboboxPrimitive.Popup.Props &
  Pick<
    ComboboxPrimitive.Positioner.Props,
    "side" | "sideOffset" | "align" | "alignOffset" | "anchor"
  >) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate z-50"
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "relative flex max-h-(--available-height) w-(--anchor-width) min-w-52 origin-(--transform-origin) flex-col overflow-hidden rounded-lg border border-navy-100 bg-bg text-fg shadow-lg outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 transition-[opacity,transform] duration-150",
            className
          )}
          {...props}
        >
          {children}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

function ComboboxSearch({ className, ...props }: ComboboxPrimitive.Input.Props) {
  return (
    <div className="flex items-center gap-1.5 border-b border-navy-100 px-2.5">
      <ComboboxPrimitive.Input
        data-slot="combobox-search"
        className={cn(
          "h-8 w-full min-w-0 bg-transparent text-[12px] leading-4 text-fg outline-none placeholder:text-fg-muted",
          className
        )}
        {...props}
      />
      <ComboboxPrimitive.Clear
        aria-label="Xóa tìm kiếm"
        className="grid size-5 shrink-0 place-items-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg"
      >
        <XIcon className="size-3.5" />
      </ComboboxPrimitive.Clear>
    </div>
  )
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn("max-h-72 overflow-y-auto p-1 outline-none", className)}
      {...props}
    />
  )
}

function ComboboxItem({
  className,
  children,
  ...props
}: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "relative flex min-h-7 cursor-default items-center gap-2 rounded-md py-1 pr-7 pl-2 text-[12px] leading-4 text-fg outline-none select-none data-highlighted:bg-brand-50 data-highlighted:text-brand-900 data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator className="absolute right-2 grid size-3.5 place-items-center text-brand-700">
        <CheckIcon className="size-3.5" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  )
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn("px-3 py-4 text-center text-[12px] leading-4 text-fg-muted empty:m-0 empty:p-0", className)}
      {...props}
    />
  )
}

export {
  Combobox,
  ComboboxValue,
  ComboboxTrigger,
  ComboboxContent,
  ComboboxSearch,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
}
