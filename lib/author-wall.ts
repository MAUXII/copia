import type { Person } from "./authors"

export type WallPerson = { handle: string; name: string; avatar: string | null; claimed: boolean; pieces: { slug: string; name: string }[] }

/** People with this many pieces get a row of their own, with pictures. */
export const BIG = 4

/** "Chánh Đại" and "chanh dai" are the same search. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase()

/** People whose name, handle or piece holds every word of the search. */
export function findPeople(people: WallPerson[], query: string): WallPerson[] {
  const words = plain(query).replace(/@/g, "").split(/\s+/).filter(Boolean)
  return people.filter((person) => {
    const text = plain([person.name, person.handle, ...person.pieces.map((piece) => piece.name)].join(" "))
    return words.every((word) => text.includes(word))
  })
}

/** The people the pieces come from, and the ones who rebuilt them here. */
export function splitPeople(people: Person[], avatar: (person: Person) => string | null) {
  const slim = (person: Person, pieces: Person["made"]): WallPerson => ({
    handle: person.handle,
    name: person.name,
    avatar: avatar(person),
    claimed: person.claimed,
    pieces: pieces.map(({ slug, name }) => ({ slug, name })),
  })
  return {
    sources: people.flatMap((person) => {
      const pieces = [...new Set([...person.inspired, ...person.requested])]
      return pieces.length ? [slim(person, pieces)] : []
    }),
    makers: people.filter((person) => person.made.length > 0).map((person) => slim(person, person.made)),
  }
}
