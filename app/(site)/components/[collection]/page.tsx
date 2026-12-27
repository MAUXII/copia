import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { COLLECTIONS, Library, type Collection } from "@/components/site/library"
import { getLibrary } from "@/lib/library"

type Params = { params: Promise<{ collection: string }> }

export const dynamicParams = false

/** Templates only have a page while there are some. */
const pages = () => (["craft", "copies", "agents", "templates"] as const).filter((c) => c !== "templates" || getLibrary().some((m) => m.collection === c))
const find = (name: string): Exclude<Collection, "all"> | undefined => pages().find((c) => c === name)

export function generateStaticParams() {
  return pages().map((collection) => ({ collection }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const c = find((await params).collection)
  return c ? { title: COLLECTIONS[c].title, description: COLLECTIONS[c].intro } : {}
}

export default async function CollectionPage({ params }: Params) {
  const c = find((await params).collection)
  if (!c) notFound()
  return <Library collection={c} />
}
