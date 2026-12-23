"use client"

import { useEffect, useState } from "react"
import { TearSplit, type TearSplitProps } from "./tear-split"

const mesh = (light: string, main: string, deep: string, turn: string) =>
  `radial-gradient(70% 70% at ${turn}, ${light} 0, transparent 70%), radial-gradient(75% 75% at 88% 96%, ${deep} 0, transparent 72%), ${main}`

const PEOPLE: TearSplitProps["people"] = [
  { name: "You", avatar: mesh("#ffe9a8", "#ff9a3d", "#ff4f5e", "24% 12%") },
  { name: "Theo", avatar: mesh("#b9ffe4", "#25c6a1", "#1470ff", "70% 8%") },
]

/** Tears itself in two and joins again, until you press, type or scroll. */
export default function Demo(props: Pick<TearSplitProps, "total" | "share" | "paperColor" | "inkColor">) {
  const [split, setSplit] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const flip = (next: boolean) => {
      setSplit(next)
      timer = setTimeout(() => flip(!next), next ? 3300 : 1700)
    }
    timer = setTimeout(() => flip(true), 1300)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-clip p-6">
      <div className="scale-[1.12]">
        <TearSplit
          {...props}
          total={props.total ?? 64.8}
          people={PEOPLE}
          title="Noor Ramen"
          note="Lunch for two"
          time="13:20"
          split={split}
          onSplitChange={setSplit}
        />
      </div>
    </div>
  )
}
