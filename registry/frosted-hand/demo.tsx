"use client"

import { useEffect, useState } from "react"
import { FrostedHand, type FrostedHandProps } from "./frosted-hand"

/** Seconds at which the hand presses and lets go, over and over until you take it. */
const PRESSES = [1.4, 2.5, 4.7, 5.6]

export default function Demo({
  glassColor,
  ...props
}: Pick<FrostedHandProps, "handColor" | "glassColor" | "frost" | "printFade" | "size">) {
  const [pressed, setPressed] = useState<boolean | undefined>(false)

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = PRESSES.map((at, i) => setTimeout(() => setPressed(i % 2 === 0), at * 1000))
      timers.push(setTimeout(play, 6400))
    }
    play()
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      timers.forEach(clearTimeout)
      setPressed(undefined)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      timers.forEach(clearTimeout)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div className="relative min-h-80 flex-1">
      <FrostedHand
        {...props}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        glassColor={glassColor?.toLowerCase() === "#f5f5f5" ? undefined : glassColor}
        pressed={pressed}
        className="absolute inset-0"
      />
    </div>
  )
}
