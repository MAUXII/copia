import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { GuideArticle } from "@/components/site/guides/article"
import { around, getGuideGroups, getTechniques, piecesIn } from "@/lib/guides"

type Params = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => getTechniques().map((g) => ({ slug: g.href.split("/").pop()! }))

const find = async (params: Params["params"]) => {
  const href = `/guides/techniques/${(await params).slug}`
  return getTechniques().find((g) => g.href === href)
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const guide = await find(params)
  return guide ? { title: guide.title, description: `How the effect is made, with the numbers that matter: ${guide.title}.`, alternates: { canonical: guide.href } } : {}
}

export default async function TechniquePage({ params }: Params) {
  const guide = await find(params)
  if (!guide) notFound()
  return <GuideArticle kind="Techniques" guide={guide} pieces={piecesIn(`${guide.title}\n${guide.body}`).slice(0, 2)} {...around(getGuideGroups().flatMap((g) => g.links), guide.href)} />
}
