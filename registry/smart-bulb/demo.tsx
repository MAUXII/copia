"use client"

import { useEffect, useState } from "react"
import { SmartBulb, type SmartBulbProps } from "./smart-bulb"

/** Seconds at which it does something by itself, until you touch it. */
const IN = 0.7
const COOLING = [4.3, 5.3]
const DIMMING = [5.4, 6]
const OUT = 6.6
const LOOP = 8.4

const ease = (t: number, [from, to]: number[]) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return k * k * (3 - 2 * k)
}

export default function Demo({ lineColor, ...props }: Pick<SmartBulbProps, "lineColor" | "warmColor" | "coolColor">) {
  const [on, setOn] = useState(false)
  const [kelvin, setKelvin] = useState(2800)
  const [brightness, setBrightness] = useState(100)

  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const play = (now: number) => {
      const t = Math.max(0, (now - start) / 1000) % LOOP
      setOn(t > IN && t < OUT)
      if (t < IN) {
        setKelvin(2800)
        setBrightness(100)
      } else if (t < OUT) {
        setKelvin(Math.round((2800 + 3600 * ease(t, COOLING)) / 50) * 50)
        setBrightness(Math.round(100 - 55 * ease(t, DIMMING)))
      }
      raf = requestAnimationFrame(play)
    }
    raf = requestAnimationFrame(play)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => e.isTrusted && cancelAnimationFrame(raf)
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      cancelAnimationFrame(raf)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-hidden px-6 pt-6 pb-3">
      <SmartBulb
        {...props}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        lineColor={lineColor?.toLowerCase() === "#808080" ? undefined : lineColor}
        on={on}
        onChange={setOn}
        kelvin={kelvin}
        onKelvinChange={setKelvin}
        brightness={brightness}
        onBrightnessChange={setBrightness}
      />
    </div>
  )
}
