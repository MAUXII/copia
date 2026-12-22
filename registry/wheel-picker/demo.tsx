"use client"

import { useEffect, useRef } from "react"
import { WheelPicker, type WheelPickerHandle, type WheelPickerProps } from "./wheel-picker"

/** The picker's starting colour. Leaving it untouched keeps the theme's own text colour. */
const DEFAULT_SELECTED = "#18181b"

const START = { hour: "10", minute: "41", period: "am" }

/** [column, options to spin]. The first takes 11:41 AM past noon, so all three wheels turn; the last is back at the start. */
const FLICKS: [string, number][] = [
  ["minute", 27],
  ["hour", 7],
  ["minute", -23],
  ["hour", -7],
  ["minute", -4],
]

/** Flicks the wheels by itself, until you press, type or scroll. */
export default function Demo({ selectedColor, ...props }: Pick<WheelPickerProps, "linked" | "showLabels" | "itemHeight" | "selectedColor">) {
  const picker = useRef<WheelPickerHandle>(null)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let i = 0
    const flick = () => {
      const [column, by] = FLICKS[i++ % FLICKS.length]
      picker.current?.spin(column, by)
      timer = window.setTimeout(flick, 1450)
    }
    let timer = window.setTimeout(flick, 1300)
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
    <div className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:py-0">
      <WheelPicker
        linked
        {...props}
        ref={picker}
        defaultValue={START}
        selectedColor={selectedColor?.toLowerCase() === DEFAULT_SELECTED ? undefined : selectedColor}
      />
    </div>
  )
}
