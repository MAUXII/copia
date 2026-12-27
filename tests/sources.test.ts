import { describe, expect, it } from "vitest"
import type { Piece } from "@/lib/library"
import { fromSource, getSources, ORIGINAL, OTHERS, OURS } from "@/lib/sources"

const piece = (slug: string, handle?: string, url: string | null = "https://example.com") => ({ slug, inspiration: { author: slug, url, handle } }) as Piece
const items = [piece("a", "big"), piece("b", "big"), piece("c", "small"), piece("d"), piece("e", undefined, null)]
const sources = getSources(items, [{ handle: "big", name: "Big UI", logo: "https://example.com/big.png" }])

describe("sources", () => {
  it("lists families by size, with their name and logo, and the rest last", () => {
    expect(sources).toEqual([
      { id: "big", name: "Big UI", logo: "https://example.com/big.png", count: 2 },
      { id: OURS, name: "Made by Copia", logo: null, count: 1 },
      { id: OTHERS, name: "Other authors", logo: null, count: 2 },
    ])
  })

  it("gives back exactly as many pieces as it counted", () => {
    for (const s of sources) expect(fromSource(items, s.id, sources)).toHaveLength(s.count)
    expect(fromSource(items, "all", sources)).toHaveLength(items.length)
  })

  it("keeps the paid pieces in a family of their own, first in the list", () => {
    const all = [...items, { ...piece("f", undefined, null), original: "https://x.test" }]
    const families = getSources(all, [])
    expect(families[0]).toEqual({ id: ORIGINAL, name: "Copia Original", logo: null, count: 1 })
    expect(fromSource(all, ORIGINAL, families).map((m) => m.slug)).toEqual(["f"])
    expect(fromSource(all, OURS, families).map((m) => m.slug)).toEqual(["e"])
  })
})
