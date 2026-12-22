"use client"

import { useEffect, useRef } from "react"
import { SlideToConfirm, type SlideToConfirmProps } from "./slide-to-confirm"

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = {
  inkColor: "#0a0a0a",
  inkTextColor: "#ffffff",
  successColor: "#009966",
  failedColor: "#e7000b",
  thumbColor: "#ffffff",
  arrowColor: "#0a0a0a",
}
type Colours = Pick<SlideToConfirmProps, keyof typeof DEFAULTS>

/** An id no real pointer has, so the reader's cursor cannot disturb the slide. */
const POINTER = 4242
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Slides itself, and every other payment is declined, until you press, type or scroll. */
export default function Demo(props: Colours) {
  const root = useRef<HTMLDivElement>(null)
  const tries = useRef(0)

  const pay = () =>
    new Promise((resolve, reject) => setTimeout(tries.current++ % 2 === 0 ? resolve : reject, 1200))

  useEffect(() => {
    const el = root.current
    const thumb = el?.querySelector("button")
    if (!el || !thumb) return
    let timer = 0
    let frame = 0
    let holding = false
    let waited = false
    const send = (type: string, x: number) =>
      thumb.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: POINTER, button: 0, clientX: x }))

    const slide = () => {
      // Still busy or done from the last round.
      if (thumb.getAttribute("aria-disabled") === "true") {
        waited = true
        timer = window.setTimeout(slide, 100)
        return
      }
      if (waited) {
        // Free again, but the thumb is still on its way home.
        waited = false
        timer = window.setTimeout(slide, 1000)
        return
      }
      const track = thumb.parentElement
      if (!track) return
      // The room left for the thumb, in screen px: the demo is scaled.
      const scale = track.getBoundingClientRect().width / track.offsetWidth
      const travel = (track.offsetWidth - thumb.offsetWidth - thumb.offsetLeft * 2) * scale
      const begin = performance.now()
      holding = true
      send("pointerdown", 0)
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - begin) / 800)
        send("pointermove", easeInOut(t) * travel)
        if (t < 1) {
          frame = requestAnimationFrame(step)
          return
        }
        holding = false
        send("pointerup", travel)
        timer = window.setTimeout(slide, 300)
      }
      frame = requestAnimationFrame(step)
    }
    timer = window.setTimeout(slide, 1200)

    const halt = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      if (holding) send("pointercancel", 0)
      holding = false
    }
    const stop = (e: Event) => {
      if (e.isTrusted) halt()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      halt()
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const colours: Colours = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="w-[320px] scale-[1.35] max-[480px]:scale-100">
        <SlideToConfirm
          {...colours}
          label="Slide to pay $48.00"
          confirmingLabel="Paying"
          doneLabel="Paid"
          failedLabel="Card declined, try again"
          onConfirm={pay}
          resetAfter={1200}
        />
      </div>
    </div>
  )
}
