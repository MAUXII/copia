import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowUpRight } from "lucide-react"
import { Avatar, hue } from "@/components/site/avatar"
import { ComponentCard } from "@/components/site/component-card"
import { PreviewName } from "@/components/site/preview-name"
import { Signature } from "@/components/site/signature"
import { avatarUrl, claimUrl, getPeople, getPerson, hasAuthorFile } from "@/lib/authors"
import { PREVIEW_THEMES } from "@/lib/previews"
import type { Meta } from "@/lib/schema"
import { cn } from "@/lib/utils"

type Params = { params: Promise<{ handle: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return getPeople().map((person) => ({ handle: person.handle }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const person = getPerson((await params).handle)
  if (!person) return {}
  return { title: `${person.name} (@${person.handle})`, description: person.bio ?? `Components by and inspired by ${person.name} on Copia.` }
}

/** A page this long is the library itself, so it links there. */
const MOST = 60

/** "See the post" for a link to one post, otherwise the name of the site. */
function siteLabel(site: string) {
  const url = new URL(site)
  if (/\/status\//.test(url.pathname)) return "See the post"
  return url.hostname.replace(/^www\./, "")
}

const pill = "inline-flex h-10 items-center gap-1 rounded-full px-4 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(pill, "bg-foreground/[0.07] hover:bg-foreground/[0.12]")}>
      {children}
      <ArrowUpRight className="size-3.5" aria-hidden />
    </a>
  )
}

/** One piece, playing, with nothing around it. Its name shows on hover. */
function PlayingPiece({ meta, className }: { meta: Meta; className?: string }) {
  return (
    <Link href={`/c/${meta.slug}`} aria-label={meta.name} className={cn("group flex flex-col rounded-[24px] outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <span className="relative block aspect-[16/10] flex-1 overflow-hidden rounded-[24px] bg-card ring-1 ring-foreground/10 transition-shadow group-hover:ring-foreground/25">
        {PREVIEW_THEMES.map(({ suffix }) => (
          <span key={suffix} className={cn("absolute inset-0", suffix ? "dark:hidden" : "hidden dark:block")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/previews/${meta.slug}${suffix}.webp`} alt="" className="absolute inset-0 size-full object-cover" />
            <video src={`/previews/${meta.slug}${suffix}.mp4`} autoPlay muted loop playsInline preload="none" aria-hidden className="absolute inset-0 size-full object-cover motion-reduce:hidden" />
          </span>
        ))}
        <PreviewName name={meta.name} />
      </span>
    </Link>
  )
}

/** The first pieces, large: one alone, two or four as equals, otherwise one big next to two. */
function Showcase({ items }: { items: Meta[] }) {
  const even = items.length === 2 || items.length === 4
  return (
    <div className={cn("mx-auto mt-16 grid gap-4 md:mt-20", items.length === 1 ? "max-w-[960px]" : even ? "max-w-[1280px] sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3")}>
      {items.map((meta, i) => (
        <PlayingPiece key={meta.slug} meta={meta} className={items.length > 2 && !even && i === 0 ? "sm:col-span-2 lg:row-span-2" : undefined} />
      ))}
    </div>
  )
}

function Grid({ title, items }: { title: string; items: Meta[] }) {
  if (items.length === 0) return null
  return (
    <section className="pt-28">
      <h2 className="mb-7 text-4xl font-medium tracking-[-0.04em] text-balance md:text-5xl">{title}</h2>
      <div className={cn("grid gap-4 sm:grid-cols-2", items.length !== 2 && items.length !== 4 && "xl:grid-cols-3")}>
        {items.slice(0, MOST).map((meta) => (
          <ComponentCard key={meta.slug} meta={meta} />
        ))}
      </div>
      {items.length > MOST && (
        <Link href="/components" className="mx-auto mt-8 flex h-12 w-fit items-center rounded-2xl bg-foreground/10 px-6 text-[15px] font-semibold outline-none hover:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring">
          See all {items.length} in the library
        </Link>
      )}
    </section>
  )
}

/** Author page: credited people get a page before they ever sign up, and can claim it. */
export default async function AuthorPage({ params }: Params) {
  const person = getPerson((await params).handle)
  if (!person) notFound()

  // Whose idea it was comes first; who only recreates shows what they recreated.
  const credited = person.inspired.length > 0
  const main = credited ? person.inspired : person.made.length > 0 ? person.made : person.requested
  const first = main.slice(0, main.length === 4 ? 4 : 3)
  const rest = main.slice(first.length)
  const pieces = `${main.length} ${main.length === 1 ? "component" : "components"}`
  const line = credited ? `${pieces} on Copia started with their work.` : person.made.length > 0 ? `Recreated ${pieces} for Copia.` : main.length > 0 ? `Asked for ${pieces} on Copia.` : null

  return (
    <div className="px-4 pt-28 md:px-8 md:pt-32">
      <header className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <Avatar src={avatarUrl(person)} name={person.name} seed={person.handle} verified={person.claimed} className="size-28 md:size-36" />
        <Signature name={person.name} hue={person.claimed ? 14 : hue(person.handle)} />
        <p className="mt-6 text-lg text-muted-foreground">@{person.handle}</p>
        <p className="mt-4 max-w-lg text-lg leading-relaxed text-pretty">
          {person.bio} {line}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {!person.claimed && (
            <a href={claimUrl(person, hasAuthorFile(person.handle))} target="_blank" rel="noreferrer" className={cn(pill, "bg-foreground text-background hover:bg-foreground/90")}>
              Is this you? Claim it
            </a>
          )}
          {person.github && <OutLink href={`https://github.com/${person.github}`}>GitHub</OutLink>}
          {person.x && <OutLink href={`https://x.com/${person.x}`}>X</OutLink>}
          {person.site && <OutLink href={person.site}>{siteLabel(person.site)}</OutLink>}
        </div>
      </header>

      {first.length > 0 && <Showcase items={first} />}

      <Grid title={credited ? `More after ${person.name}` : person.made.length > 0 ? `Recreated by ${person.name}` : `Requested by ${person.name}`} items={rest} />
      {credited && <Grid title={`Recreated by ${person.name}`} items={person.made} />}
      {main !== person.requested && <Grid title={`Requested by ${person.name}`} items={person.requested} />}

      <p className="mx-auto max-w-lg pt-24 text-center text-sm leading-relaxed text-pretty text-muted-foreground">
        {!person.claimed && "Copia made this page so the work it credits points back to its author. Claiming opens a pull request from your own GitHub account: that is the proof, and there is no form. "}
        <Link href="/authors" className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
          All authors
        </Link>
      </p>
    </div>
  )
}
