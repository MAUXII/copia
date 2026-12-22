"use client"

import { useEffect, useState } from "react"
import { GooMorph, type GooMorphProps } from "./goo-morph"

const WORDS = ["Sketch", "Shape", "Polish", "Launch"]

/** Plays by itself until you take over; after that, each press melts to the next word. */
export default function Demo({ color, ...props }: Pick<GooMorphProps, "color" | "meltDuration" | "hold">) {
  const [mine, setMine] = useState(false)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setMine(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.9]">
        <GooMorph
          {...props}
          words={WORDS}
          index={mine ? index : undefined}
          onIndexChange={setIndex}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          color={color?.toLowerCase() === "#fafafa" ? undefined : color}
        />
      </div>
    </div>
  )
}
