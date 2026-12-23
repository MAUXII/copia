"use client"

import { useEffect, useRef } from "react"
import { SwipeDeck, type SwipeDeckHandle, type SwipeDeckProps } from "./swipe-deck"

const image = (name: string) => `/demo/swipe-deck/${name}.webp`
const TRIPS = [
  { id: "aurora", title: "Aurora cabin", value: "$140", meta: "Finnmark · 3 nights", image: image("northern-lights") },
  { id: "cove", title: "Red cliff cove", value: "$95", meta: "Algarve · 5 nights", image: image("coastal-ruins") },
  { id: "cactus", title: "Cactus camp", value: "$60", meta: "Sonora · 2 nights", image: image("night-desert") },
  { id: "loft", title: "42nd floor loft", value: "$210", meta: "Midtown · 2 nights", image: image("twilight-city") },
  { id: "fuji", title: "Blossom inn", value: "$120", meta: "Lake Kawaguchi · 4 nights", image: image("fuji") },
]

const SCALE = 0.84

/** Throws one right and one left, then brings the last one back, until you take over. */
export default function Demo({
  threshold = 110,
  cardColor,
  textColor,
  leftColor,
  leftTextColor,
  ...props
}: Pick<SwipeDeckProps, "threshold" | "cardColor" | "textColor" | "rightColor" | "rightTextColor" | "leftColor" | "leftTextColor">) {
  const root = useRef<HTMLDivElement>(null)
  const deck = useRef<SwipeDeckHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const at = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id)
        fn()
      }, ms)
      timers.add(id)
    }
    let held: Element | null = null
    let from = { x: 0, y: 0 }
    const fire = (type: string, dx: number, dy: number) =>
      held?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99, clientX: from.x + dx, clientY: from.y + dy }))
    const pull = (start: number, dir: 1 | -1) => {
      at(start, () => {
        held = el.querySelector("[data-top]")
        if (!held) return
        const r = held.getBoundingClientRect()
        from = { x: r.left + r.width / 2, y: r.top + r.height / 4 }
        fire("pointerdown", 0, 0)
      })
      for (let i = 1; i <= 38; i++) {
        const p = i / 38
        const e = p * p * (3 - 2 * p)
        at(start + i * 16, () => fire("pointermove", dir * (threshold + 24) * SCALE * e, -14 * e))
      }
      at(start + 760, () => fire("pointerup", 0, 0))
    }
    const play = () => {
      pull(0, 1)
      pull(1500, -1)
      at(3150, () => deck.current?.undo())
      at(4500, play)
    }
    at(700, play)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      timers.clear()
      if (e) fire("pointercancel", 0, 0)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [threshold])

  // The viewer always passes the picker's value; its untouched default means "follow the theme".
  const pick = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

  return (
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden">
      {/* The negative margin gives back the height the scale leaves empty. */}
      <div className="-my-8 -translate-y-2" style={{ scale: SCALE }}>
        <SwipeDeck
          {...props}
          threshold={threshold}
          ref={deck}
          items={TRIPS}
          label="Places to stay"
          cardColor={pick(cardColor, "#262626")}
          textColor={pick(textColor, "#fafafa")}
          leftColor={pick(leftColor, "#fafafa")}
          leftTextColor={pick(leftTextColor, "#0a0a0a")}
        />
      </div>
    </div>
  )
}
