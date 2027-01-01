"use client"

import { useEffect, useRef } from "react"
import { RainGlassBackground, type GlassPoint, type RainGlassBackgroundHandle, type RainGlassBackgroundProps } from "./rain-glass-background"

const DEFAULT_FOG = "#e9edef"

/** One stroke of the side of a hand: across, back and across again, lower each time. */
const HAND: GlassPoint[] = Array.from({ length: 61 }, (_, i) => {
  const t = i / 60
  return { x: 0.5 - 0.36 * Math.cos(t * Math.PI * 3), y: 0.24 + 0.52 * t + 0.03 * Math.sin(t * Math.PI * 6) }
})

/** Wipes the fog off by itself, lets it come back, and wipes again until someone takes over. */
export default function Demo({ fogColor, ...props }: Partial<Pick<RainGlassBackgroundProps, "rain" | "fogColor" | "interactive">>) {
  const glass = useRef<RainGlassBackgroundHandle>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const wipe = () => glass.current?.wipe(HAND, 1700)
    const first = window.setTimeout(wipe, 1500)
    const again = window.setInterval(wipe, 7000)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      window.clearTimeout(first)
      window.clearInterval(again)
    }
    for (const name of events) window.addEventListener(name, stop, { passive: true })
    return () => {
      window.clearTimeout(first)
      window.clearInterval(again)
      for (const name of events) window.removeEventListener(name, stop)
    }
  }, [])

  return (
    <div className="relative flex-1">
      <RainGlassBackground
        {...props}
        ref={glass}
        className="absolute inset-0 min-h-0 cursor-grab active:cursor-grabbing"
        // The untouched control keeps the light and dark pair.
        fogColor={fogColor === DEFAULT_FOG ? undefined : fogColor}
        src="https://image.tmdb.org/t/p/w1280/pF5EZm87Cn5ltuQKeh6qRZ2IWbo.jpg?rain-glass-background"
      />
    </div>
  )
}
