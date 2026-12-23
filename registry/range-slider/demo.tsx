"use client"

import { useEffect, useState } from "react"
import { RangeSlider, type RangeSliderProps } from "./range-slider"

/** Apart, together, still together, apart: the two bubbles become one and split again. */
const PLAN: [number, number][] = [
  [180, 820],
  [380, 520],
  [420, 540],
  [120, 460],
  [240, 640],
]

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** Glides between a few ranges by itself until you press, type or scroll. */
export default function Demo({
  color,
  valueColor,
  trackColor,
  dragRange,
}: Pick<RangeSliderProps, "color" | "valueColor" | "trackColor" | "dragRange">) {
  const [range, setRange] = useState<[number, number]>([240, 640])
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let n = 0
    const next = () => setRange(PLAN[n++ % PLAN.length])
    const first = setTimeout(next, 400)
    const loop = setInterval(next, 1600)
    return () => {
      clearTimeout(first)
      clearInterval(loop)
    }
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="max-w-full sm:scale-[1.3] [@media(max-height:400px)]:scale-[1.3]">
        <RangeSlider
          value={range}
          onValueChange={setRange}
          dragRange={dragRange}
          color={untouched(color, "#fafafa")}
          valueColor={untouched(valueColor, "#0b0b0c")}
          trackColor={untouched(trackColor, "#454545")}
        />
      </div>
    </div>
  )
}
