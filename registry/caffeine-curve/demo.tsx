"use client"

import { useEffect, useState } from "react"
import { CaffeineCurve, type CaffeineCup, type CaffeineCurveProps } from "./caffeine-curve"

const DAY: CaffeineCup[] = [
  { id: "a", time: 480, mg: 95 },
  { id: "b", time: 660, mg: 95 },
  { id: "c", time: 930, mg: 95 },
]
/** Where the last cup goes, how long the trip takes, and how long it stays, in ms. */
const TRIP = [
  [1235, 1500, 350],
  [740, 1500, 700],
  [930, 1000, 1300],
]

/** Drags the last cup of the day around until you take over. */
export default function Demo(props: Pick<CaffeineCurveProps, "halfLife" | "limit" | "gap" | "color" | "warnColor" | "textColor">) {
  const [cups, setCups] = useState(DAY)
  const [selected, setSelected] = useState<CaffeineCup["id"] | null>("c")
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let frame = 0
    let start = performance.now() + 700
    let leg = 0
    let from = DAY[2].time
    const step = (now: number) => {
      const [to, trip, stay] = TRIP[leg]
      const t = Math.min(1, Math.max(0, (now - start) / trip))
      const time = Math.round((from + (to - from) * (t * t * (3 - 2 * t))) / 5) * 5
      setCups((c) => (c[2].time === time ? c : [c[0], c[1], { ...c[2], time }]))
      if (now - start > trip + stay) {
        from = to
        start = now
        leg = (leg + 1) % TRIP.length
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [own])
  const take = (e: { nativeEvent: Event }) => e.nativeEvent.isTrusted && setOwn(true)
  return (
    <div className="flex min-h-80 flex-1" onPointerDownCapture={take} onKeyDownCapture={take}>
      <CaffeineCurve
        {...props}
        textColor={props.textColor === "#000000" ? undefined : props.textColor}
        cups={cups}
        onCupsChange={setCups}
        selected={selected}
        onSelectedChange={setSelected}
        className="flex-1 max-[420px]:text-[12px] min-[1100px]:text-[21px] [@media(max-height:400px)]:text-[11px] [@media(min-height:520px)]:pb-24"
      />
    </div>
  )
}
