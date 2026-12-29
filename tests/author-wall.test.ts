import { describe, expect, it } from "vitest"
import { findPeople, splitPeople } from "@/lib/author-wall"
import { getPeople } from "@/lib/authors"

const { sources, makers } = splitPeople(getPeople(), () => null)
const names = (query: string) => findPeople(sources, query).map((person) => person.handle)

describe("author wall", () => {
  it("keeps the people who made the originals apart from the ones who rebuilt them", () => {
    expect(makers.map((person) => person.handle)).toContain("mauxii")
    expect(sources.map((person) => person.handle)).not.toContain("mauxii")
    expect(sources.every((person) => person.pieces.length > 0)).toBe(true)
  })
  it("finds a person by name, handle or piece, with or without accents", () => {
    expect(names("chanh dai")).toEqual(["iamncdai"])
    expect(names("@rauno")).toContain("raunofreiberg")
    expect(names("unfold cards")).toContain("madewithgsap")
    expect(names("nobody at all")).toEqual([])
  })
  it("lists each name once", () => {
    expect(new Set(sources.map((person) => person.name)).size).toBe(sources.length)
  })
})
