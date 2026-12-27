"use client"

import { useEffect, useRef, useState } from "react"
import { LightWarmth, type LightWarmthProps } from "./light-warmth"

const STEPS = [
  { open: "warmth", kelvin: 1350, brightness: 40, ms: 1100 },
  { open: "warmth", kelvin: 4200, brightness: 40, ms: 1100 },
  { open: "brightness", kelvin: 4200, brightness: 40, ms: 500 },
  { open: "brightness", kelvin: 4200, brightness: 86, ms: 1000 },
  { open: "warmth", kelvin: 4200, brightness: 86, ms: 500 },
  { open: "warmth", kelvin: 2300, brightness: 40, ms: 1100 },
] as const

export default function LightWarmthDemo(props: Partial<LightWarmthProps>) {
  const [value, setValue] = useState({ kelvin: 2300, brightness: 40, on: true })
  const [open, setOpen] = useState<"warmth" | "brightness">("warmth")
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let step = 0
    let start = 0
    let from = { kelvin: 2300, brightness: 40 }
    const run = (now: number) => {
      start ||= now
      const to = STEPS[step]
      const t = Math.min(1, (now - start) / to.ms)
      const k = t * t * (3 - 2 * t)
      setOpen(to.open)
      setValue({ kelvin: Math.round((from.kelvin + (to.kelvin - from.kelvin) * k) / 50) * 50, brightness: Math.round(from.brightness + (to.brightness - from.brightness) * k), on: true })
      if (now - start > to.ms + 200) {
        from = { kelvin: to.kelvin, brightness: to.brightness }
        step = (step + 1) % STEPS.length
        start = 0
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      stop()
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <LightWarmth label="Desk lamp" {...props} value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} className="max-w-[380px]" />
    </div>
  )
}
