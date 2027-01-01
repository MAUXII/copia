// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { render } from "@testing-library/react"
import { filterComponents, newestSlugs, sortComponents } from "@/lib/filter"
import { ComponentCard } from "@/components/site/component-card"
import type { Meta } from "@/lib/schema"

const base: Meta = {
  slug: "magnetic-button",
  name: "Magnetic Button",
  description: "Pulled toward the cursor.",
  category: "buttons",
  collection: "copies",
  tags: ["hover", "cursor"],
  author: { name: "Copia", github: "MAUXII" },
  inspiration: { author: "Olivier Larose", url: "https://blog.olivierlarose.com/tutorials/magnetic-button" },
  dependencies: ["motion"],
  props: [],
  createdAt: "2026-10-13",
}
const items: Meta[] = [
  base,
  { ...base, slug: "scramble-text", name: "Scramble Text", category: "text", tags: ["typing", "efeito"] },
  { ...base, slug: "dock", name: "Dock", category: "navigation", tags: ["macOS"] },
]

describe("filterComponents", () => {
  it("returns everything for all + empty query", () => {
    expect(filterComponents(items, "all", "")).toHaveLength(3)
  })
  it("filters by category", () => {
    expect(filterComponents(items, "text", "").map((m) => m.slug)).toEqual(["scramble-text"])
  })
  it("matches name case-insensitively", () => {
    expect(filterComponents(items, "all", "MAGNETIC").map((m) => m.slug)).toEqual(["magnetic-button"])
  })
  it("matches tags", () => {
    expect(filterComponents(items, "all", "macos").map((m) => m.slug)).toEqual(["dock"])
  })
  it("ignores accents", () => {
    expect(filterComponents(items, "all", "éfeito").map((m) => m.slug)).toEqual(["scramble-text"])
  })
})

describe("sortComponents", () => {
  const dated: Meta[] = [
    { ...base, slug: "old", name: "B", createdAt: "2026-10-13" },
    { ...base, slug: "morning", name: "C", createdAt: "2026-12-22T09:00:00Z" },
    { ...base, slug: "evening", name: "D", createdAt: "2026-12-22T18:00:00Z" },
    { ...base, slug: "same-day", name: "A", createdAt: "2026-10-13" },
  ]
  it("puts the latest first, also within a day, and ties by name", () => {
    expect(sortComponents(dated, "newest").map((m) => m.slug)).toEqual(["evening", "morning", "same-day", "old"])
  })
  it("sorts by name", () => {
    expect(sortComponents(dated, "name").map((m) => m.name)).toEqual(["A", "B", "C", "D"])
  })
  it("marks only the latest few as new", () => {
    expect([...newestSlugs(dated, 2)]).toEqual(["evening", "morning"])
  })
})

describe("ComponentCard", () => {
  it("shows the name over the preview, and lets only the link say it", () => {
    const { container } = render(<ComponentCard meta={base} />)
    const name = [...container.querySelectorAll("span")].find((el) => el.children.length === 0 && el.textContent === "Magnetic Button")!
    expect(name.closest("[aria-hidden]")).not.toBeNull()
    expect(container.querySelector("a")!.getAttribute("aria-label")).toBe("Magnetic Button")
  })

  it("renders a muted inline looping video over its lazy webp picture", () => {
    const { container } = render(<ComponentCard meta={base} />)
    const video = container.querySelector("video")!
    expect(video).not.toBeNull()
    expect(video.muted).toBe(true)
    expect(video.hasAttribute("playsinline")).toBe(true)
    expect(video.loop).toBe(true)
    expect(video.getAttribute("preload")).toBe("none")
    // A lazy image, so a page with hundreds of cards loads only the pictures near the screen.
    const image = container.querySelector("img")!
    expect(video.hasAttribute("poster")).toBe(false)
    expect(image.getAttribute("src")).toBe("/previews/magnetic-button.webp")
    expect(image.getAttribute("loading")).toBe("lazy")
    expect(container.querySelector("a")!.getAttribute("href")).toBe("/c/magnetic-button")
  })
})
