import type { Piece } from "./library"
import type { Meta } from "./schema"

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

export function filterComponents<T extends Meta>(items: T[], category: string, query: string): T[] {
  const q = normalize(query.trim())
  return items.filter((meta) => {
    if (category !== "all" && meta.category !== category) return false
    if (!q) return true
    return [meta.name, meta.slug, ...meta.tags].some((field) => normalize(field).includes(q))
  })
}

export type SortOrder = "newest" | "name"

export function sortComponents<T extends Meta>(items: T[], order: SortOrder): T[] {
  return [...items].sort((a, b) => (order === "newest" ? b.createdAt.localeCompare(a.createdAt) : 0) || a.name.localeCompare(b.name))
}

/** The components that carry a "New" badge: the latest few, however close together they were added. */
export function newestSlugs(items: Meta[], count = 12): Set<string> {
  return new Set(sortComponents(items, "newest").slice(0, count).map((m) => m.slug))
}

/** Keeps both orders but shows two free pieces before each Copia Original one, so a batch of them never fills the first screen. */
export function spreadOriginals(items: Piece[]): Piece[] {
  const free = items.filter((m) => !m.original)
  const originals = items.filter((m) => m.original)
  const out: Piece[] = []
  while (free.length && originals.length) out.push(...free.splice(0, 2), originals.shift()!)
  return [...out, ...free, ...originals]
}
