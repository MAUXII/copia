"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { Hero } from "./hero"
import { Peek, type Shown } from "./peek"
import { Whole } from "./whole"

export type Piece = { slug: string; name: string; by: string | null }
export type Featured = { slug: string; name: string; by: string }
export type Person = { name: string; slug: string; piece: string; href: string }

// Pictures that go to the edges fill their place. The rest stay whole.
const FULL = new Set(["tracking-hud", "spin-reward", "swipe-to-send"])
// Shown closer than its preview, so the preview cannot stand in while it loads.
const CLOSE = new Set(["ios-caret"])

/** One piece, recorded, on the page's own background: no box, no border. Plays while on screen. */
function Tile({ piece, large, className }: { piece: Piece; large?: boolean; className?: string }) {
  const box = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let on = false
    const sync = () => el.querySelectorAll("video").forEach((v) => (on && v.offsetParent ? v.play().catch(() => {}) : v.pause()))
    const io = new IntersectionObserver((seen) => {
      on = seen[seen.length - 1].isIntersecting
      sync()
    })
    io.observe(el)
    const mo = new MutationObserver(sync)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
  return (
    <Link ref={box} href={`/c/${piece.slug}`} className={cn("group/tile relative block aspect-[16/11] overflow-hidden transition-opacity duration-300 outline-none md:aspect-auto md:group-hover/grid:opacity-40 md:hover:!opacity-100 focus-visible:!opacity-100", className)}>
      {["", "-light"].map((suffix) => (
        <video
          key={suffix}
          src={`/landing/${piece.slug}${suffix}.mp4`}
          poster={CLOSE.has(piece.slug) ? undefined : `/previews/${piece.slug}${suffix}.webp`}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden
          className={cn("absolute inset-0 size-full", FULL.has(piece.slug) ? "object-cover" : "object-contain", suffix ? "dark:hidden" : "hidden dark:block")}
        />
      ))}
      <span className={cn("absolute inset-x-0 bottom-3 max-md:sr-only text-center text-[13px] text-foreground/60 transition-opacity duration-300 md:opacity-0 md:group-hover/tile:opacity-100 md:group-focus-visible/tile:opacity-100", large && "md:bottom-5 md:text-[15px]")}>{piece.name}</span>
    </Link>
  )
}

/** Nine pieces that fill the screen edge to edge: one large, eight around it. */
function Grid({ pieces, right }: { pieces: Piece[]; right?: boolean }) {
  return (
    <div className="grid grid-cols-2 md:h-[calc(100svh-53px)] md:min-h-[600px] md:grid-cols-4 md:grid-rows-3">
      {pieces.map((piece, i) => (
        <Tile key={piece.slug} piece={piece} large={i === 0} className={i === 0 ? cn("col-span-2 md:row-span-2", right && "md:col-start-3 md:row-start-2") : undefined} />
      ))}
    </div>
  )
}

function People({ people }: { people: Person[] }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const at = useRef({ x: 0, y: 0 })
  return (
    <section className="px-4 pt-[26vh] sm:px-5">
      <h2 className="text-[clamp(30px,4.6vw,84px)] leading-[0.98] font-medium tracking-[-0.055em]">
        Somebody made it first.
        <br />
        <span className="text-foreground/35">Every copy says who.</span>
      </h2>
      <p
        className="mt-[8vh] text-[clamp(17px,2.05vw,38px)] leading-[1.32] font-medium tracking-[-0.035em] text-foreground/30"
        onPointerMove={(e) => (at.current = { x: e.clientX, y: e.clientY })}
        onPointerLeave={() => setShown(null)}
      >
        {people.map((p, i) => (
          <span key={p.name}>
            <Link
              href={p.href}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return
                at.current = { x: e.clientX, y: e.clientY }
                setShown({ slug: p.slug, piece: p.piece })
              }}
              className={cn("transition-colors duration-200 focus-visible:text-foreground focus-visible:outline-none", shown?.slug === p.slug && "text-foreground")}
            >
              {p.name}
            </Link>
            {i < people.length - 1 ? ", " : "."}
          </span>
        ))}
      </p>
      <Peek shown={shown} at={at} />
    </section>
  )
}

