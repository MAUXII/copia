"use client"

import { useEffect, useRef, useState } from "react"
import { WeightWave, type WeightWaveHandle, type WeightWaveProps } from "./weight-wave"

const PRESSES = [0.12, 0.88, 0.5]

/** Sends a ripple every so often until you press the line yourself. */
export default function Demo({
  color,
  ...props
}: Pick<WeightWaveProps, "light" | "bold" | "spread" | "sweep" | "ripple" | "color">) {
  const wave = useRef<WeightWaveHandle>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let n = 0
    const timer = setInterval(() => wave.current?.ripple(PRESSES[n++ % PRESSES.length]), 1700)
    return () => clearInterval(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <WeightWave
        {...props}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        color={color?.toLowerCase() === "#fafafa" ? undefined : color}
        ref={wave}
        text="Lean on me"
        className="text-[min(88px,17vw)] tracking-[-0.045em]"
      />
    </div>
  )
}
