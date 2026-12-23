"use client"

import { useEffect, useRef } from "react"
import { TimezonePlanner, type PlannerPerson, type TimezonePlannerProps } from "./timezone-planner"

/** The picker's starting colour. Leaving it untouched keeps the light and dark pair. */
const DEFAULT_WORK = "#00bc7d"

const PEOPLE: PlannerPerson[] = [
  { id: "ines", name: "Inês", city: "Lisbon", timeZone: "Europe/Lisbon" },
  { id: "caio", name: "Caio", city: "São Paulo", timeZone: "America/Sao_Paulo" },
  { id: "june", name: "June", city: "New York", timeZone: "America/New_York" },
]

const LENGTH = 90

/** Where the puck starts, then [hour to drag to, ms the drag takes, ms to rest after]. */
const FROM = 7
const STEPS: [number, number, number][] = [
  [15, 1150, 750],
  [20.5, 700, 350],
  [15.5, 650, 700],
  [FROM, 900, 350],
]

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Drags the puck by itself, until you press, type or scroll. */
export default function Demo({
  workColor,
  ...props
}: Pick<TimezonePlannerProps, "workColor" | "nowColor" | "showNow" | "hour12" | "showNight" | "showStatus" | "resizable">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = root.current?.querySelector<HTMLElement>("[data-track]")
    if (!track || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let frame = 0
    let held = false
    let i = 0
    // The middle of the puck, so it is held where a hand would take it.
    const send = (type: string, hour: number) => {
      const box = track.getBoundingClientRect()
      track.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 9001,
          clientX: box.left + (box.width * (hour + LENGTH / 120)) / 24,
          clientY: box.top + box.height / 2,
        }),
      )
    }
    let hour = FROM
    const drag = () => {
      const [to, ms, rest] = STEPS[i++ % STEPS.length]
      const from = hour
      const began = performance.now()
      held = true
      send("pointerdown", from)
      const move = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - began) / ms))
        hour = from + (to - from) * ease(t)
        send("pointermove", hour)
        if (t < 1) {
          frame = requestAnimationFrame(move)
          return
        }
        held = false
        send("pointerup", hour)
        timer = window.setTimeout(drag, rest)
      }
      frame = requestAnimationFrame(move)
    }
    timer = window.setTimeout(drag, 1000)
    const halt = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      if (held) send("pointerup", hour)
      held = false
    }
    const stop = (e: Event) => {
      if (e.isTrusted) halt()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      halt()
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6 [@media(max-height:400px)]:py-0">
      <TimezonePlanner
        {...props}
        people={PEOPLE}
        defaultStart={FROM * 60}
        defaultDuration={LENGTH}
        workColor={workColor?.toLowerCase() === DEFAULT_WORK ? undefined : workColor}
      />
    </div>
  )
}