/** The paid part: slices spread over the screen close into one ball as you scroll. */
function Original() {
  const root = useRef<HTMLElement>(null)
  const [closed, setClosed] = useState(false)
  const [progress] = useState(() => () => {
    const box = root.current?.getBoundingClientRect()
    if (!box) return 0
    return (-box.top / (box.height - innerHeight) - 0.12) / 0.6
  })
  useEffect(() => {
    const read = () => setClosed(progress() > 0.8)
    read()
    addEventListener("scroll", read, { passive: true })
    return () => removeEventListener("scroll", read)
  }, [progress])
  const words = "absolute font-medium tracking-[-0.06em] whitespace-nowrap transition-[opacity,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)]"
  return (
    <section ref={root} id="original" className="relative mt-[24vh] h-[300vh]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <h2 className="sr-only">The copies are free. The original isn’t.</h2>
        {/* Both lines sit behind the slices, which cover a part of them. */}
        <p aria-hidden className={cn(words, "inset-x-0 top-[calc(53px+3svh)] text-center text-[19vw] leading-[0.86] md:text-[10.4vw]", closed && "-translate-y-8 opacity-0")}>
          The copies <br className="md:hidden" />are free.
        </p>
        <p aria-hidden className={cn(words, "inset-x-4 top-[11svh] bottom-[17svh] flex flex-col items-center justify-between text-[17vw] leading-none sm:inset-x-5 md:inset-y-0 md:flex-row md:text-[6.3vw]", !closed && "opacity-0")}>
          <span className={cn("transition-transform duration-1000 ease-[cubic-bezier(.16,1,.3,1)]", !closed && "md:translate-x-[8vw]")}>The original</span>
          <span className={cn("transition-transform duration-1000 ease-[cubic-bezier(.16,1,.3,1)]", !closed && "md:-translate-x-[8vw]")}>isn’t.</span>
        </p>
        <Whole name="ORIGINAL" progress={progress} className="absolute inset-0" />
        <div className={cn("absolute inset-x-4 bottom-6 flex flex-col justify-between gap-2 text-[15px] leading-snug tracking-[-0.015em] transition-opacity duration-700 sm:inset-x-5 sm:flex-row sm:items-end", !closed && "opacity-0")}>
          <p className="max-w-[23em] text-foreground/55"><span className="font-medium text-foreground">Copia Original.</span> Finished screens, put together from these pieces and ready to ship. Every single piece stays free.</p>
          <p className="font-medium">In the making</p>
        </div>
      </div>
    </section>
  )
}

export function Landing({ total, featured, grids, people }: { total: number; featured: Featured[]; grids: Piece[][]; people: Person[] }) {
  return (
    // The footer brings its own top margin.
    <div className="overflow-x-clip">
      <Hero pieces={featured} total={total} />

      <section id="components">
        <h2 className="relative px-4 pt-[34vh] pb-[8vh] text-[clamp(34px,7.2vw,132px)] leading-[0.94] font-medium tracking-[-0.06em] sm:px-5">
          {total} pieces.
          <br />
          <span className="text-foreground/35">Take any of them.</span>
        </h2>
        <div className="group/grid">
          {grids.map((pieces, i) => (
            <Grid key={i} pieces={pieces} right={i % 2 === 1} />
          ))}
        </div>
        <Link href="/components" className="group mt-[8vh] flex items-center justify-between px-4 text-[clamp(34px,7.2vw,132px)] leading-none font-medium tracking-[-0.06em] sm:px-5">
          See all {total}
          <ArrowRight aria-hidden strokeWidth={1.6} className="size-[0.8em] transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-x-[0.25em]" />
        </Link>
      </section>

      <People people={people} />
      <Original />
    </div>
  )
}
