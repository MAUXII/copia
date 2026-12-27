"use client"

import { ArrowDownAZ, Clock, Search, X } from "lucide-react"
import { useEffect, useRef } from "react"
import type { SortOrder } from "@/lib/filter"
import { CATEGORIES } from "@/lib/schema"
import type { Source } from "@/lib/sources"
import { cn } from "@/lib/utils"
import { SegmentedControl } from "@/registry/segmented-control/segmented-control"
import { SourceMenu } from "./source-menu"

const CATEGORY_OPTIONS = ["all", ...CATEGORIES].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))
const ORDERS = [
  { value: "newest", label: "Newest", icon: <Clock /> },
  { value: "name", label: "A–Z", icon: <ArrowDownAZ /> },
]
const TRACK = "bg-foreground/[0.05] dark:[&_.bg-background]:bg-foreground/[0.12]"

/** Search: "/" jumps to it, Escape empties it. */
function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const jump = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName)) return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener("keydown", jump)
    return () => window.removeEventListener("keydown", jump)
  }, [])
  return (
    <label className="group flex h-9 min-w-0 flex-1 basis-full cursor-text sm:basis-0 items-center gap-2 rounded-full bg-foreground/[0.05] pr-1.5 pl-3 text-xs ring-1 ring-transparent transition-[width,background-color,box-shadow] duration-300 ease-out focus-within:bg-transparent focus-within:ring-foreground/20 hover:bg-foreground/[0.08] focus-within:hover:bg-transparent xl:w-44 xl:flex-none xl:basis-auto xl:focus-within:w-60">
      <Search className="size-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-foreground" aria-hidden />
      <input
        ref={input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return
          if (value) onChange("")
          else e.currentTarget.blur()
        }}
        placeholder="Search"
        aria-label="Search components"
        className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-xs"
      />
      {value ? (
        <button type="button" aria-label="Clear search" onClick={() => (onChange(""), input.current?.focus())} className="grid size-6 shrink-0 animate-in place-items-center rounded-full text-muted-foreground duration-200 zoom-in-50 fade-in hover:bg-foreground/10 hover:text-foreground">
          <X className="size-3.5" aria-hidden />
        </button>
      ) : (
        <kbd aria-hidden className="mr-1 hidden size-5 place-items-center rounded-md bg-foreground/[0.07] font-sans text-[11px] text-muted-foreground transition-opacity group-focus-within:opacity-0 sm:grid">
          /
        </kbd>
      )}
    </label>
  )
}

type Props = {
  category: string
  onCategory: (value: string) => void
  order: SortOrder
  onOrder: (value: SortOrder) => void
  query: string
  onQuery: (value: string) => void
  sources: Source[]
  source: string
  onSource: (id: string) => void
  total: number
  /** False when everything here is of one kind. */
  kinds?: boolean
}

/** The library's controls: what kind, from whom, in which order, and search. */
export function LibraryToolbar({ category, onCategory, order, onOrder, query, onQuery, sources, source, onSource, total, kinds = true }: Props) {
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      {kinds && (
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          <SegmentedControl label="Category" size="sm" options={CATEGORY_OPTIONS} value={category} onValueChange={onCategory} className={TRACK} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        {sources.length > 1 && <SourceMenu sources={sources} value={source} total={total} onChange={onSource} />}
        <SegmentedControl label="Sort by" size="sm" labels="active" options={ORDERS} value={order} onValueChange={(v) => onOrder(v as SortOrder)} className={cn(TRACK, "shrink-0 [&>button]:px-2.5")} />
        <SearchField value={query} onChange={onQuery} />
      </div>
    </div>
  )
}
