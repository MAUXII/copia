"use client"

import { useEffect, useRef, useState } from "react"
import { TypewriterKeyboard, type TypewriterKeyboardHandle, type TypewriterKeyboardProps } from "./typewriter-keyboard"

const WORDS = ["hello there", "type your heart", "one key at a time"]

// The viewer always passes the picker's value; its untouched default means "follow the theme".
const own = (value?: string) => (value?.toLowerCase() === "#dadae2" ? undefined : value)

type DemoProps = Pick<TypewriterKeyboardProps, "strikeDelay" | "plateColor" | "metalColor" | "capColor" | "inkColor" | "deleteColor" | "paperColor">

/** Types by itself until you press a key, here or on your own keyboard. */
export default function Demo({ plateColor, ...props }: DemoProps) {
  const machine = useRef<TypewriterKeyboardHandle>(null)
  const [text, setText] = useState("")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const run = (word: number, i: number) => {
      const line = WORDS[word]
      const done = i >= line.length
      machine.current?.press(done ? "\n" : line[i])
      // Uneven gaps, as fingers have.
      timer = setTimeout(() => (done ? run((word + 1) % WORDS.length, 0) : run(word, i + 1)), done ? 520 : i + 1 >= line.length ? 520 : 130 + ((i * 37) % 60))
    }
    timer = setTimeout(() => run(0, 0), 500)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-hidden px-6 py-3">
      <TypewriterKeyboard ref={machine} {...props} plateColor={own(plateColor)} value={text} onChange={setText} />
    </div>
  )
}
