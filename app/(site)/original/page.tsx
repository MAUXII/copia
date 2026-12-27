import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowUpRight, Check } from "lucide-react"
import { ComponentCard } from "@/components/site/component-card"
import { OFFER } from "@/components/site/original/offer"
import { OriginalHero } from "@/components/site/original/original-hero"
import { getOriginals } from "@/lib/library"
import { getComponents } from "@/lib/registry"

export const metadata: Metadata = {
  title: "Copia Original",
  description: "Pieces designed at Copia that change how a whole site feels. Play with every one for free; one payment opens the code.",
}

/** Shown running at the top: it needs no scroll, so it never catches the page's own. */
const HERO = "theme-peel"

export default function OriginalPage() {
  const pieces = getOriginals()
  const groups = [
    { title: "Templates", pieces: pieces.filter((p) => p.collection === "templates") },
    { title: "The pieces", pieces: pieces.filter((p) => p.collection !== "templates") },
  ].filter((group) => group.pieces.length)
  const hero = pieces.find((p) => p.slug === HERO) ?? pieces[0]
  if (!hero?.original) notFound()

  return (
    <div className="pt-32">
      <header className="px-4 md:px-8">
        <h1 className="text-[clamp(3rem,9vw,8rem)] leading-[0.9] font-medium tracking-[-0.055em]">
          Copia Original
        </h1>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
            Pieces designed at Copia that change how a whole site feels. Play with every one for free. One payment opens the code of all of them.
          </p>
          <p className="flex items-baseline gap-3">
            <span className="text-4xl font-medium tracking-tight">{OFFER.price}</span>
            <span className="text-sm text-muted-foreground">Opens soon</span>
          </p>
        </div>
      </header>

      <div className="mt-12 border-y">
        <OriginalHero origin={hero.original} slug={hero.slug} name={hero.name} />
      </div>
      <p className="flex justify-between gap-4 px-4 pt-3 text-sm md:px-8">
        <span className="text-muted-foreground">Running here: {hero.name}</span>
        <Link href={`/c/${hero.slug}`} className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
          Open it <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </p>

      {groups.map((group) => <section key={group.title} className="px-4 pt-20 md:px-8">
        <h2 className="mb-6 text-2xl font-medium tracking-tight">{group.title}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {group.pieces.map((piece) => (
            <ComponentCard key={piece.slug} meta={piece} />
          ))}
        </div>
      </section>)}

      <section className="grid gap-12 px-4 pt-24 md:grid-cols-2 md:px-8">
        <div>
          <h2 className="text-2xl font-medium tracking-tight">What you get</h2>
          <p className="mt-2 text-muted-foreground">
            {OFFER.price}. {OFFER.terms}
          </p>
          <ul className="mt-6 flex flex-col gap-3">
            {OFFER.includes.map((line) => (
              <li key={line} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-highlight" strokeWidth={2.5} aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-medium tracking-tight">What stays free</h2>
          <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">
            Every copy of someone else&apos;s work, always, with its credit. Some of our own pieces too. That is {getComponents().length} components today: open source, no account.
          </p>
          <Link href="/components" className="mt-6 inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
            Browse the library <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  )
}
