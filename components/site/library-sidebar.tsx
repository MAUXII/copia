"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CollectionSwitch } from "@/components/site/collection-switch"
import { NewBadge } from "@/components/site/new-badge"
import { OriginalLock } from "@/components/site/original/original-badge"
import { newestSlugs } from "@/lib/filter"
import type { Piece } from "@/lib/library"
import { CATEGORIES } from "@/lib/schema"
import { cn } from "@/lib/utils"

type Collection = "all" | "craft" | "copies" | "agents" | "templates"

const CATEGORY_LABELS: Record<string, string> = { buttons: "Buttons", text: "Text", cards: "Cards", navigation: "Navigation", effects: "Effects" }

/** Sidebar links: 14px, 4×10 padding, 8px corners, the active one on a 6% foreground wash. */
function SidebarLink({ href, active, isNew, locked, children }: { href: string; active?: boolean; isNew?: boolean; locked?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        active ? "bg-foreground/[0.06] font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span className="truncate">{children}</span>
      {isNew && <NewBadge />}
      {locked && <OriginalLock />}
    </Link>
  )
}

/** 11px semibold uppercase section label with a count pill. */
function SectionLabel({ children, count }: { children: React.ReactNode; count: number }) {
  return (
    <p className="mb-1.5 flex items-center gap-2 px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
      {children}
      <span className="rounded-md bg-muted px-1.5 font-mono text-[10px] font-medium tabular-nums">{count}</span>
    </p>
  )
}

/** Left column, pinned to the edge: collection switch, then the components by category. */
export function LibrarySidebar({ all }: { all: Piece[] }) {
  // Lives in the shared layout, so it stays mounted between collections and the switch animates.
  const pathname = usePathname()
  const active = ((["craft", "copies", "agents", "templates"] as const).find((c) => pathname.endsWith(`/${c}`)) ?? "all") as Collection
  const items = active === "all" ? all : all.filter((m) => m.collection === active)
  const counts = { all: all.length, craft: 0, copies: 0, agents: 0, templates: 0 }
  for (const m of all) counts[m.collection]++
  const newest = newestSlugs(all.filter((m) => !m.original))
  return (
    <div className="hidden md:block">
      <div className="sticky top-14 h-[calc(100dvh-3.5rem)] w-60 overflow-y-auto py-6 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <nav aria-label="Components" className="flex flex-col gap-6">
          <CollectionSwitch active={active} counts={counts} />
          {CATEGORIES.map((category) => {
            const list = items.filter((m) => m.category === category)
            if (!list.length) return null
            return (
              <div key={category} className="flex flex-col">
                <SectionLabel count={list.length}>{active === "templates" ? "Pages" : CATEGORY_LABELS[category]}</SectionLabel>
                {list.map((m) => (
                  <SidebarLink key={m.slug} href={`/c/${m.slug}`} isNew={newest.has(m.slug)} locked={Boolean(m.original)}>
                    {m.name}
                  </SidebarLink>
                ))}
              </div>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

