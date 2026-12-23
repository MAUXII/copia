"use client"

import { useEffect, useRef, useState } from "react"
import { SignalTuner, type SignalTunerProps } from "./signal-tuner"

type Beat = { until: number; from: number; to: number }

/** Dial moves of one round, in ms and MHz, after the switch goes on. */
const BEATS: Beat[] = [
  { until: 1000, from: 110, to: 110 },
  { until: 1750, from: 110, to: 148 },
  { until: 2250, from: 148, to: 148 },
  { until: 3450, from: 148, to: 78 },
  { until: 4100, from: 78, to: 78 },
  { until: 4900, from: 78, to: 110 },
]
const ROUND = 6600

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Switches itself on and sweeps the dial, until someone presses, types or scrolls. */
export default function Demo(props: Partial<Pick<SignalTunerProps, "caseColor" | "trimColor" | "dialColor" | "pointerColor" | "traceColor">>) {
  const [mhz, setMhz] = useState(110)
  const [on, setOn] = useState(false)
  const stopped = useRef(false)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let raf = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = (now - start) % ROUND
      setOn(t > 500 && t < 5900)
      const at = t - 500
      const i = BEATS.findIndex((b) => at < b.until)
      if (i >= 0 && at > 0) {
        const { from, to, until } = BEATS[i]
        const since = i ? BEATS[i - 1].until : 0
        setMhz(from + (to - from) * ease((at - since) / (until - since)))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const stop = (e: Event) => {
      if (!e.isTrusted || stopped.current) return
      stopped.current = true
      cancelAnimationFrame(raf)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, stop, { passive: true, capture: true })
    return () => {
      cancelAnimationFrame(raf)
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-4">
      <SignalTuner {...props} className="max-w-[min(42rem,calc((100svh-2rem)*1.4))]" value={mhz} onValueChange={setMhz} on={on} onPowerChange={setOn} />
    </div>
  )
}
