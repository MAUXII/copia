"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { TimelineScrubber, type TimelineScrubberProps } from "./timeline-scrubber"

const places: [string, string, string, string][] = [
  ["2026-06-03", "red-umbrella", "Long Beach", "With Ana"],
  ["2026-06-09", "coast-road", "Coast road", "Drive south"],
  ["2026-06-10", "two-palms", "Two Palms", "With Ana and Rui"],
  ["2026-06-18", "lake-braies", "Lake Braies", "Morning walk"],
  ["2026-06-24", "sea-of-clouds", "Over the clouds", "Up at five"],
  ["2026-07-02", "kyoto", "Kyoto gates", "With Mei"],
  ["2026-07-08", "fuji", "Mount Fuji", "From the train"],
  ["2026-07-15", "shibuya", "Shibuya", "Late dinner"],
  ["2026-07-26", "orange-dune", "The dunes", "Before the heat"],
  ["2026-08-04", "night-desert", "Desert camp", "Two nights"],
  ["2026-08-12", "coastal-ruins", "Old ruins", "With Rui"],
  ["2026-08-29", "northern-lights", "North", "Ten past one"],
]
const items = places.map(([date, photo, name, note]) => ({
  id: date,
  date,
  content: (
    <figure>
      <img src={`/demo/timeline-scrubber/${photo}.webp`} alt="" draggable={false} className="aspect-[4/3] w-full rounded-xl object-cover" />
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
