"use client"

import { useEffect, useRef } from "react"
import { DetentDial, type DetentDialHandle, type DetentDialProps } from "./detent-dial"

/** The picker's starting colour. Leaving it untouched keeps the light and dark pair. */
const DEFAULT_ACCENT = "#f54900"

/** Spins to a few temperatures by itself, until you press, type or scroll. */
export default function Demo({ accentColor, ...props }: Pick<DetentDialProps, "min" | "max" | "step" | "origin" | "size" | "accentColor" | "disabled">) {
  const root = useRef<HTMLDivElement>(null)
  const dial = useRef<DetentDialHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const stops = [26.5, 18, 29, 23.5, 21]
    let i = 0
    const id = setInterval(() => dial.current?.turnTo(stops[i++ % stops.length]), 900)
    const stop = (e: Event) => {
      if (e.isTrusted) clearInterval(id)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      clearInterval(id)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <DetentDial ref={dial} {...props} accentColor={accentColor?.toLowerCase() === DEFAULT_ACCENT ? undefined : accentColor} />
    </div>
  )
}
