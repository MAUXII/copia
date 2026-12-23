"use client"

import { useEffect, useRef } from "react"
import { KeycapPress, type KeycapPressProps } from "./keycap-press"

/** The pickers need a colour to start from; left alone, the key keeps its light and dark pairs. */
const DEFAULTS = { keyColor: "#535353", inkColor: "#ffffff" }

/** Types the message, sends it and starts over by itself, until you press, scroll or type. */
export default function Demo(props: Pick<KeycapPressProps, "keyColor" | "inkColor" | "sentColor" | "sentInkColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Three words, send, look at it, start over.
    const waits = [700, 620, 620, 760, 1500]
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(() => {
        el.querySelector("button")?.click()
        step++
        next()
      }, waits[step % waits.length])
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

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.18]">
        <KeycapPress {...props} words={["See", "you", "Friday"]} keyColor={own("keyColor")} inkColor={own("inkColor")} />
      </div>
    </div>
  )
}
