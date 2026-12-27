import { describe, expect, it } from "vitest"
import type { Meta } from "@/lib/schema"
import { fromSource, getSources, OTHERS, OURS } from "@/lib/sources"

const piece = (slug: string, handle?: string, url: string | null = "https://example.com") => ({ slug, inspiration: { author: slug, url, handle } }) as Meta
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
})
