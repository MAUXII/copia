import Link from "next/link"
import { AppWindow, Bot, Copy, LayoutGrid, Sparkles } from "lucide-react"
import { ComponentGrid } from "@/components/site/component-grid"
import { avatarUrl, getPeople } from "@/lib/authors"
import { newestSlugs } from "@/lib/filter"
import { getLibrary } from "@/lib/library"
import { getSources } from "@/lib/sources"

export type Collection = "all" | "craft" | "copies" | "agents" | "templates"

export const COLLECTIONS: Record<Collection, { label: string; href: string; title: string; intro: string; icon: typeof LayoutGrid }> = {
  all: {
    label: "All",
    href: "/components",
    title: "Components",
    intro: "Everything in Copia: our own crafted pieces and credited copies of the best interfaces on the web. One file each. Every copy is free and open source.",
    icon: LayoutGrid,
  },
  craft: { label: "Craft", href: "/components/craft", title: "Craft", intro: "Copia's own pieces: small, clean interactions that morph and settle, made here from scratch.", icon: Sparkles },
  copies: {
    label: "Copies",
    href: "/components/copies",
    title: "Copies",
    intro: "The best interfaces on the web, recreated as one file each, often with a feature more, and always credited to whoever made them first.",
    icon: Copy,
  },
  agents: {
    label: "Agents",
    href: "/components/agents",
    title: "Agents",
    intro: "Interfaces for AI agents: prompts, streaming answers, thinking and tool states, approvals. Calm, clear motion for software that talks back.",
    icon: Bot,
  },
  templates: {
    label: "Templates",
    href: "/components/templates",
    title: "Templates",
    intro: "Whole pages, designed at Copia and put together from the pieces in the library. Open one and use it like a real page.",
    icon: AppWindow,
  },
}

/** The main column of /components, /components/craft and /components/copies; the sidebar lives in their layout. */
export function Library({ collection }: { collection: Collection }) {
  const all = getLibrary()
  const items = collection === "all" ? all : all.filter((m) => m.collection === collection)
  const meta = COLLECTIONS[collection]
  const sources = getSources(items, getPeople().map((p) => ({ handle: p.handle, name: p.name, logo: avatarUrl(p) })))
  return (
    <div className="min-w-0 pt-10 pb-24">
        <p className="text-sm font-medium">{collection === "all" ? "Library" : "Components"}</p>
        <h1 className="mt-2 text-4xl font-medium tracking-tight">{meta.title}</h1>
        <p className="mt-3 mb-8 max-w-2xl text-muted-foreground">{meta.intro}</p>
        {/* Collections as tabs on small screens, where the sidebar is hidden. */}
        <div className="mb-8 flex gap-5 text-sm md:hidden">
          {(Object.keys(COLLECTIONS) as Collection[]).filter((c) => c !== "templates" || all.some((m) => m.collection === c)).map((c) => (
            <Link key={c} href={COLLECTIONS[c].href} className={c === collection ? "font-medium text-foreground" : "text-muted-foreground"}>
              {COLLECTIONS[c].label}
            </Link>
          ))}
        </div>
        {items.length ? <ComponentGrid items={items} fresh={newestSlugs(all.filter((m) => !m.original))} sources={sources} /> : <p className="border-t border-border pt-10 text-sm text-muted-foreground">Nothing here yet.</p>}
    </div>
  )
}
