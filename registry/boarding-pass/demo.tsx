"use client"

import { useEffect, useRef, useState } from "react"
import { BoardingPass, type BoardingPassProps, type Flight } from "./boarding-pass"

const issued: Flight = {
  airline: "Northwind",
  number: "NW 214",
  from: { code: "LIS", time: "10:40" },
  to: { code: "CPH", time: "15:05" },
  gate: "B12",
  boards: "10:05",
  seat: "14A",
  status: "on-time",
}

const moved: Flight = { ...issued, gate: "B31", status: "gate-change" }

const updates: Flight[] = [
  issued,
  moved,
  { ...moved, status: "boarding" },
  { ...moved, gate: "C07" },
]

/** The pickers need a colour to start from; left alone, each one keeps its light and dark pair. */
const DEFAULTS = {
  paperColor: "#f5f5f5",
  inkColor: "#0a0a0a",
  changedColor: "#f54900",
  onTimeColor: "#007a55",
  delayedColor: "#c10007",
  boardingColor: "#0069a8",
}
type Colors = Pick<BoardingPassProps, keyof typeof DEFAULTS>

/** The airline sends an update every 1.5 s, until you press, scroll or type. */
export default function Demo(props: Colors) {
  const root = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const el = root.current
    if (!el) return
    let id = 0
    const next = () => {
      setStep((s) => (s + 1) % updates.length)
      id = window.setTimeout(next, 1500)
    }
    id = window.setTimeout(next, 700)
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(id)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(id)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const colors: Colors = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colors[key] = props[key]
  }

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* A little smaller on very short screens, such as the preview recorder's. */}
      <div className="w-full max-w-[360px] [@media(max-height:400px)]:scale-[0.9]">
        <BoardingPass {...colors} flight={updates[step]} />
      </div>
    </div>
  )
}
