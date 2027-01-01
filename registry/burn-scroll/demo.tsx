"use client"

import { useEffect, useRef } from "react"
import { BurnScroll, type BurnScrollProps } from "./burn-scroll"

/** Where the page goes by itself, in sections, and how long each move and rest takes (ms). */
const TOUR = [
  { to: 1, move: 1900, rest: 250 },
  { to: 2, move: 1900, rest: 1000 },
  { to: 0, move: 1500, rest: 1600 },
]
/** Time to read the first line before anything burns (ms). */
const LEAD = 1600

/** Scrolls through the sections until someone takes over. */
export default function Demo(props: Omit<BurnScrollProps, "children" | "className">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let node = root.current?.parentElement
    while (node && !/auto|scroll/.test(getComputedStyle(node).overflowY)) node = node.parentElement
    const scroller = node ?? document.scrollingElement ?? document.documentElement
    let frame = 0
    let step = 0
    let start = performance.now() + LEAD
    let from = 0
    const run = (now: number) => {
      start ||= now
      const { to, move, rest } = TOUR[step]
      const t = Math.max(0, Math.min(1, (now - start) / move))
      scroller.scrollTop = (from + (to - from) * (t * 0.6 + t * t * (3 - 2 * t) * 0.4)) * scroller.clientHeight
      if (now - start > move + rest) {
        from = to
        step = (step + 1) % TOUR.length
        start = 0
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    const events = ["wheel", "pointerdown", "touchstart", "keydown"] as const
    for (const name of events) window.addEventListener(name, stop, { capture: true, passive: true })
    return () => {
      stop()
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="flex-1">
      <BurnScroll {...props}>
        <section className="grid place-items-center bg-background text-foreground">
          <h2 className="text-center text-[clamp(3rem,11vw,9rem)] leading-[0.92] font-medium tracking-[-0.05em]">
            Say it
            <br />
            once.
          </h2>
        </section>
        <section className="grid place-items-center bg-foreground text-background">
          <h2 className="text-center text-[clamp(3rem,11vw,9rem)] leading-[0.92] font-medium tracking-[-0.05em]">
            Then let
            <br />
            it burn.
          </h2>
        </section>
        <section className="relative grid place-items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://image.tmdb.org/t/p/original/85HTanlbuRqW4Zf1tFV3aHouTOW.jpg" alt="An astronaut alone on a red desert" className="absolute inset-0 size-full object-cover" />
        </section>
      </BurnScroll>
    </div>
  )
}
