import type { Metadata } from "next"
import Link from "next/link"
import { GuideShell } from "@/components/site/guides/article"
import { OnThisPage } from "@/components/site/guides/on-this-page"
import { getStudies } from "@/lib/guides"

export const metadata: Metadata = {
  title: "Case studies",
  description: "How each component in Copia works: where it comes from, the mechanism and what we changed.",
  alternates: { canonical: "/guides/case-studies" },
}

export default function CaseStudiesPage() {
  const letters = new Map<string, ReturnType<typeof getStudies>>()
  for (const study of getStudies()) {
    const letter = /[a-z]/i.test(study.title[0]) ? study.title[0].toUpperCase() : "0–9"
    letters.set(letter, [...(letters.get(letter) ?? []), study])
  }
  const id = (letter: string) => `letter-${letter[0].toLowerCase()}`
  return (
    <GuideShell
      kind="Learn"
      title="Case studies"
      description="One write-up per component: where it comes from, how it works and what we changed."
      aside={<OnThisPage items={[...letters.keys()].map((letter) => ({ id: id(letter), title: letter, depth: 2 }))} />}
    >
      {[...letters].map(([letter, studies]) => (
        <section key={letter} className="mb-10">
          <h2 id={id(letter)} className="scroll-mt-24 text-2xl font-medium tracking-[-0.02em]">{letter}</h2>
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {studies.map((s) => (
              <li key={s.slug}>
                <Link href={s.href} prefetch={false} className="block truncate py-1.5 text-[15px] text-muted-foreground transition-colors hover:text-foreground">{s.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </GuideShell>
  )
}
