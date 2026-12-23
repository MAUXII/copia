"use client"

import { useEffect, useRef } from "react"
import { SpendingRing, type SpendingRingHandle, type SpendingRingProps } from "./spending-ring"

const CATEGORIES = [
  { name: "Housing", amount: 1040 },
  { name: "Groceries", amount: 486.2 },
  { name: "Shopping", amount: 398.1 },
  { name: "Dining out", amount: 312.75 },
  { name: "Transport", amount: 214.4 },
]

type DemoProps = Pick<SpendingRingProps, "activeColor" | "tinted" | "thickness" | "cents">

// How hard each throw is, in degrees a second, and how long it then waits.
const THROWS: [number, number][] = [
  [-1150, 1150],
  [-520, 950],
  [900, 1100],
  [560, 950],
]

/** Throws the ring by itself until you click, press a key or scroll. */
export default function Demo({ activeColor, ...props }: DemoProps) {
  const ring = useRef<SpendingRingHandle>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const play = (i: number) => {
      ring.current?.flick(THROWS[i][0])
      timer = setTimeout(() => play((i + 1) % THROWS.length), THROWS[i][1])
    }
    timer = setTimeout(() => play(0), 900)
    const stop = (e: Event) => {
      if (e.isTrusted) clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-5">
      <SpendingRing
        ref={ring}
        categories={CATEGORIES}
        {...props}
        // The viewer always passes the picker's value; its untouched default means "each slice's own colour".
        activeColor={activeColor?.toLowerCase() === "#0ea5e9" ? undefined : activeColor}
      />
    </div>
  )
}
