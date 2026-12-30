import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { getGuideGroups, getPages, getStudies, getTechniques, piecesIn, resolveLink } from "@/lib/guides"
import { REPO_URL } from "@/lib/site"

const all = [...getPages(), ...getTechniques(), ...getStudies()]
const known = new Set(["/guides", "/guides/case-studies", ...all.map((g) => g.href)])

describe("guides", () => {
  it("gives every guide its own address and some text", () => {
    expect(new Set(all.map((g) => g.href)).size).toBe(all.length)
    expect(all.filter((g) => !g.body || g.body.startsWith("---")).map((g) => g.href)).toEqual([])
  })

  it("lists only pages that exist", () => {
    expect(getGuideGroups().flatMap((g) => g.links).filter((l) => !known.has(l.href))).toEqual([])
  })

  it("leaves the template for new techniques out", () => {
    expect(getTechniques().some((t) => /template|technique name/i.test(t.title))).toBe(false)
  })

  it("leads every relative link to a page or to a file in the repository", () => {
    const broken = all.flatMap(({ body, file }) =>
      [...body.matchAll(/\]\(([^)\s]+)\)/g)]
        .map(([, href]) => ({ file, href, to: resolveLink(href, file) }))
        .filter(({ href, to }) => {
          if (/^([a-z]+:|#)/i.test(href)) return false
          return to.startsWith("/") ? !known.has(to.split("#")[0]) : !existsSync(to.replace(new RegExp(`^${REPO_URL}/(blob|tree)/main/`), "").split("#")[0])
        }),
    )
    expect(broken).toEqual([])
  })

  it("finds the components a text names", () => {
    expect(piecesIn("See `film-button`, then `wave-slider`.").map((m) => m.slug)).toEqual(["film-button", "wave-slider"])
  })
})
