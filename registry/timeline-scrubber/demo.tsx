"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { TimelineScrubber, type TimelineScrubberProps } from "./timeline-scrubber"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  dunes: "/uUVQCwBsWdQDMssXv1TRvYKnXgS.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  beach: "/9XdfaXHL22kE7XjCxEiqqdp8kmF.jpg",
  cave: "/unuHl404IDqMocrE3PPqqgC8XN3.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  river: "/8xuLnoLM8zJ5BgUjMPQ81Wi4u6k.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  tokyo: "/45He7gApNQyDbqCDjxew9BnHzjf.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w780${STILLS[name]}`

const places: [string, string, string, string][] = [
  ["2026-06-03", "beach", "Long Beach", "With Ana"],
  ["2026-06-09", "rails", "The old line", "Walk south"],
  ["2026-06-10", "leaves", "City park", "With Ana and Rui"],
  ["2026-06-18", "coast", "North coast", "Morning walk"],
  ["2026-06-24", "dusk", "Roof top", "Up at five"],
  ["2026-07-02", "river", "The river", "With Mei"],
  ["2026-07-08", "tunnel", "Harbour tunnel", "From the back seat"],
  ["2026-07-15", "tokyo", "Tokyo", "Late dinner"],
  ["2026-07-26", "ridge", "The dunes", "Before the heat"],
  ["2026-08-04", "dunes", "Desert camp", "Two nights"],
  ["2026-08-12", "cave", "Sea cave", "With Rui"],
  ["2026-08-29", "hills", "The hills", "Ten past one"],
]
const items = places.map(([date, photo, name, note]) => ({
  id: date,
  date,
  content: (
    <figure>
      <img src={still(photo)} alt="" draggable={false} className="aspect-[4/3] w-full rounded-xl object-cover" />
      <figcaption className="mt-2.5 text-center text-[14px] leading-5 font-medium">{name}<span className="block font-normal text-muted-foreground">{note}</span></figcaption>
    </figure>
  ),
}))

export default function TimelineScrubberDemo(props: Partial<TimelineScrubberProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const bar = el?.querySelector<HTMLElement>("[role=slider]")
    if (!el || !bar || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const list = bar.parentElement!.firstElementChild as HTMLElement
    let frame = 0
    let start = 0
    const run = (now: number) => {
      start ||= now
      // There and back, with a stop on the way.
      const t = ((now - start) / 9000) % 1
      const wave = 0.5 - 0.5 * Math.cos(t * Math.PI * 2) + Math.sin(t * Math.PI * 8) * 0.035
      list.scrollLeft = Math.max(0, wave) * (list.scrollWidth - list.clientWidth)
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    const events = ["pointerdown", "wheel", "keydown"]
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop, true))
    }
  }, [])
  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden p-6">
      <TimelineScrubber items={items} {...props} className="max-w-[640px]" />
    </div>
  )
}
