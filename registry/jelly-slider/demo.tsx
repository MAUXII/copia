"use client"

import { useEffect, useRef } from "react"
import { JellySlider, type JellySliderProps } from "./jelly-slider"

/** One loop of the self-playing drag: [second, share of the track]. Past 1 it pulls on the rubber end. */
const DRAGS: [number, number][][] = [
  [[0, 0.4], [0.9, 0.78], [1.25, 0.72], [1.9, 1.35], [2.2, 1.35]],
  [[3.1, 1], [3.8, 0.12], [4.1, 0.4]],
]
const LOOP = 5200

/** Drags itself, past the end and back, until you take over. */
export default function Demo({ color, valueColor, scale }: Pick<JellySliderProps, "color" | "valueColor" | "scale">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = root.current?.querySelector("[role=slider]")?.parentElement
    if (!rail) return
    let frame = 0
    let start = 0
    let held = -1
    const fire = (type: string, p: number) => {
      const r = rail.getBoundingClientRect()
      const inset = (12 * r.width) / rail.offsetWidth
      const clientX = r.left + inset + p * (r.width - 2 * inset)
      rail.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99, clientX, clientY: r.top + r.height / 2 }))
    }
    let last = 0.4
    const tick = (now: number) => {
      start ||= now + 500
      const t = (Math.max(0, now - start) % LOOP) / 1000
      const i = now < start ? -1 : DRAGS.findIndex((d) => t >= d[0][0] && t <= d[d.length - 1][0])
      if (i !== held && held >= 0) fire("pointerup", last)
      if (i >= 0) {
        const next = Math.max(1, DRAGS[i].findIndex(([at]) => at >= t))
        const [t0, p0] = DRAGS[i][next - 1]
        const [t1, p1] = DRAGS[i][next]
        const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
        last = p0 + (p1 - p0) * k * k * (3 - 2 * k)
        fire(i === held ? "pointermove" : "pointerdown", last)
      }
      held = i
      frame = requestAnimationFrame(tick)
    }
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      cancelAnimationFrame(frame)
      if (held >= 0) fire("pointerup", last)
      held = -1
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    frame = requestAnimationFrame(tick)
    return () => stop()
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      {/* A little below the middle, so the drop has room to rise. */}
      <div className="w-[320px] max-w-full translate-y-4 scale-[1.25]">
        <JellySlider
          label="Volume"
          scale={scale}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          color={color?.toLowerCase() === "#fafafa" ? undefined : color}
          valueColor={valueColor?.toLowerCase() === "#0b0b0c" ? undefined : valueColor}
        />
      </div>
    </div>
  )
}
