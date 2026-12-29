"use client"

import { Search, X } from "lucide-react"
import Link from "next/link"
import { useRef, useState } from "react"
import { BIG, findPeople, type WallPerson } from "@/lib/author-wall"
import { REPO_URL } from "@/lib/site"
import { Avatar } from "./avatar"
import { PieceShot } from "./piece-shot"

const ring = "outline-none focus-visible:ring-2 focus-visible:ring-ring"
const count = (person: WallPerson) => `${person.pieces.length} ${person.pieces.length === 1 ? "piece" : "pieces"}`

function Shot({ slug, name }: { slug: string; name: string }) {
  const [play, setPlay] = useState(false)
  return (
    <Link
      href={`/c/${slug}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setPlay(true)}
      onPointerLeave={() => setPlay(false)}
      className={`group/shot block min-w-0 rounded-xl ${ring}`}
    >
      <PieceShot slug={slug} play={play} className="rounded-xl" />
      <span className="mt-2 block truncate text-sm text-muted-foreground group-hover/shot:text-foreground">{name}</span>
    </Link>
  )
}

/** One person with much to show: the name is large and the work is next to it. */
function Band({ person }: { person: WallPerson }) {
  return (
    <li className="grid gap-x-8 gap-y-6 border-t py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
      <Link href={`/@${person.handle}`} className={`group flex items-center gap-4 self-start rounded-xl ${ring}`}>
        {person.avatar && <Avatar src={person.avatar} name={person.name} seed={person.handle} verified={person.claimed} className="size-14" />}
        <span className="min-w-0">
          <span className="block text-3xl leading-tight font-medium tracking-[-0.045em] decoration-1 underline-offset-4 group-hover:underline xl:text-4xl">{person.name}</span>
          <span className="text-[15px] text-muted-foreground">{count(person)}</span>
        </span>
      </Link>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
        {person.pieces.slice(0, 4).map((piece) => (
          <Shot key={piece.slug} {...piece} />
        ))}
      </div>
    </li>
  )
}

/** Everyone credited, found by name or by piece. A small row shows its piece in large next to the pointer. */
export function AuthorWall({ people }: { people: WallPerson[] }) {
  const [query, setQuery] = useState("")
  const [over, setOver] = useState<string | null>(null)
  const float = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const searching = query.trim() !== ""
  const big = searching ? [] : people.filter((person) => person.pieces.length >= BIG)
  const rest = searching ? findPeople(people, query) : people.filter((person) => person.pieces.length < BIG)

  function follow(event: React.PointerEvent) {
    const el = float.current
    if (!el) return
    const { offsetWidth: w, offsetHeight: h } = el
    // Below the row, or above it near the end of the screen, so the name stays in view.
    const row = (event.target as Element).closest("li")?.getBoundingClientRect()
    if (!row) return
    const x = Math.min(Math.max(event.clientX - w / 2, 16), window.innerWidth - w - 32)
    const y = row.bottom + 12 + h > window.innerHeight ? row.top - 12 - h : row.bottom + 12
    el.style.translate = `${x}px ${y}px`
  }

  return (
    <>
      <div role="search" className="flex items-center gap-3 border-b-2 pb-3 transition-colors focus-within:border-highlight">
        <Search className="size-6 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={input}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOver(null)
          }}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          aria-label="Find a person or a piece"
          placeholder="Find a person or a piece"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent text-2xl font-medium tracking-[-0.04em] caret-highlight outline-none placeholder:text-foreground/35 md:text-3xl"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear the search"
            onClick={() => {
              setQuery("")
              input.current?.focus()
            }}
            className={`grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground ${ring}`}
          >
            <X className="size-5" />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {searching && `${rest.length} found`}
      </p>

      {big.length > 0 && (
        <ul className="mt-16 md:mt-24">
          {big.map((person) => (
            <Band key={person.handle} person={person} />
          ))}
        </ul>
      )}

      {rest.length > 0 ? (
        <ul onPointerMove={follow} onPointerLeave={() => setOver(null)} className={`grid border-t sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3 ${searching ? "mt-8" : ""}`}>
          {rest.map((person) => {
            const { slug, name } = person.pieces[0]
            return (
              <li key={person.handle} className="min-w-0 border-b">
                <Link
                  href={`/@${person.handle}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "mouse") return
                    follow(e)
                    setOver(slug)
                  }}
                  className={`group flex items-center gap-4 rounded-lg py-3 ${ring}`}
                >
                  <PieceShot slug={slug} className="w-20 shrink-0 rounded-lg" />
                  <span className="min-w-0">
                    <span className="block truncate text-lg leading-snug font-medium tracking-[-0.025em] decoration-1 underline-offset-4 group-hover:underline">{person.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">{person.pieces.length > 1 ? `${name} and ${person.pieces.length - 1} more` : name}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-10 max-w-xl text-lg text-pretty text-muted-foreground">
          Nobody here by that name. If your work is on Copia without your name,{" "}
          <a href={`${REPO_URL}/issues/new?template=removal-request.yml`} target="_blank" rel="noreferrer" className={`rounded text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground ${ring}`}>
            tell us and we fix the credit
          </a>
          .
        </p>
      )}

      <div ref={float} aria-hidden className={`pointer-events-none fixed top-0 left-0 z-40 w-80 overflow-hidden rounded-2xl border bg-background shadow-2xl transition-opacity duration-200 ${over ? "opacity-100" : "opacity-0"}`}>
        {over ? <PieceShot key={over} slug={over} play /> : <span className="block aspect-[16/10]" />}
      </div>
    </>
  )
}
