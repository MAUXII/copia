"use client"

import { useEffect, useRef } from "react"
import { LiquidSlider, type LiquidSliderHandle, type LiquidSliderProps } from "./liquid-slider"

/** The pickers' starting colours. Leaving them untouched keeps the original blues, which differ per theme. */
const DEFAULT_LIQUID = "#00a6f4"
const DEFAULT_SURFACE = "#74d4ff"

/** One loop: [start ms, end ms, from ml, to ml]. Between moves the surface is let go, to slosh and settle. */
const MOVES = [
  [300, 1200, 1250, 500],
  [1700, 2500, 500, 1850],
  [4300, 5200, 1850, 1250],
]
const LOOP = 5900

const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** Pours and stirs by itself, until you press, type or scroll. */
export default function Demo({
  liquidColor,
  surfaceColor,
  ...props
}: Pick<LiquidSliderProps, "goal" | "step" | "liquidColor" | "surfaceColor">) {
  const root = useRef<HTMLDivElement>(null)
  const slider = useRef<LiquidSliderHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let raf = 0
    let start = 0
    const frame = (now: number) => {
      start ||= now
      const t = (now - start) % LOOP
      const move = MOVES.find(([from, to]) => t >= from && t < to)
      if (move) {
        const [from, to, low, high] = move
        const p = (t - from) / (to - from)
        const eased = p * p * (3 - 2 * p)
        // Swings from wall to wall while it pours, which is what makes the waves.
        slider.current?.drag(0.5 - 0.42 * Math.cos(p * Math.PI * 2), low + (high - low) * eased)
      } else slider.current?.release()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      cancelAnimationFrame(raf)
      slider.current?.release()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(raf)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* Shrinks on very short screens, such as the preview recorder's. */}
      <div className="h-[360px] w-[280px] [@media(max-height:400px)]:h-[288px] [@media(max-height:400px)]:w-[224px]">
        <div className="origin-top-left [@media(max-height:400px)]:scale-80">
          <LiquidSlider
            {...props}
            ref={slider}
            label="Water today"
            unit="ml"
            defaultValue={1250}
            liquidColor={untouched(liquidColor, DEFAULT_LIQUID)}
            surfaceColor={untouched(surfaceColor, DEFAULT_SURFACE)}
          />
        </div>
      </div>
    </div>
  )
}
