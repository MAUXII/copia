"use client"

import { useEffect, useState } from "react"
import { WordRoll, type WordRollProps } from "./word-roll"

const WORDS = ["motion", "details", "button", "feeling"]

/** Turns quickly by itself; after your first press it slows down to the chosen interval. */
export default function Demo({
  leadColor,
  wordColor,
  interval = 2400,
}: Pick<WordRollProps, "interval" | "leadColor" | "wordColor">) {
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <WordRoll
        lead="Copy the"
        words={WORDS}
        interval={touched ? 0 : Math.min(interval, 1400)}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        leadColor={leadColor?.toLowerCase() === "#a1a1a1" ? undefined : leadColor}
        wordColor={wordColor?.toLowerCase() === "#fafafa" ? undefined : wordColor}
        className="text-[min(60px,11.4vw)]"
      />
    </div>
  )
}
