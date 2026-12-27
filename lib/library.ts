import { generateJsx, componentName, defaultValues } from "./jsx"
import { ORIGINAL_URL, originals } from "./originals"
import { getComponents } from "./registry"
import type { Meta } from "./schema"

/** A piece in the library. `original` is set on Copia Original pieces: the address where their demo and previews run. */
export type Piece = Meta & { original?: string }

export function getOriginals(): Piece[] {
  return originals.map((meta) => ({ ...meta, original: ORIGINAL_URL }))
}

/** Free pieces and Copia Original together, newest first. */
export function getLibrary(): Piece[] {
  return [...getComponents(), ...getOriginals()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))
}

export function getPiece(slug: string): Piece | null {
  return getLibrary().find((piece) => piece.slug === slug) ?? null
}

/** How a piece is used, written from its props alone, for pieces whose demo code is not public. */
export function usageFromProps(meta: Meta): string {
  const name = componentName(meta.slug)
  const required = meta.props.filter((prop) => prop.default === "required")
  const controls = meta.controls ?? []
  const jsx = generateJsx(name, controls, defaultValues(controls)).split("\n")
  const data = required.filter((prop) => prop.name !== "children").map((prop) => `  ${prop.name}={${prop.name}}`)
  const end = required.some((prop) => prop.name === "children") ? [">", "  {/* your content */}", `</${name}>`] : ["/>"]
  return [`import { ${name} } from "@/components/${meta.slug}"`, "", jsx[0], ...data, ...jsx.slice(1, -1), ...end].join("\n")
}
