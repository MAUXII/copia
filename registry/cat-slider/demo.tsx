"use client"

import { useEffect, useState } from "react"
import { CatSlider, type CatSliderProps } from "./cat-slider"

/** One loop: [ms, value to reach]. Between two points the thumb is dragged at an even, eased pace. */
const DRAG: [number, number][] = [
  [0, 0],
  [500, 0],
  [1700, 100],
  [3300, 100],
  [4300, 38],
  [4700, 38],
  [5400, 0],
  [6000, 0],
]
const LOOP = DRAG[DRAG.length - 1][0]

/** Stretches the cat out and lets it curl up again until you press, type or scroll. */
export default function Demo(props: Pick<CatSliderProps, "caseColor" | "screenColor" | "dotColor" | "accentColor" | "step">) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    let frame = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = (now - start) % LOOP
      const i = Math.max(1, DRAG.findIndex(([at]) => at >= t))
      const [t0, v0] = DRAG[i - 1]
      const [t1, v1] = DRAG[i]
      const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
      setValue(Math.round(v0 + (v1 - v0) * k * k * (3 - 2 * k)))
      frame = requestAnimationFrame(tick)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    const off = () => {
      cancelAnimationFrame(frame)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    const stop = (e: Event) => e.isTrusted && off()
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    frame = requestAnimationFrame(tick)
    return off
  }, [])

  return (
    <div className="grid flex-1 place-items-center">
      {/* The device keeps its size; the box around it shrinks on phones and in the preview recorder. */}
      <div className="relative h-[250px] w-[346px] sm:h-[400px] sm:w-[554px] [@media(max-height:400px)]:h-[284px] [@media(max-height:400px)]:w-[394px]">
        <div className="absolute top-1/2 left-1/2 -translate-1/2 scale-[.72] sm:scale-[1.15] [@media(max-height:400px)]:scale-[.82]">
          <CatSlider {...props} value={value} onValueChange={setValue} />
        </div>
      </div>
    </div>
  )
}
