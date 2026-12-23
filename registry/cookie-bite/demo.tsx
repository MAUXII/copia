"use client"

import { useEffect, useState } from "react"
import { CookieBite, type CookieBiteProps, type CookieChoice } from "./cookie-bite"

/** The first wait puts the bites in the middle of the recorded preview, where its still is taken. */
/** Answers itself, first yes and then no, until you press, type or scroll. */
const SCRIPT: { after: number; choice: CookieChoice | null }[] = [
  { after: 3200, choice: "accepted" },
  { after: 3100, choice: null },
  { after: 1700, choice: "declined" },
  { after: 2300, choice: null },
]

export default function Demo(props: Pick<CookieBiteProps, "cookieColor" | "chipColor" | "acceptedColor">) {
  const [choice, setChoice] = useState<CookieChoice | null>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const step = (i: number) => {
      const { after, choice: next } = SCRIPT[i % SCRIPT.length]
      timer = setTimeout(() => {
        setChoice(next)
        step(i + 1)
      }, after)
    }
    step(0)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center overflow-clip p-6">
      <div className="grid w-full max-w-85 place-items-center min-[480px]:scale-[1.26]">
        <CookieBite {...props} choice={choice} onChoiceChange={setChoice} />
      </div>
    </div>
  )
}
