import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import { spreadOriginals } from "@/lib/filter"
import { usageFromProps, type Piece } from "@/lib/library"
import { MetaSchema } from "@/lib/schema"
import { buildOriginalsModule, fetchOriginals, parseCatalog } from "@/lib/tooling/originals"

const base = MetaSchema.parse(JSON.parse(readFileSync("tests/fixtures/registry/ok-button/meta.json", "utf8")))
const meta = { ...base, slug: "paper-sheet", name: "Paper Sheet" }

afterEach(() => vi.unstubAllGlobals())

describe("catalog", () => {
  it("keeps valid pieces and drops anything that is not meta", () => {
    const [piece] = parseCatalog({ pieces: [{ ...meta, source: "secret" }] }, [])
    expect(piece.slug).toBe("paper-sheet")
    expect(buildOriginalsModule([piece], "https://x.test")).not.toContain("secret")
  })
  it("lets a free piece keep its slug", () => {
    expect(parseCatalog({ pieces: [meta] }, ["paper-sheet"])).toEqual([])
  })
  it("rejects a broken catalog and a failed answer", async () => {
    expect(() => parseCatalog({ pieces: [{ slug: "x" }] }, [])).toThrow()
    vi.stubGlobal("fetch", async () => new Response("no", { status: 503 }))
    await expect(fetchOriginals("https://x.test", [])).rejects.toThrow("503")
  })
})

describe("usageFromProps", () => {
  it("writes the import, the required data and the children", () => {
    const usage = usageFromProps({
      ...meta,
      controls: [{ prop: "curl", type: "number", min: 0, max: 9, step: 1, default: 4 }],
      props: [
        { name: "photos", type: "Photo[]", default: "required", description: "" },
        { name: "children", type: "ReactNode", default: "required", description: "" },
      ],
    })
    expect(usage).toBe(
      ['import { PaperSheet } from "@/components/paper-sheet"', "", "<PaperSheet", "  photos={photos}", "  curl={4}", ">", "  {/* your content */}", "</PaperSheet>"].join("\n"),
    )
  })
})

describe("spreadOriginals", () => {
  it("puts two free pieces before each original and loses none", () => {
    const make = (slug: string, original?: string): Piece => ({ ...meta, slug, original })
    const items = [make("o1", "x"), make("o2", "x"), make("o3", "x"), make("f1"), make("f2"), make("f3")]
    expect(spreadOriginals(items).map((p) => p.slug)).toEqual(["f1", "f2", "o1", "f3", "o2", "o3"])
  })
})
