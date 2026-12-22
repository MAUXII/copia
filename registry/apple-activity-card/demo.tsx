"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AppleActivityCard, type ActivityData, type AppleActivityCardProps } from "./apple-activity-card"

const RINGS = [
  { label: "Move", color: "#FF2D55", colorEnd: "#FF6B8B", target: 800, unit: "cal" },
  { label: "Exercise", color: "#A3F900", colorEnd: "#C5FF4D", target: 30, unit: "min" },
  { label: "Stand", color: "#04C7DD", colorEnd: "#4DDFED", target: 12, unit: "hr" },
]

const day = (...current: number[]): ActivityData[] => RINGS.map((ring, i) => ({ ...ring, current: current[i] }))

// The afternoon, then the evening: Move closes and the other two follow it up.
const AFTERNOON = day(479, 21, 6)
const EVENING = day(968, 42, 10)

// Close the rings, look at Exercise, back to the afternoon: [evening, ring in focus, ms to stay].
const STEPS: [boolean, number | null, number][] = [
  [false, null, 800],
  [true, null, 1250],
  [true, 1, 1050],
]

// The viewer always passes the picker's value; an untouched default means "the ring's own gradient".
const own = (color: string | undefined, i: number) =>
  color?.toLowerCase() === RINGS[i].color.toLowerCase() ? undefined : color

type DemoProps = Pick<AppleActivityCardProps, "outerColor" | "middleColor" | "innerColor" | "details">

/** Closes the rings by itself until you click, press a key or scroll. Then the day stays as it is. */
export default function Demo({ outerColor, middleColor, innerColor, details }: DemoProps) {
  const [step, setStep] = useState(0)
  const [touched, setTouched] = useState(false)
  const [pointed, setPointed] = useState<number | null>(null)
  const dwell = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => setStep((step + 1) % STEPS.length), STEPS[step][2])
    return () => clearTimeout(timer)
  }, [step, touched])

  useEffect(() => {
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
      setStep(1)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(dwell.current)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [])

  // While it plays, a pointer passing by does not take the number over; one that rests on a ring does.
  const onActiveChange = useCallback(
    (index: number | null) => {
      clearTimeout(dwell.current)
      if (touched || index === null) setPointed(index)
      else dwell.current = setTimeout(() => setPointed(index), 450)
    },
    [touched],
  )

  const [evening, ring] = STEPS[step]
  return (
    <div className="grid flex-1 place-items-center p-6">
      <AppleActivityCard
        activities={evening ? EVENING : AFTERNOON}
        active={pointed ?? ring}
        onActiveChange={onActiveChange}
        outerColor={own(outerColor, 0)}
        middleColor={own(middleColor, 1)}
        innerColor={own(innerColor, 2)}
        details={details}
      />
    </div>
  )
}
