"use client"

import { useEffect, useRef, useState } from "react"
import { WaveSlider, type WaveSliderProps } from "./wave-slider"

/** The team sizes the demo drags through by itself, and how long it takes to get to each (ms). */
const TOUR = [
  { to: 46, move: 900, rest: 350 },
  { to: 9, move: 700, rest: 450 },
  { to: 72, move: 1100, rest: 500 },
  { to: 24, move: 800, rest: 900 },
]

/** Bigger teams pay less for each seat. */
const price = (seats: number) => Math.round(seats * (12 - 5 * Math.min(1, seats / 100)))

export default function Demo(props: Pick<WaveSliderProps, "color" | "bars" | "splash" | "alwaysOpen">) {
  const root = useRef<HTMLDivElement>(null)
  const [seats, setSeats] = useState(24)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let step = 0
    let start = 0
    let from = 24
    const run = (now: number) => {
      start ||= now
      const { to, move, rest } = TOUR[step]
      const t = Math.min(1, (now - start) / move)
      setSeats(Math.round(from + (to - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)))
      if (now - start > move + rest) {
        from = to
        step = (step + 1) % TOUR.length
        start = 0
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      stop()
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-8">
      <div className="w-full max-w-2xl">
        <p className="flex items-baseline gap-2">
          <span className="text-[clamp(3rem,12vw,6rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">${price(seats)}</span>
          <span className="text-lg text-muted-foreground">a month</span>
        </p>
        <WaveSlider {...props} label="Team size" min={1} max={100} value={seats} onValueChange={setSeats} format={(n) => `${n} ${n === 1 ? "person" : "people"}`} className="mt-5" />
      </div>
    </div>
  )
}
