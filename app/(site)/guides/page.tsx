import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ComponentCard } from "@/components/site/component-card"
import { GuideShell } from "@/components/site/guides/article"
import { CodeBox, TextLink } from "@/components/site/guides/markdown"
import { OnThisPage } from "@/components/site/guides/on-this-page"
import { getComponents } from "@/lib/registry"

export const metadata: Metadata = {
  title: "Guides",
  description: "Install a component, have your agent copy a new one, and learn how the effects are made.",
  alternates: { canonical: "/guides" },
}

const EXAMPLE = "globe-gallery"

const HEADINGS = [
  { id: "use-one", title: "Use a component", depth: 2 },
  { id: "make-one", title: "Make a component", depth: 2 },
  { id: "learn-how", title: "Learn how it works", depth: 2 },
]

const MAKE = [
  { href: "/guides/copy-a-component", title: "Copy a component", text: "Your agent finds the original, studies how it moves and rebuilds it as one file." },
  { href: "/guides/craft-a-component", title: "Craft a component", text: "Start from an idea of your own and follow the style Copia uses." },
  { href: "/guides/contributing", title: "Send a component", text: "Open a pull request and get credited on a page with your name." },
]

function Heading({ at, children }: { at: number; children: React.ReactNode }) {
  return <h2 id={HEADINGS[at].id} className="mt-14 mb-3 scroll-mt-24 text-2xl font-medium tracking-[-0.02em] first:mt-0">{children}</h2>
}

export default function GuidesPage() {
  const example = getComponents().find((m) => m.slug === EXAMPLE)
  const text = "text-[15px] leading-7 text-pretty text-foreground/75"
  return (
    <GuideShell kind="Get started" title="Introduction" description="Copia is a copying machine for interfaces. Take a component from the library, or point your agent at one you saw and let it make the copy." aside={<OnThisPage items={HEADINGS} />}>
      <Heading at={0}>{HEADINGS[0].title}</Heading>
      <p className={text}>Every component is one file. Add it with the shadcn CLI and it becomes your code.</p>
      <CodeBox lang="bash" code={`npx shadcn@latest add @copia/${EXAMPLE}`} />
      {example && <ComponentCard meta={example} />}
      <p className={`mt-6 ${text}`}>
        First time? <TextLink href="/guides/installation">Installation</TextLink> covers the setup, and how to install by hand or from your AI editor.
      </p>

      <Heading at={1}>{HEADINGS[1].title}</Heading>
      <p className={text}>The repository has the skills that teach an agent to do it from start to finish.</p>
      <div className="mt-6 flex flex-col gap-3">
        {MAKE.map((g) => (
          <Link key={g.href} href={g.href} className="group flex items-center gap-6 rounded-2xl bg-muted/70 p-5 transition-colors hover:bg-muted">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{g.title}</span>
              <span className="mt-1 block text-[15px] text-pretty text-muted-foreground">{g.text}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        ))}
      </div>

      <Heading at={2}>{HEADINGS[2].title}</Heading>
      <p className={text}>
        Techniques explain one effect at a time, with the numbers that make it feel right. <TextLink href="/guides/techniques/progressive-blur">Progressive blur</TextLink> is a good first one.{" "}
        <TextLink href="/guides/case-studies">Case studies</TextLink> take one component apart: where it comes from, how it works and what we changed.
      </p>
    </GuideShell>
  )
}
