"use client"

import { useEffect, useRef } from "react"
import { SwipeDeck, type SwipeDeckHandle, type SwipeDeckProps } from "./swipe-deck"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  dunes: "/uUVQCwBsWdQDMssXv1TRvYKnXgS.jpg",
  ice: "/2ssWTSVklAEc98frZUQhgtGHx7s.jpg",
  glacier: "/iEp8R4AwftEmn7otXT8tuWOvi1Y.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  beach: "/9XdfaXHL22kE7XjCxEiqqdp8kmF.jpg",
  office: "/kigFtODI9H1j6hSnZsNNcpu9TDU.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const image = (name: string) => still(name)
const TRIPS = [
  { id: "glacier", title: "Glacier cabin", value: "$140", meta: "Finnmark · 3 nights", image: image("ice") },
  { id: "cove", title: "Black rock cove", value: "$95", meta: "Algarve · 5 nights", image: image("beach") },
  { id: "dunes", title: "Dune camp", value: "$60", meta: "Erg Chebbi · 2 nights", image: image("dunes") },
  { id: "loft", title: "42nd floor loft", value: "$210", meta: "Midtown · 2 nights", image: image("office") },
  { id: "keys", title: "The red lobby", value: "$120", meta: "Görlitz · 4 nights", image: image("keys") },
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
