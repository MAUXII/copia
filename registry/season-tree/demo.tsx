"use client"

import { useEffect, useState } from "react"
import { SeasonTree, type SeasonTreeProps } from "./season-tree"

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** One loop: [ms, moment of the year]. It lingers on blossom, summer and autumn. */
const YEAR: [number, number][] = [
  [0, 0],
  [400, 0],
  [1700, 3.25],
  [2100, 3.5],
  [3000, 6],
  [3300, 6.25],
  [4300, 8.75],
  [4700, 9],
  [5700, 11],
  [6600, 11],
  [8600, 0],
]
const LOOP = YEAR[YEAR.length - 1][0]

/** Goes through the year by itself until you press, type or scroll. */
export default function Demo({
  pillColor,
  pillTextColor,
  ...props
}: Pick<
  SeasonTreeProps,
  "blossomColor" | "leafColor" | "autumnColor" | "autumnEdgeColor" | "barkColor" | "snowColor" | "pillColor" | "pillTextColor" | "breeze"
>) {
  const [month, setMonth] = useState(0)

  useEffect(() => {
    let frame = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = (now - start) % LOOP
      const i = Math.max(1, YEAR.findIndex(([at]) => at >= t))
      const [t0, m0] = YEAR[i - 1]
      const [t1, m1] = YEAR[i]
      setMonth(Math.round((m0 + ((m1 - m0) * (t - t0)) / (t1 - t0)) * 4) / 4)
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
      {/* The card keeps its size; the box around it shrinks in the preview recorder. */}
      <div className="relative h-[374px] w-[360px] [@media(max-height:400px)]:h-[300px] [@media(max-height:400px)]:w-[289px]">
        <div className="absolute top-1/2 left-1/2 -translate-1/2 [@media(max-height:400px)]:scale-[.8]">
          <SeasonTree
            {...props}
            pillColor={untouched(pillColor, "#f4f4f0")}
            pillTextColor={untouched(pillTextColor, "#18241d")}
            value={month}
            onValueChange={setMonth}
          />
        </div>
      </div>
    </div>
  )
}
