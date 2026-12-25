"use client"

import { useEffect, useRef, useState } from "react"
import { LiquidCursor, type LiquidCursorHandle, type LiquidCursorProps, type LiquidPerson } from "./liquid-cursor"

type Beat = [x: number, y: number, ms: number, message?: string]
/** Three people on a made-up poster. Each list is a loop of places, and how long the way there takes. */
const SCRIPT: Record<string, Beat[]> = {
  Noor: [[0.2, 0.3, 0], [0.4, 0.5, 900], [0.4, 0.5, 500], [0.5, 0.62, 700], [0.52, 0.6, 1700, "Bigger date?"], [0.7, 0.24, 1000], [0.7, 0.24, 700], [0.2, 0.3, 1100]],
  Teo: [[0.8, 0.66, 0], [0.66, 0.4, 1100], [0.52, 0.72, 900], [0.49, 0.665, 1500], [0.28, 0.74, 1000, "On it"], [0.3, 0.7, 900, "On it"], [0.8, 0.66, 1200]],
  Isla: [[0.14, 0.72, 0], [0.22, 0.56, 1300], [0.3, 0.2, 1200], [0.62, 0.16, 1100], [0.8, 0.42, 1300], [0.5, 0.8, 1200], [0.14, 0.72, 1200]],
}
const COLORS: Record<string, string> = { Noor: "#ff4f87", Teo: "#2f7bff", Isla: "#ff8a1f" }

function follow(name: string, now: number): LiquidPerson {
  const beats = SCRIPT[name]
  let t = now % beats.reduce((n, b) => n + b[2], 0)
  let from = beats[0]
  for (const beat of beats.slice(1)) {
    if (t < beat[2]) {
      const k = t / beat[2]
      const e = k * k * k * (k * (k * 6 - 15) + 10)
      return { id: name, name, color: COLORS[name], x: from[0] + (beat[0] - from[0]) * e, y: from[1] + (beat[1] - from[1]) * e, message: beat[3] }
    }
    t -= beat[2]
    from = beat
  }
  return { id: name, name, color: COLORS[name], x: from[0], y: from[1] }
}

export default function Demo({ color = "#7a5cff", ...props }: Pick<LiquidCursorProps, "lag" | "goo"> & { color?: string }) {
  const cursors = useRef<LiquidCursorHandle>(null)
  const [people, setPeople] = useState<LiquidPerson[]>(() => Object.keys(SCRIPT).map((n) => follow(n, 0)))
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const start = performance.now()
    // Places arrive about thirty times a second, as they would from a server.
    const timer = setInterval(() => document.hidden || setPeople(Object.keys(SCRIPT).map((n) => follow(n, performance.now() - start))), 33)
    const drops = setInterval(() => cursors.current?.splash("Isla"), 3100)
    return () => {
      clearInterval(timer)
      clearInterval(drops)
    }
  }, [])
  return (
    <div className="relative min-h-80 flex-1">
      <LiquidCursor ref={cursors} {...props} people={people} me={{ name: "You", color }} className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1.2px)] bg-size-[20px_20px] text-[13px] min-[700px]:text-[17px]">
        <div className="absolute inset-0 grid place-items-center [@media(min-height:520px)]:pb-20">
          <div className="relative flex aspect-4/5 h-[78%] max-h-[34em] flex-col justify-between bg-background p-[1.3em] shadow-[0_0_0_1px_var(--border)] max-[519px]:h-auto max-[519px]:w-[72%] [@media(max-height:519px)]:aspect-7/5">
            <p className="flex justify-between font-medium">
              <span>Night Pool</span>
              <span>No. 7</span>
            </p>
            <svg aria-hidden viewBox="0 0 100 60" className="min-h-0 w-full flex-1 py-[.6em]" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round">
              {[12, 24, 36, 48].map((y, i) => (
                <path key={y} d={`M4 ${y}q7.7-9 15.3 0t15.3 0 15.3 0 15.3 0 15.3 0 15.3 0`} opacity={1 - i * 0.2} />
              ))}
            </svg>
            <p className="text-[2.1em] leading-[.98] font-semibold tracking-[-.05em]">
              Swim until
              <br />
              the lights go
            </p>
            <p className="mt-[.7em] flex justify-between text-muted-foreground">
              <span>Friday, 9 pm</span>
              <span className="max-[519px]:hidden">Lane 4</span>
            </p>
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-[1em] text-center text-[.8em] text-muted-foreground max-[699px]:hidden [@media(min-height:520px)]:bottom-24">Press / to say something</p>
      </LiquidCursor>
    </div>
  )
}
