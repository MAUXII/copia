"use client"

import { useEffect, useState } from "react"
import { EffortSlider, type EffortSliderProps } from "./effort-slider"

/** Where the thumb goes, how long the trip takes, and how long it stays, in ms. */
const TRIP = [
  [0.04, 450, 550],
  [1.3, 650, 1900],
  [0.62, 650, 700],
  [0.35, 700, 900],
]

/** Drags itself until you take over. */
export default function Demo(props: Pick<EffortSliderProps, "ticks" | "shake" | "color" | "hotColor" | "faceColor" | "hotFaceColor" | "inkColor">) {
  const [value, setValue] = useState(0.35)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let frame = 0
    let start = performance.now() + 400
    let leg = 0
    let from = 0.35
    const step = (now: number) => {
      const [to, trip, stay] = TRIP[leg]
      const t = Math.min(1, Math.max(0, (now - start) / trip))
      setValue(from + (to - from) * (t * t * (3 - 2 * t)))
      if (now - start > trip + stay) {
        // Let go: a pulled track springs back
        from = Math.min(1, to)
        start = now
        leg = (leg + 1) % TRIP.length
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [own])
  return (
    <div className="grid min-h-80 flex-1 place-items-center px-4 [@media(min-height:520px)]:pb-10" onPointerDownCapture={() => setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      <EffortSlider {...props} value={value} onChange={setValue} showFace={own ? "drag" : "always"} className="max-w-4xl" />
    </div>
  )
}
