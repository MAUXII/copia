"use client"

import { useEffect, useState } from "react"
import { ScribbleLink, type ScribbleLinkProps, type ScribbleMark } from "./scribble-link"

const LINKS: { label: string; mark: ScribbleMark }[] = [
  { label: "Work", mark: "circle" },
  { label: "Journal", mark: "underline" },
  { label: "Meetings", mark: "scratch" },
  { label: "Shop", mark: "burst" },
  { label: "About", mark: "highlight" },
  { label: "Archive", mark: "wave" },
  { label: "Prices", mark: "strike" },
  { label: "Say hello", mark: "box" },
]

/** Marks one word after another until a press or a key takes over. */
export default function Demo(props: Pick<ScribbleLinkProps, "color" | "nib" | "duration" | "boil" | "shake">) {
  const [at, setAt] = useState(-1)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let next = 0
    const timer = setInterval(() => setAt(next++ % LINKS.length), 780)
    const stop = () => {
      clearInterval(timer)
      setAt(-1)
    }
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => window.addEventListener(name, stop, { passive: true }))
    return () => {
      clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, stop))
    }
  }, [])

  return (
    <nav aria-label="Demo" className="grid flex-1 place-content-center gap-x-[min(12vw,7rem)] gap-y-[min(2.4vw,1.5rem)] p-6 min-[480px]:grid-cols-[auto_auto]">
      {LINKS.map(({ label, mark }, i) => (
        <div key={label}>
          <ScribbleLink {...props} href="#" onClick={(e) => e.preventDefault()} mark={mark} active={at === i} className="text-[clamp(1.9rem,8vw,4rem)] leading-[1.15] font-semibold tracking-[-0.045em]">
            {label}
          </ScribbleLink>
        </div>
      ))}
    </nav>
  )
}
