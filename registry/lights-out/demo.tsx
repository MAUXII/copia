"use client"

import { useEffect, useState } from "react"
import { LightsOut, type LightsOutProps } from "./lights-out"

/** What the lamp does by itself, in seconds, until you touch it. */
const PLAY: { at: number; on: boolean; x: number }[] = [
  { at: 1.5, on: true, x: 0 },
  { at: 4.3, on: true, x: -0.85 },
  { at: 5.2, on: true, x: 0 },
  { at: 6.1, on: false, x: 0 },
]

export default function Demo(props: Pick<LightsOutProps, "lampColor" | "screenColor" | "furnitureColor" | "floorColor">) {
  const [on, setOn] = useState(false)
  const [x, setX] = useState(0)

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = PLAY.map((step) =>
        setTimeout(() => {
          setOn(step.on)
          setX(step.x)
        }, step.at * 1000),
      )
      timers.push(setTimeout(play, 6900))
    }
    play()
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => e.isTrusted && timers.forEach(clearTimeout)
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      timers.forEach(clearTimeout)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div className="grid min-h-80 flex-1 p-3">
      <LightsOut {...props} on={on} onChange={setOn} lampX={x} onLampXChange={setX} className="rounded-[28px]" />
    </div>
  )
}
