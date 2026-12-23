import type { Meta } from "./schema"

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

export function filterComponents(items: Meta[], category: string, query: string): Meta[] {
  const q = normalize(query.trim())
  return items.filter((meta) => {
    if (category !== "all" && meta.category !== category) return false
    if (!q) return true
    return [meta.name, meta.slug, ...meta.tags].some((field) => normalize(field).includes(q))
  })
}

export type SortOrder = "newest" | "name"

export function sortComponents(items: Meta[], order: SortOrder): Meta[] {
  return [...items].sort((a, b) => (order === "newest" ? b.createdAt.localeCompare(a.createdAt) : 0) || a.name.localeCompare(b.name))
}

/** The components that carry a "New" badge: the latest few, however close together they were added. */
export function newestSlugs(items: Meta[], count = 12): Set<string> {
  return new Set(sortComponents(items, "newest").slice(0, count).map((m) => m.slug))
}
