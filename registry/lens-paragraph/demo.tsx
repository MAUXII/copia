"use client"

import { useEffect, useState } from "react"
import { LensParagraph, type LensParagraphProps } from "./lens-paragraph"

const TEXT =
  "You never read a whole page. The eye lands on one word, borrows the few beside it and lets the rest go soft. This lens simply agrees."

/** Reads along by itself until you press a button, a key or scroll. */
export default function Demo({
  color,
  ...props
}: Pick<LensParagraphProps, "magnification" | "dim" | "speed" | "color">) {
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center">
      <LensParagraph
        {...props}
        text={TEXT}
        autoRead={!touched}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        color={color?.toLowerCase() === "#fafafa" ? undefined : color}
        className="max-w-[640px] text-[25px] font-medium leading-[1.5] tracking-[-0.02em]"
      />
    </div>
  )
}
