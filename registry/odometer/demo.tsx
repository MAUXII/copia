"use client"

import { useEffect, useRef, useState } from "react"
import { Odometer, type OdometerProps } from "./odometer"

type Controls = Pick<OdometerProps, "stagger" | "blur" | "color" | "prefixColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

const START = 94210
// A climb past 100,000, where a sixth wheel grows in; null is a wheel turned by hand.
const PLAN = [1480, 342, null, 2930, 415] as const

/** Climbs, and turns a wheel by hand, until you take over. */
export default function Demo({ stagger, blur, color, prefixColor }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(START)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    let release = () => {}
    const wait = (ms: number, fn: () => void) => (timer = setTimeout(fn, ms))

    // Drags the thousands up by two, like a thumb on the wheel.
    const byHand = (then: () => void) => {
      const el = root.current?.querySelector('[data-place="3"]')
      if (!el) return then()
      const box = el.getBoundingClientRect()
      const send = (type: string, y: number) =>
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99, clientX: box.x, clientY: y }))
      const from = box.y + box.height / 2
      send("pointerdown", from)
      release = () => send("pointercancel", from)
      const move = (i: number) => {
        const t = i / 32
        send("pointermove", from - box.height * 2 * t * t * (3 - 2 * t))
        if (i < 32) return wait(16, () => move(i + 1))
        release = () => {}
        send("pointerup", from - box.height * 2)
        wait(500, then)
      }
      wait(140, () => move(1))
    }

    const next = (n: number) => {
      const add = PLAN[n]
      if (add === undefined) {
        setValue(START)
        wait(1000, () => next(0))
      } else if (add === null) byHand(() => next(n + 1))
      else {
        setValue((v) => v + add)
        wait(900, () => next(n + 1))
      }
    }
    wait(700, () => next(0))
    return () => {
      clearTimeout(timer)
      release()
    }
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    // Capture: the demo lets go of the wheel before your own press reaches it.
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, { capture: true }))
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <Odometer
        className="text-[64px] min-[480px]:text-[104px]"
        prefix="$"
        label="Raised"
        editable
        value={value}
        onValueChange={setValue}
        max={999_999}
        stagger={stagger}
        blur={blur}
        color={themed(color, "#fafafa")}
        prefixColor={themed(prefixColor, "#a1a1a1")}
      />
    </div>
  )
}
