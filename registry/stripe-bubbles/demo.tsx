"use client"

import { useEffect, useRef } from "react"
import { StripeBubbles, type StripeBubblesHandle, type StripeBubblesProps } from "./stripe-bubbles"

/** Blows a few bubbles by itself until someone presses. */
export default function Demo({
  stripeColor,
  gapColor,
  ...props
}: Pick<StripeBubblesProps, "count" | "stripe" | "weight" | "angle" | "bend" | "split" | "gravity" | "stripeColor" | "gapColor">) {
  const bubbles = useRef<StripeBubblesHandle>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let n = 0
    const blow = () => {
      const [x, y, r] = [[0.5, 0.16, 58], [0.2, 0.22, 34], [0.8, 0.14, 46]][n++ % 3]
      bubbles.current?.blow(x, y, r)
    }
    const first = setTimeout(blow, 2300)
    const loop = setInterval(blow, 3400)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const clear = () => {
      clearTimeout(first)
      clearInterval(loop)
    }
    const stop = (e: Event) => e.isTrusted && clear()
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clear()
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [])

  return (
    <div className="relative min-h-80 flex-1">
      <StripeBubbles
        {...props}
        ref={bubbles}
        className="absolute inset-0 h-full"
        // The untouched controls keep the light and dark pair.
        stripeColor={stripeColor?.toLowerCase() === "#f2efe6" ? undefined : stripeColor}
        gapColor={gapColor?.toLowerCase() === "#131210" ? undefined : gapColor}
      />
    </div>
  )
}
