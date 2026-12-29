import { describe, expect, it } from "vitest"
import { getComponents } from "@/lib/registry"
import { guessName, linkKey, parseLink, shortSource } from "@/lib/source-link"

const key = (link: string) => linkKey(parseLink(link)!)

describe("parseLink", () => {
  it("reads a link with or without https", () => {
    expect(parseLink(" family.co/wallet ")?.href).toBe("https://family.co/wallet")
    expect(parseLink("http://a.dev/x")?.href).toBe("http://a.dev/x")
  })
  it.each(["", "hello", "two words.com", "javascript:alert(1)//a.com", "ftp://a.com/x"])("refuses %j", (text) => {
    expect(parseLink(text)).toBeNull()
  })
})

describe("linkKey", () => {
  it("is the same for every way to write one link", () => {
    expect(key("https://www.Family.co/Wallet/?utm_source=x")).toBe(key("family.co/wallet"))
    expect(key("https://twitter.com/jane/status/12/photo/1?s=20")).toBe(key("x.com/i/status/12"))
  })
  it("keeps what changes the page", () => {
    expect(key("youtube.com/watch?v=a")).not.toBe(key("youtube.com/watch?v=b"))
    expect(key("swiperjs.com/demos#coverflow")).not.toBe(key("swiperjs.com/demos#cards"))
  })
  it("does not take a home page for one piece", () => {
    expect(key("https://vercel.com/")).toBeNull()
  })
  it("gives each copied piece a key of its own", () => {
    const keys = getComponents().flatMap((meta) => (meta.inspiration.url ? (linkKey(new URL(meta.inspiration.url)) ?? []) : []))
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe("names", () => {
  it("reads a name from the link", () => {
    expect(guessName(parseLink("kokonutui.com/docs/cards/activity-terrain")!)).toBe("Activity terrain")
    expect(guessName(parseLink("a.dev/%E0%A4%A")!)).toBe("")
    expect(guessName(parseLink("x.com/jane/status/12")!)).toBe("")
  })
  it("shortens the source", () => {
    expect(shortSource("https://x.com/jane/status/12")).toBe("x.com/jane")
    expect(shortSource("https://www.family.co/wallet")).toBe("family.co")
  })
})
