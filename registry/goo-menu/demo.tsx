"use client"

import { useEffect, useRef } from "react"
import { Bookmark, Link2, Music, Pencil } from "lucide-react"
import { GooMenu, type GooMenuProps } from "./goo-menu"

const ACTIONS = [
  { label: "Write", icon: <Pencil />, message: "Note started" },
  { label: "Save", icon: <Bookmark />, message: "Saved for later" },
  { label: "Music", icon: <Music />, message: "Track added" },
  { label: "Link", icon: <Link2 />, message: "Link copied" },
]

const PULL = 55

/** Pours out, pulls on a bubble and picks one by itself, until you take over. */
export default function Demo({ color, iconColor, direction = "up", radius }: Pick<GooMenuProps, "color" | "iconColor" | "direction" | "radius">) {
  const root = useRef<HTMLDivElement>(null)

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
    const buttons = () => [...el.querySelectorAll("button")] // the + first, then the bubbles
    let from = { x: 0, y: 0 }
    const fire = (type: string, i: number, k = 0) => {
      const b = buttons()[i]
      const r = b.getBoundingClientRect()
      if (type === "pointerdown") from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      b.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 99, clientX: from.x + k * PULL, clientY: from.y - k * PULL * 0.4 }),
      )
    }
    const play = (round: number) => {
      at(0, () => buttons()[0].click())
      // Pull the last bubble away and let it wobble home.
      at(1000, () => fire("pointerdown", 4))
      for (let i = 1; i <= 24; i++) at(1000 + i * 16, () => fire("pointermove", 4, 2 * (i / 24)))
      at(1520, () => fire("pointerup", 4, 2))
      at(2500, () => buttons()[[2, 3, 1][round % 3]].click())
      at(6200, () => play(round + 1))
    }
    at(600, () => play(0))
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      timers.clear()
      if (e) fire("pointerup", 4)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [])

  // Room on the side the bubbles pour out to.
  const shift = { up: "translate-y-14", down: "-translate-y-14", left: "translate-x-14", right: "-translate-x-14" }[direction]

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className={shift}>
        <GooMenu
          actions={ACTIONS}
          label="Add something"
          direction={direction}
          radius={radius}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          color={color?.toLowerCase() === "#2c2c2c" ? undefined : color}
          iconColor={iconColor?.toLowerCase() === "#fafafa" ? undefined : iconColor}
        />
      </div>
    </div>
  )
}
