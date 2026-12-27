"use client"

import Link from "next/link"
import { ArrowUpRight, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { filterComponents, sortComponents, spreadOriginals, type SortOrder } from "@/lib/filter"
import type { Piece } from "@/lib/library"
import { fromSource, ORIGINAL, OTHERS, OURS, type Source } from "@/lib/sources"
import { ComponentCard } from "./component-card"
import { LibraryToolbar } from "./library-toolbar"
import { SourceLogo } from "./source-menu"

export function ComponentGrid({ items, fresh, sources = [] }: { items: Piece[]; fresh?: Set<string>; sources?: Source[] }) {
  const [category, setCategory] = useState("all")
  const [query, setQuery] = useState("")
  const [order, setOrder] = useState<SortOrder>("newest")
  const [source, setSource] = useState("all")
  const section = useRef<HTMLElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const family = sources.find((s) => s.id === source) ?? null
  const sorted = sortComponents(filterComponents(fromSource(items, source, sources), category, query), order)
  const visible = order === "newest" ? spreadOriginals(sorted) : sorted
  const page = family && family.id !== OURS ? { [OTHERS]: { href: "/authors", label: "All authors" }, [ORIGINAL]: { href: "/original", label: "What you get" } }[family.id] ?? { href: `/@${family.id}`, label: "Their page" } : null

  // ?from=<handle> opens one family, so a family can be shared as a link.
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from")
    if (from && sources.some((s) => s.id === from)) setSource(from)
  }, [sources])

  /** The cards settle into place after a change; the top of the list comes back if it was scrolled away. */
  const settle = () => {
    const top = section.current?.getBoundingClientRect().top ?? 0
    if (top < 0) section.current?.scrollIntoView({ block: "start" })
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    grid.current?.animate?.([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" })
  }
  const pickSource = (id: string) => {
    setSource(id)
    settle()
    const url = new URL(window.location.href)
    if (id === "all") url.searchParams.delete("from")
    else url.searchParams.set("from", id)
    window.history.replaceState(window.history.state, "", url)
  }

  return (
    <section ref={section} id="components" className="scroll-mt-20">
      <div className="relative z-20 mb-6 has-[[aria-expanded=true]]:z-[60]">
        <LibraryToolbar
          category={category}
          onCategory={(v) => (setCategory(v), settle())}
          order={order}
          onOrder={(v) => (setOrder(v), settle())}
          query={query}
          onQuery={setQuery}
          sources={sources}
          source={source}
          onSource={pickSource}
          total={items.length}
          kinds={new Set(items.map((m) => m.category)).size > 1}
        />
      </div>
      {family && (
        <div key={family.id} className="mb-6 flex animate-in items-center gap-3 duration-300 fade-in slide-in-from-top-2">
          <SourceLogo source={family} className="size-9 rounded-[10px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{family.name}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {visible.length} {visible.length === 1 ? "component" : "components"}
              {family.id === ORIGINAL ? ", free to play with, the code is for buyers" : family.id !== OURS && family.id !== OTHERS && " inspired by their work"}
            </p>
          </div>
          {page && (
            <Link href={page.href} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground">
              {page.label}
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          )}
          <button type="button" aria-label="Show everyone" onClick={() => pickSource("all")} className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      {visible.length > 0 ? (
        <div ref={grid} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((meta) => (
            <ComponentCard key={meta.slug} meta={meta} isNew={fresh?.has(meta.slug)} />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Nothing here yet.{" "}
          <Link href="/requests" className="text-highlight underline-offset-4 hover:underline">
            Request it
          </Link>
          .
        </p>
      )}
    </section>
  )
}
