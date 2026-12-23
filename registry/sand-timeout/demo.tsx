"use client"

import { useEffect, useRef } from "react"
import { SandTimeout, type SandTimeoutProps } from "./sand-timeout"

/** Presses its own button when two thirds have crumbled, until you take over. */
export default function Demo({ duration = 6, paused, color, surfaceColor }: Pick<SandTimeoutProps, "duration" | "paused" | "color" | "surfaceColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (paused) return
    const round = duration * 640
    let timer = setTimeout(function press() {
      root.current?.querySelector("button")?.click()
      timer = setTimeout(press, round + 1400) // the climb home takes about 1.4 s, then the clock starts again
    }, round)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [duration, paused])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <SandTimeout
        duration={duration}
        paused={paused}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        color={color?.toLowerCase() === "#fafafa" ? undefined : color}
        surfaceColor={surfaceColor?.toLowerCase() === "#262626" ? undefined : surfaceColor}
      />
    </div>
  )
}
