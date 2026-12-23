"use client"

import { useEffect, useState } from "react"
import { PlayfulIcons, type PlayfulIconName, type PlayfulIconsProps } from "./playful-icons"

type Controls = Pick<PlayfulIconsProps, "radius" | "duration"> & Partial<Record<PlayfulIconName, string>>

/** Every tile tells its joke by itself until you take over. */
export default function Demo({ radius, duration, ...colors }: Controls) {
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-hidden p-4">
      <PlayfulIcons radius={radius} duration={duration} colors={colors} playing={!touched} tile={95} className="[@media(min-width:520px)_and_(min-height:480px)]:scale-140" />
    </div>
  )
}
