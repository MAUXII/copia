// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { DemoBoundary, isChunkError } from "@/components/site/demo-boundary"

describe("isChunkError", () => {
  it("recognises chunk failures from webpack, Turbopack and browsers", () => {
    expect(isChunkError(new Error("Failed to load chunk /_next/static/chunks/4d225bb8962d5e0f.js from module 64893"))).toBe(true)
    expect(isChunkError(Object.assign(new Error("Loading chunk 12 failed."), { name: "ChunkLoadError" }))).toBe(true)
    expect(isChunkError(new TypeError("Failed to fetch dynamically imported module: https://x/a.js"))).toBe(true)
    expect(isChunkError(new Error("Cannot read properties of undefined"))).toBe(false)
  })
})

function Broken(): never {
  throw new Error("boom")
}

describe("DemoBoundary", () => {
  it("shows a fallback instead of taking the page down", () => {
    const error = console.error
    console.error = () => {}
    render(
      <DemoBoundary>
        <Broken />
      </DemoBoundary>,
    )
    console.error = error
    expect(screen.getByText("This preview could not load.")).toBeTruthy()
  })
})
