"use client"

import { useEffect, useState } from "react"
import { FocusInbox, type FocusInboxMessage, type FocusInboxProps } from "./focus-inbox"

const MESSAGES: FocusInboxMessage[] = [
  { id: "ines", name: "Inês", text: "Saved you a seat by the window", time: "now", color: "#e84fb4", shape: "circle" },
  { id: "teo", name: "Teo", text: "Sent the photos from Sunday", time: "3m", color: "#ff8550", shape: "square" },
  { id: "garden", name: "Garden club", text: "9 new replies", time: "8m", color: "#5fe06a", shape: "leaf" },
]

/** Turns Focus on and off by itself until you press something. */
export default function Demo({ switchColor, eyeColor }: Pick<FocusInboxProps, "switchColor" | "eyeColor">) {
  const [focus, setFocus] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const turn = (next: boolean) => {
      setFocus(next)
      timer = setTimeout(() => turn(!next), next ? 2350 : 2300)
    }
    timer = setTimeout(() => turn(true), 1500)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-5">
      <FocusInbox
        messages={MESSAGES}
        focus={focus}
        onFocusChange={setFocus}
        eyeColor={eyeColor}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        switchColor={switchColor?.toLowerCase() === "#fafafa" ? undefined : switchColor}
      />
    </div>
  )
}
