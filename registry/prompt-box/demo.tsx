"use client"

import { useEffect, useRef, useState } from "react"
import { PromptBox, type PromptBoxProps } from "./prompt-box"

type Controls = Pick<PromptBoxProps, "surfaceColor" | "buttonColor" | "buttonIconColor" | "doneColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

const PROMPTS = [
  "Plan three slow days in Lisbon, with good coffee near every stop and no museums before noon",
  "Rewrite this apology so it sounds like me, and keep it under four short lines",
]

const answer = (signal: AbortSignal) =>
  new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => resolve("Draft ready"), 1300)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

/** Types, sends and answers by itself until you take over. */
export default function Demo({ surfaceColor, buttonColor, buttonIconColor, doneColor }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState("")
  const [touched, setTouched] = useState(false)
  const typing = useRef("")

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number, fn: () => void) => (timer = setTimeout(fn, ms))
    const type = (p: number, i: number) => {
      const text = PROMPTS[p % PROMPTS.length]
      typing.current = text
      setValue(text.slice(0, i))
      if (i < text.length) return wait(20, () => type(p, i + 1))
      wait(380, () => {
        typing.current = ""
        root.current?.querySelector("button")?.click()
        wait(2100, () => type(p + 1, 1))
      })
    }
    wait(350, () => type(0, 1))
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
      // Into the field: it is yours, empty. Anywhere else: the prompt is finished for you to send.
      if (typing.current) setValue(e.target instanceof HTMLTextAreaElement ? "" : typing.current)
      typing.current = ""
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <div className="max-w-full min-[480px]:scale-[1.22]">
        <PromptBox
          value={value}
          onValueChange={setValue}
          onSubmit={(_, signal) => answer(signal)}
          surfaceColor={themed(surfaceColor, "#262626")}
          buttonColor={themed(buttonColor, "#fafafa")}
          buttonIconColor={themed(buttonIconColor, "#0b0b0c")}
          doneColor={doneColor}
        />
      </div>
    </div>
  )
}
