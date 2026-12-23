"use client"

import { useEffect, useRef, useState } from "react"
import { NumberStepper, type NumberStepperProps } from "./number-stepper"

type Controls = Pick<NumberStepperProps, "repeat" | "surfaceColor" | "buttonColor" | "textColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

// Up into the wall, twice, then back down: [direction, ms before the next press].
const PLAN = [
  [1, 420],
  [1, 420],
  [1, 520],
  [1, 420],
  [1, 760],
  [-1, 420],
  [-1, 420],
  [-1, 640],
] as const

/** Counts up to the limit and back by itself until you take over. */
export default function Demo({ repeat, surfaceColor, buttonColor, textColor }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const press = (n: number) => {
      const [dir, wait] = PLAN[n % PLAN.length]
      const button = root.current?.querySelectorAll("button")[dir > 0 ? 1 : 0]
      button?.click()
      button?.animate([{ scale: 1 }, { scale: 0.93 }, { scale: 1 }], { duration: 240, easing: "ease-out" })
      timer = setTimeout(() => press(n + 1), wait)
    }
    timer = setTimeout(() => press(0), 600)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="min-[480px]:scale-[1.42]">
        <NumberStepper
          label="Guests"
          description="Up to 8 people"
          min={1}
          max={8}
          defaultValue={5}
          repeat={repeat}
          surfaceColor={themed(surfaceColor, "#262626")}
          buttonColor={themed(buttonColor, "#393939")}
          textColor={themed(textColor, "#fafafa")}
        />
      </div>
    </div>
  )
}
