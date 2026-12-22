"use client"

import { useEffect, useRef, useState } from "react"
import { StarRating, type StarRatingProps } from "./star-rating"

const LABELS = ["Tap a star", "Skip it", "It's fine", "Pretty good", "Really good", "Best in town"]
const PLAN = [5, 2, 5, 3, 4, 0]
/** The picker's starting colour. Leaving it untouched follows the theme. */
const EMPTY = "#454545"

/** Rates itself until you rest the cursor on the stars, press, type or scroll. */
export default function Demo({ emptyColor, ...props }: Pick<StarRatingProps, "starColor" | "emptyColor">) {
  const [value, setValue] = useState(0)
  const [playing, setPlaying] = useState(true)
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (!playing) return
    let n = 0
    let timer: ReturnType<typeof setTimeout>
    const rate = () => {
      setValue(PLAN[n++ % PLAN.length])
      timer = setTimeout(rate, 1100)
    }
    timer = setTimeout(rate, 1400)
    const stop = (e: Event) => e.isTrusted && setPlaying(false)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(timer)
      clearTimeout(resting.current)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [playing])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div
        className="min-[500px]:scale-[1.45]"
        // While it plays, a cursor passing over does not light stars; one that rests takes over.
        onPointerMoveCapture={(e) => {
          clearTimeout(resting.current)
          if (!playing) return
          e.stopPropagation()
          resting.current = setTimeout(() => setPlaying(false), 180)
        }}
        onPointerLeave={() => clearTimeout(resting.current)}
      >
        <StarRating
          {...props}
          question="How was the coffee?"
          labels={LABELS}
          emptyColor={emptyColor?.toLowerCase() === EMPTY ? undefined : emptyColor}
          value={value}
          onValueChange={setValue}
        />
      </div>
    </div>
  )
}
