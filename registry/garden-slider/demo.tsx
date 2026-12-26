"use client"

import { useEffect, useRef, useState } from "react"
import { GardenSlider, type GardenSliderProps } from "./garden-slider"

const TOUR = [
  { to: 74, move: 1700, rest: 500 },
  { to: 28, move: 1000, rest: 500 },
  { to: 100, move: 1700, rest: 700 },
  { to: 12, move: 1300, rest: 700 },
]

export default function GardenSliderDemo(props: Partial<GardenSliderProps>) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(12)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let step = 0
    let start = 0
    let from = 12
    const run = (now: number) => {
      start ||= now
      const { to, move, rest } = TOUR[step]
      const t = Math.min(1, (now - start) / move)
      setValue(Math.round(from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)))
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
      <GardenSlider label="Garden" {...props} value={value} onValueChange={setValue} className="max-w-[560px]" />
    </div>
  )
}
