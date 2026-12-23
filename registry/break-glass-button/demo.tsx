"use client"

import { useEffect, useRef } from "react"
import { BreakGlassButton, type BreakGlassButtonHandle, type BreakGlassButtonProps } from "./break-glass-button"

/** The picker's starting colour. Leaving it untouched keeps the original reds. */
const DEFAULT_BUTTON = "#e7000b"

type DemoProps = Pick<BreakGlassButtonProps, "taps" | "liveFor" | "buttonColor" | "glassColor">

/** Breaks the glass and presses the button by itself, until you press, type or scroll. */
export default function Demo({ taps = 3, buttonColor, ...props }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<BreakGlassButtonHandle>(null)
  const playing = useRef(false)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    const spots = [[0.3, 0.42], [0.7, 0.6], [0.48, 0.46]]
    // [wait before, what to do]
    const steps: [number, () => void][] = [
      ...Array.from({ length: taps }, (_, i): [number, () => void] => {
        const [x, y] = spots[i % spots.length]
        return [450, () => button.current?.tap(x, y)]
      }),
      [950, () => button.current?.press()],
      [1500, () => button.current?.reset()],
      [350, () => {}],
    ]
    let i = 0
    const next = () => {
      const [ms, act] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        act()
        next()
      }, ms)
    }
    playing.current = true
    button.current?.reset()
    next()
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      playing.current = false
      window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      playing.current = false
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [taps])

  return (
    // Clips the glass that falls past the bottom, so it never makes the page scroll.
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden p-6">
      {/* Shrinks on very short screens, such as the preview recorder's. */}
      <div className="w-full max-w-[352px] [@media(max-height:400px)]:h-[262px] [@media(max-height:400px)]:w-[282px]">
        <div className="w-full origin-top-left [@media(max-height:400px)]:w-[352px] [@media(max-height:400px)]:scale-80">
          <BreakGlassButton
            {...props}
            ref={button}
            taps={taps}
            title="Pause all payments"
            description="Stops every charge in all regions until someone turns it back on."
            label="Pause payments"
            runningLabel="Pausing"
            doneLabel="Payments paused"
            onAction={() => new Promise((done) => setTimeout(done, playing.current ? 800 : 1300))}
            buttonColor={buttonColor?.toLowerCase() === DEFAULT_BUTTON ? undefined : buttonColor}
          />
        </div>
      </div>
    </div>
  )
}
