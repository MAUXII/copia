"use client"

import { useEffect, useRef } from "react"
import { SeatMap, type SeatMapHandle, type SeatMapProps, type SeatTier } from "./seat-map"

/** The pickers' starting colours. Leaving them untouched keeps the light and dark pairs. */
const DEFAULT_SELECTED = "#18181b"
const DEFAULT_SELECTED_TEXT = "#ffffff"
const DEFAULT_WARNING = "#ea580c"

const TIERS: SeatTier[] = [
  { name: "Front", price: 11, rows: ["A", "B"] },
  { name: "Middle", price: 15, rows: ["C", "D"] },
  { name: "Back", price: 21, rows: ["E"] },
]
const BLOCKS = [4, 4]
const TAKEN = "A2 A3 A6 B1 B5 B6 C8 D2 D3 D7 E1 E5 E6".split(" ")

/** [wait before in ms, seats]. A drag that boxes in seat 7, takes it too, adds a pair behind, then clears. */
const STEPS: [number, string][] = [
  [600, "C3"],
  [130, "C3 C4"],
  [130, "C3 C4 C5"],
  [130, "C3 C4 C5 C6"],
  [950, "C3 C4 C5 C6 C7"],
  [950, "C3 C4 C5 C6 C7 E2 E3 E4"],
  [1000, ""],
]

const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** Picks seats by itself, until you press, type or scroll. */
export default function Demo({
  selectedColor,
  selectedTextColor,
  warningColor,
  ...props
}: Pick<SeatMapProps, "maxSeats" | "quickPick" | "rowLabels" | "tierLabels" | "selectedColor" | "selectedTextColor" | "warningColor">) {
  const map = useRef<SeatMapHandle>(null)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let i = 0
    let lead = 600
    const next = () => {
      const [ms, seats] = STEPS[i++ % STEPS.length]
      timer = window.setTimeout(() => {
        map.current?.pick(seats ? seats.split(" ") : [])
        next()
      }, ms + lead)
      lead = 0
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* A little smaller on very short screens, such as the preview recorder's. */}
      <div className="max-w-full [@media(max-height:400px)]:[zoom:.88]">
        <SeatMap
          {...props}
          ref={map}
          title="The Long Tide"
          subtitle="Tonight, 19:30"
          tiers={TIERS}
          blocks={BLOCKS}
          taken={TAKEN}
          selectedColor={untouched(selectedColor, DEFAULT_SELECTED)}
          selectedTextColor={untouched(selectedTextColor, DEFAULT_SELECTED_TEXT)}
          warningColor={untouched(warningColor, DEFAULT_WARNING)}
        />
      </div>
    </div>
  )
}
