"use client"

import { useEffect, useRef, useState } from "react"
import { LetterLimit, type LetterLimitHandle, type LetterLimitProps } from "./letter-limit"

const START = "A short note is a kind one. It leaves room for th"
const REST = "e reply, a coffee, the long way home and a second thought."

/** Types past the limit, deletes, and starts again by itself until you press something. */
export default function Demo({
  buttonColor,
  buttonTextColor,
  ...props
}: Pick<LetterLimitProps, "limit" | "keepFallen" | "warnColor" | "overColor" | "buttonColor" | "buttonTextColor">) {
  const box = useRef<LetterLimitHandle>(null)
  const [text, setText] = useState(START)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number, then: () => void) => {
      timer = setTimeout(then, ms)
    }
    const type = (rest: string[]) => {
      if (!rest.length) return wait(600, () => erase(42))
      box.current?.type(rest[0])
      wait(58, () => type(rest.slice(1)))
    }
    const erase = (left: number) => {
      if (!left) return wait(500, () => type([...START.slice(-31), ...REST]))
      box.current?.erase()
      wait(30, () => erase(left - 1))
    }
    wait(900, () => type([...REST]))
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
      <LetterLimit
        {...props}
        ref={box}
        value={text}
        onValueChange={setText}
        onSubmit={() => setText("")}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        buttonColor={buttonColor?.toLowerCase() === "#fafafa" ? undefined : buttonColor}
        buttonTextColor={buttonTextColor?.toLowerCase() === "#0b0b0c" ? undefined : buttonTextColor}
        className="max-w-[420px]"
      />
    </div>
  )
}
