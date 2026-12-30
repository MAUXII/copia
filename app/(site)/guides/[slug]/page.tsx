import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { GuideArticle } from "@/components/site/guides/article"
import { around, getGuideGroups, getPages } from "@/lib/guides"

type Params = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => getPages().map((g) => ({ slug: g.href.split("/").pop()! }))

const find = async (params: Params["params"]) => {
  const href = `/guides/${(await params).slug}`
  return getPages().find((g) => g.href === href)
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const guide = await find(params)
  return guide ? { title: guide.title, description: guide.description, alternates: { canonical: guide.href } } : {}
}

export default async function GuidePage({ params }: Params) {
  const guide = await find(params)
  if (!guide) notFound()
  const groups = getGuideGroups()
  const kind = groups.find((g) => g.links.some((l) => l.href === guide.href))?.title ?? "Guides"
  return <GuideArticle kind={kind} guide={guide} {...around(groups.flatMap((g) => g.links), guide.href)} />
}
