"use client"

import { useEffect, useRef, useState } from "react"
import { InviteCode, type InviteCodeProps } from "./invite-code"

const FACES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const pick = (n: number) => Array.from({ length: n }, () => FACES[Math.floor(Math.random() * FACES.length)]).join("")

/** Rerolls and copies by itself until you press something. */
export default function Demo({ copiedFor, color, textColor }: Pick<InviteCodeProps, "copiedFor" | "color" | "textColor">) {
  const root = useRef<HTMLDivElement>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const press = (i: number) => root.current?.querySelectorAll("button")[i]?.click()
    const steps: [number, number][] = [
      [0, 1500],
      [1, 3400],
    ]
    let step = 0
    const next = () => {
      const [button, rest] = steps[step++ % steps.length]
      press(button)
      timer = setTimeout(next, rest)
    }
    timer = setTimeout(next, 1700)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.25] min-[480px]:scale-[1.7]">
        <InviteCode
          code="S8WT-Y3TF"
          onReroll={() => `${pick(4)}-${pick(4)}`}
          // While it plays by itself it leaves your clipboard alone.
          onCopy={touched ? undefined : () => {}}
          copiedFor={copiedFor}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          color={color?.toLowerCase() === "#262626" ? undefined : color}
          textColor={textColor?.toLowerCase() === "#fafafa" ? undefined : textColor}
        />
      </div>
    </div>
  )
}
