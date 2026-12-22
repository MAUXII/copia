"use client"

import { useEffect, useRef } from "react"
import { BellButton, type BellButtonHandle, type BellButtonProps } from "./bell-button"

/** The pickers need a colour to start from; left alone, the button keeps its light and dark pairs. */
const DEFAULTS = { activeColor: "#18181b", activeTextColor: "#ffffff" }

/** Subscribes, rings once more for a new arrival and mutes by itself, until you press, scroll or type. */
export default function Demo({ count = 1284, ...props }: Pick<BellButtonProps, "activeColor" | "activeTextColor" | "count">) {
  const root = useRef<HTMLDivElement>(null)
  const bell = useRef<BellButtonHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const press = () => el.querySelector("button")?.click()
    const steps: [number, () => void][] = [
      [1800, press],
      [2000, () => bell.current?.ring()],
      [1700, press],
    ]
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(() => {
        steps[step % steps.length][1]()
        step++
        next()
      }, steps[step % steps.length][0])
    }
    next()

    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (event: Event) => {
      if (event.isTrusted) clearTimeout(timer)
    }
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => el.removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  const own = (name: keyof typeof DEFAULTS) => (props[name] === DEFAULTS[name] ? undefined : props[name])
  const colors = { activeColor: own("activeColor"), activeTextColor: own("activeTextColor") }

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.85]">
        <BellButton {...colors} ref={bell} count={count} />
      </div>
    </div>
  )
}
