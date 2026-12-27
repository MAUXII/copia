import type { Piece } from "./library"

/** One place or person that components come from, as the library's filter shows it. */
export type Source = { id: string; name: string; logo: string | null; count: number }

export const OURS = "copia"
/** The paid pieces: a family of their own, so they are easy to find. */
export const ORIGINAL = "original"
export const OTHERS = "others"

type Known = { handle: string; name: string; logo: string | null }

/** The family a component belongs to: Copia Original, who inspired it, "copia" for our own, null when the credit has no page. */
function origin(meta: Piece) {
  if (meta.original) return ORIGINAL
  if (meta.inspiration.handle) return meta.inspiration.handle
  return meta.inspiration.url ? null : OURS
}

/** Families of at least `min` pieces, biggest first; the rest share one entry at the end. */
export function getSources(items: Piece[], people: Known[], min = 2): Source[] {
  const counts = new Map<string, number>()
  let rest = 0
  for (const meta of items) {
    const id = origin(meta)
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
    else rest++
  }
  const known = new Map(people.map((p) => [p.handle, p]))
  const sources: Source[] = []
  for (const [id, count] of counts) {
    if (id === ORIGINAL) sources.push({ id, name: "Copia Original", logo: null, count })
    else if (id === OURS) sources.push({ id, name: "Made by Copia", logo: null, count })
    else if (count >= min) sources.push({ id, name: known.get(id)?.name ?? id, logo: known.get(id)?.logo ?? null, count })
    else rest += count
  }
  // The paid family comes first, then the biggest.
  sources.sort((a, b) => Number(b.id === ORIGINAL) - Number(a.id === ORIGINAL) || b.count - a.count || a.name.localeCompare(b.name))
  if (rest) sources.push({ id: OTHERS, name: "Other authors", logo: null, count: rest })
  return sources
}

export function fromSource(items: Piece[], source: string, sources: Source[]): Piece[] {
  if (source === "all") return items
  if (source !== OTHERS) return items.filter((m) => origin(m) === source)
  const listed = new Set(sources.map((s) => s.id))
  return items.filter((m) => {
    const id = origin(m)
    return !id || !listed.has(id)
  })
}
