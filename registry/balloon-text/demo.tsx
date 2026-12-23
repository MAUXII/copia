"use client"

import { useEffect, useRef, useState } from "react"
import { BalloonText, type BalloonTextProps } from "./balloon-text"

const WORDS = ["hello", "hooray"]
const MAX_LETTERS = 10

/** Types and deletes two words by itself until someone presses, types or scrolls. */
export default function Demo(props: Partial<Pick<BalloonTextProps, "color" | "size" | "interactive">>) {
  const [text, setText] = useState(WORDS[0])
  const stopped = useRef(false)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let word = 0
    let shown = WORDS[0]
    let deleting = true
    const step = () => {
      if (stopped.current) return
      const next = WORDS[(word + 1) % WORDS.length]
      let wait = 95
      if (deleting) {
        // Back to the letter both words share, which stays on the line.
        shown = shown.slice(0, -1)
        if (next.startsWith(shown)) {
          deleting = false
          wait = 260
        }
      } else {
        shown = next.slice(0, shown.length + 1)
        wait = 120
        if (shown === next) {
          word = (word + 1) % WORDS.length
          deleting = true
          wait = 1700
        }
      }
      setText(shown)
      timer = window.setTimeout(step, wait)
    }
    timer = window.setTimeout(step, 1300)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      stopped.current = true
      window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, stop, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const name of events) window.removeEventListener(name, stop)
    }
  }, [])

  return (
    // Letters on their way out fade at the edges instead of being cut.
    <div className="flex flex-1 flex-col items-center justify-center gap-7 overflow-hidden [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent),linear-gradient(transparent,black_3rem)] p-6">
      <BalloonText className="max-w-2xl" {...props} text={text} />
      <input
        aria-label="Balloon text"
        autoComplete="off"
        className="h-11 w-56 rounded-full bg-muted px-5 text-center text-base font-medium tracking-tight text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        maxLength={MAX_LETTERS}
        onChange={(e) => {
          stopped.current = true
          setText(e.target.value)
        }}
        placeholder="Type a name"
        spellCheck={false}
        value={text}
      />
    </div>
  )
}
