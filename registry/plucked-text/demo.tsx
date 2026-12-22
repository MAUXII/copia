"use client"

import { useEffect, useRef } from "react"
import { PluckedText, type PluckedTextHandle, type PluckedTextProps } from "./plucked-text"

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const TEXT = "#18181b"
const STRING = "#9f9fa9"

/** Plucks itself until you press, type or scroll. Sweep the cursor across the line to strum it. */
export default function Demo({
  textColor,
  stringColor,
  ...props
}: Pick<PluckedTextProps, "tension" | "strum" | "sound" | "textColor" | "stringColor">) {
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<PluckedTextHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    // [wait before, where, how far, seconds to pull]
    const steps: [number, number, number, number][] = [
      [900, 0.28, 0.95, 0.5],
      [2100, 0.7, -0.95, 0.5],
      [2100, 0.5, 0.8, 0.4],
    ]
    let i = 0
    const next = () => {
      const [ms, at, pull, seconds] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        line.current?.pluck(at, pull, seconds)
        next()
      }, ms)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <PluckedText
        {...props}
        ref={line}
        text="Good vibrations"
        textColor={textColor?.toLowerCase() === TEXT ? undefined : textColor}
        stringColor={stringColor?.toLowerCase() === STRING ? undefined : stringColor}
      />
    </div>
  )
}
