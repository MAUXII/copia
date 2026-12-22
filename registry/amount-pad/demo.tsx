"use client"

import { useEffect, useRef } from "react"
import { AmountPad, type AmountPadProps } from "./amount-pad"

/** The pickers' starting colours. Leaving them untouched keeps the light and dark pairs. */
const DEFAULT_SUCCESS = "#009966"
const DEFAULT_ERROR = "#e7000b"
const DEFAULT_AVATAR = "#ca3500"
const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

const RECIPIENT = { name: "Maya Chen", handle: "@maya", avatar: "/demo/amount-pad/maya.png" }

/** [wait before in ms, key]. Types $1,248, sends it, waits for the reset. */
const STEPS: [number, string][] = [
  [350, "1"],
  [270, "2"],
  [270, "4"],
  [320, "8"],
  [950, "send"],
  [1650, ""],
]

type DemoProps = Pick<AmountPadProps, "currency" | "max" | "balance" | "successColor" | "errorColor" | "avatarColor">

/** Types an amount and sends it by itself, until you press, type or scroll. */
export default function Demo({ max = 2500, balance = 3204.18, successColor, errorColor, avatarColor, ...props }: DemoProps) {
  const tint = untouched(avatarColor, DEFAULT_AVATAR)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let i = 0
    let lead = 900
    const next = () => {
      const [ms, key] = STEPS[i++ % STEPS.length]
      timer = window.setTimeout(() => {
        const button =
          key === "send" ? el.querySelector<HTMLButtonElement>("button[data-send]") : el.querySelector<HTMLButtonElement>(`button[aria-label="${key}"]`)
        button?.click()
        // A synthetic click has no :active, so press the key by hand.
        if (key)
          (key === "send" ? button : button?.firstElementChild)?.animate(
            key === "send"
              ? [{ scale: 0.97 }, { scale: 1 }]
              : [{ backgroundColor: "rgb(127 127 127 / 0.3)", scale: 0.92 }, { backgroundColor: "transparent", scale: 1 }],
            { duration: 320, easing: "cubic-bezier(.23,1,.32,1)" },
          )
        next()
      }, ms + lead)
      lead = 0
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* The cap on the width lets the pad fill a phone and stay one object on a desktop. */}
      <div className="grid w-full max-w-[456px]">
        <AmountPad
          {...props}
          max={max}
          balance={balance}
          // The picture covers the tint, so picking a colour shows the initials instead.
          recipient={tint ? { ...RECIPIENT, avatar: undefined } : RECIPIENT}
          successColor={untouched(successColor, DEFAULT_SUCCESS)}
          errorColor={untouched(errorColor, DEFAULT_ERROR)}
          avatarColor={tint}
        />
      </div>
    </div>
  )
}
