import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { GuideArticle } from "@/components/site/guides/article"
import { around, getStudies } from "@/lib/guides"
import { getComponents } from "@/lib/registry"

type Params = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => getStudies().map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const study = getStudies().find((s) => s.slug === slug)
  return study ? { title: `How ${study.title} works`, description: `The sources, the mechanism and the decisions behind ${study.title}.`, alternates: { canonical: study.href } } : {}
}

export default async function StudyPage({ params }: Params) {
  const { slug } = await params
  const studies = getStudies()
  const study = studies.find((s) => s.slug === slug)
  if (!study) notFound()
  const piece = getComponents().find((m) => m.slug === slug)
  return <GuideArticle kind="Case studies" guide={{ ...study, description: piece?.description }} pieces={piece ? [piece] : []} {...around(studies, study.href)} />
}
