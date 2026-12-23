"use client"

import { useEffect, useRef } from "react"
import { LocationPicker, type LocationPickerProps } from "./location-picker"

/** One loop of drags, in px. They add up to zero, so the map never wanders off. */
const DRAGS = [
  [-128, 66],
  [36, -118],
  [92, 52],
]
const POINTER = 7001
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

// The viewer always passes the picker's value; its untouched default means "follow the theme".
const own = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

type DemoProps = Pick<LocationPickerProps, "zoom" | "showConfirm" | "accentColor" | "pinColor" | "parkColor" | "waterColor" | "confirmedColor">

/** A finger drags the map under the pin by itself until you press, type or scroll. */
export default function Demo({ zoom = 0.8, showConfirm = false, accentColor, pinColor, parkColor, waterColor, confirmedColor }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const finger = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const map = root.current?.querySelector("button")
    const dot = finger.current
    if (!map || !dot) return
    let stopped = false
    let frame = 0
    let held = false
    let at = { x: 0, y: 0 }

    // `at` is measured from the middle of the map in the piece's own px, so it also holds inside a scaled card.
    const send = (type: string) => {
      const box = map.getBoundingClientRect()
      const k = box.width / map.offsetWidth
      dot.style.translate = `${at.x}px ${at.y}px`
      map.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: POINTER,
          clientX: box.left + box.width / 2 + at.x * k,
          clientY: box.top + box.height / 2 + at.y * k,
        }),
      )
    }
    const show = (on: boolean) => {
      dot.style.opacity = on ? "1" : "0"
      dot.style.scale = on ? "1" : "1.5"
    }
    const drag = (dx: number, dy: number, ms: number) =>
      new Promise<void>((done) => {
        const from = { x: -dx / 2 + 44, y: -dy / 2 + 34 }
        at = from
        send("pointerdown")
        held = true
        show(true)
        let start = 0
        const step = (now: number) => {
          start ||= now
          const t = Math.min(1, (now - start) / ms)
          at = { x: from.x + dx * ease(t), y: from.y + dy * ease(t) }
          send("pointermove")
          if (t < 1) frame = requestAnimationFrame(step)
          else done()
        }
        frame = requestAnimationFrame(step)
      })
    const release = () => {
      if (held) send("pointerup")
      held = false
      show(false)
    }

    const stop = (e: Event) => {
      if (!e.isTrusted || stopped) return
      stopped = true
      cancelAnimationFrame(frame)
      release()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    ;(async () => {
      await wait(700)
      for (let i = 0; !stopped; i = (i + 1) % DRAGS.length) {
        await drag(DRAGS[i][0], DRAGS[i][1], 780)
        if (stopped) return
        release()
        await wait(1500)
      }
    })()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      events.forEach((name) => removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div ref={root} className="relative w-[400px]">
        <LocationPicker
          zoom={zoom}
          mapHeight={196}
          showConfirm={showConfirm}
          accentColor={accentColor}
          pinColor={own(pinColor, "#18181b")}
          parkColor={own(parkColor, "#a4f4cf")}
          waterColor={own(waterColor, "#b8e6fe")}
          confirmedColor={own(confirmedColor, "#009966")}
          className="max-w-none rounded-[28px] border-0 bg-[color-mix(in_oklab,var(--muted),var(--foreground)_4%)] dark:bg-muted [&_[aria-live]_p:first-child]:text-base [&_[aria-live]_p:first-child]:tracking-tight [&_button[aria-label^=Pickup]]:rounded-[20px]"
        />
        <span
          ref={finger}
          aria-hidden
          className="pointer-events-none absolute top-[92px] left-[186px] size-7 rounded-full bg-white/70 opacity-0 shadow-[0_2px_8px_rgb(0_0_0/0.3)] ring-1 ring-black/10 transition-[opacity,scale] duration-200"
        />
      </div>
    </div>
  )
}
