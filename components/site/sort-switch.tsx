"use client"

import type { SortOrder } from "@/lib/filter"
import { cn } from "@/lib/utils"

const ORDERS: { value: SortOrder; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "name", label: "A–Z" },
]

/** Puts the latest components first, or all of them in alphabetical order. */
export function SortSwitch({ value, onChange }: { value: SortOrder; onChange: (value: SortOrder) => void }) {
  return (
    <div role="group" aria-label="Sort by" className="flex h-9 shrink-0 items-center rounded-lg border bg-card p-1 text-sm">
      {ORDERS.map((order) => (
        <button
          key={order.value}
          type="button"
          aria-pressed={value === order.value}
          onClick={() => onChange(order.value)}
          className={cn(
            "h-full rounded-md px-2.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === order.value ? "bg-foreground/[0.08] font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {order.label}
        </button>
      ))}
    </div>
  )
}
