import type { Metadata } from "next"
import Link from "next/link"
import { Avatar } from "@/components/site/avatar"
import { FindPerson } from "@/components/site/find-person"
import { avatarUrl, getPeople, type Person } from "@/lib/authors"
import { PREVIEW_THEMES } from "@/lib/previews"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Authors",
  description: "Everyone Copia credits or who recreated a component, each with their own page.",
}

/** Shown large, with their pieces: people with at least three here whose pictures read well small. */
const FEATURED = ["designbookmark", "kokonutui", "osmo", "jakubantalik", "codrops", "suriadesign"]

const count = (person: Person) => new Set([...person.made, ...person.inspired, ...person.requested]).size
const pieces = (person: Person) => `${count(person)} ${count(person) === 1 ? "component" : "components"}`

const card = "relative isolate flex flex-col overflow-hidden rounded-[28px]"

/** Where each picture lies in the pile, and where it goes when the card is pointed at. */
const PILE = [
  "left-[7%] top-[22%] -rotate-[9deg] group-hover:-translate-x-[4%] group-hover:-rotate-[13deg]",
  "right-[7%] top-[18%] rotate-[8deg] group-hover:translate-x-[4%] group-hover:rotate-[12deg]",
  "left-[20%] top-[4%] -rotate-[1.5deg] group-hover:-translate-y-[9%] group-hover:rotate-0",
]

function PersonCard({ person, shown }: { person: Person; shown: string[] }) {
  return (
    <Link href={`/@${person.handle}`} className={cn(card, "group h-[360px] bg-muted/70 outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      <span className="flex items-center gap-4 p-7">
        <Avatar src={avatarUrl(person)} name={person.name} seed={person.handle} verified={person.claimed} className="size-14" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-xl font-semibold tracking-[-0.03em]">{person.name}</span>
          <span className="truncate text-sm text-muted-foreground">{pieces(person)}</span>
        </span>
      </span>
      <span aria-hidden className="relative flex-1">
        {shown.map((slug, i) => (
          <span
            key={slug}
            className={cn(
              "absolute block aspect-[16/10] w-[60%] overflow-hidden rounded-2xl bg-background shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45)] ring-1 ring-foreground/10 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              PILE[i + 3 - shown.length],
            )}
          >
            {PREVIEW_THEMES.map(({ suffix }) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={suffix} src={`/previews/${slug}${suffix}.webp`} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", suffix ? "dark:hidden" : "hidden dark:block")} />
            ))}
          </span>
        ))}
      </span>
    </Link>
  )
}

export default function AuthorsPage() {
  const people = getPeople()
  // Each with three pieces nobody else shows; the ones with fewest choose first.
  const top = FEATURED.flatMap((handle) => people.find((p) => p.handle === handle) ?? [])
  const used = new Set<string>()
  const shown = new Map(
    [...top].reverse().map((person) => {
      const slugs = person.inspired.map((m) => m.slug).filter((slug) => !used.has(slug)).slice(0, 3)
      slugs.forEach((slug) => used.add(slug))
      return [person.handle, slugs] as const
    }),
  )
  const others = people.filter((p) => !top.includes(p))

  return (
    <div className="px-4 pt-32 md:px-8 md:pt-40">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h1 className="text-[clamp(3rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em] text-balance">The people behind it.</h1>
        <p className="mt-7 max-w-md text-lg leading-relaxed text-pretty text-muted-foreground">Who made the originals, and who recreated them. Every credit gets a page.</p>
        <FindPerson people={people.map((p) => ({ handle: p.handle, name: p.name, src: avatarUrl(p) }))} />
      </header>

      <div className="mx-auto mt-14 grid max-w-[1080px] gap-3 sm:grid-cols-2 md:mt-20 lg:grid-cols-3">
        {top.map((person) => (
          <PersonCard key={person.handle} person={person} shown={shown.get(person.handle) ?? []} />
        ))}
      </div>

      <section className="pt-28">
        <h2 className="mb-7 text-4xl font-medium tracking-[-0.04em] md:text-5xl">And everyone else</h2>
        <ul className="-mx-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {others.map((person) => (
            <li key={person.handle}>
              <Link href={`/@${person.handle}`} className="flex items-center gap-4 rounded-3xl p-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar src={avatarUrl(person)} name={person.name} seed={person.handle} verified={person.claimed} className="size-16" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[17px] font-medium tracking-tight">{person.name}</span>
                  <span className="truncate text-sm text-muted-foreground">{pieces(person)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
