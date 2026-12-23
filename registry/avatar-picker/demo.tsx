"use client"

import { useEffect, useRef } from "react"
import { AvatarPicker, type AvatarPickerHandle, type AvatarPickerProps } from "./avatar-picker"

const PALETTE = { backgrounds: ["#ffb39c", "#b7a4ff", "#ffd15c", "#8fd3ff", "#a5e08a", "#ff9ec7"] }

const FACES = [18, 13, 12, 16, 35]

type DemoProps = Pick<AvatarPickerProps, "ink" | "edgeColor" | "shuffleButton">

// What it does by itself, and how long it then waits.
const STEPS: [(picker: AvatarPickerHandle) => void, number][] = [
  [(p) => p.choose(3), 950],
  [(p) => p.choose(1), 950],
  [(p) => p.spin(1), 1050],
  [(p) => p.choose(4), 950],
  [(p) => p.choose(0), 950],
]

/** Picks faces by itself until you click, press a key or scroll. */
export default function Demo({ edgeColor, ...props }: DemoProps) {
  const picker = useRef<AvatarPickerHandle>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const play = (i: number) => {
      const [act, wait] = STEPS[i]
      if (picker.current) act(picker.current)
      timer = setTimeout(() => play((i + 1) % STEPS.length), wait)
    }
    timer = setTimeout(() => play(0), 900)
    const stop = (e: Event) => {
      if (e.isTrusted) clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <AvatarPicker
        ref={picker}
        defaultValue={{ displayName: "Maya Lind", variant: FACES[0] }}
        options={FACES}
        palette={PALETTE}
        {...props}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        edgeColor={edgeColor?.toLowerCase() === "#d4d4d8" ? undefined : edgeColor}
      />
    </div>
  )
}
