"use client"

import { ArrowUpFromLine } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { HoldButton, type HoldButtonProps } from "./hold-button"

type Controls = Pick<HoldButtonProps, "holdMs" | "surfaceColor" | "fillColor" | "fillTextColor" | "doneColor" | "checkColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

/** Taps, then holds to the end, by itself until you take over. */
export default function Demo({ holdMs = 1200, surfaceColor, fillColor, fillTextColor, doneColor, checkColor }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const send = (type: string) =>
      root.current?.querySelector("button")?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99 }))
    const wait = (ms: number, fn: () => void) => (timer = setTimeout(fn, ms))
    const loop = () => {
      send("pointerdown") // a tap: not enough
      wait(330, () => {
        send("pointerup")
        wait(720, () => {
          send("pointerdown") // and now all the way
          wait(holdMs + 2350, loop)
        })
      })
    }
    wait(700, loop)
    return () => {
      clearTimeout(timer)
      send("pointerup")
    }
  }, [touched, holdMs])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.3] min-[480px]:scale-[1.95]">
        <HoldButton
          icon={<ArrowUpFromLine />}
          doneLabel="Published"
          holdMs={holdMs}
          surfaceColor={themed(surfaceColor, "#262626")}
          fillColor={themed(fillColor, "#fafafa")}
          fillTextColor={themed(fillTextColor, "#0b0b0c")}
          doneColor={doneColor}
          checkColor={checkColor}
        >
          Hold to publish
        </HoldButton>
      </div>
    </div>
  )
}
