"use client"

import { useEffect, useRef } from "react"
import { CradleText, type CradleTextHandle, type CradleTextProps } from "./cradle-text"

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const TEXT = "#18181b"
const LINE = "#d4d4d8"

/** Knocks itself from both ends until you press, type or scroll. Grab a letter, or sweep the cursor through them. */
export default function Demo({
  textColor,
  lineColor,
  ...props
}: Pick<CradleTextProps, "bounce" | "lift" | "textColor" | "lineColor">) {
  const cradle = useRef<CradleTextHandle>(null)

  useEffect(() => {
    let turn = 0
    // The intro makes the first knock; these answer it from the other end.
    const timer = window.setInterval(() => {
      if (!document.hidden) cradle.current?.knock(turn++ % 2 ? "start" : "end")
    }, 2900)
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearInterval(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearInterval(timer)
      for (const type of events) removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-2">
      <CradleText
        {...props}
        ref={cradle}
        text="Pendulum"
        size="clamp(2rem, 14cqi, 6rem)"
        textColor={textColor?.toLowerCase() === TEXT ? undefined : textColor}
        lineColor={lineColor?.toLowerCase() === LINE ? undefined : lineColor}
      />
    </div>
  )
}
