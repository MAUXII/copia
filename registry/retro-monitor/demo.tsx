"use client"

import { useEffect, useState } from "react"
import { RetroMonitor, type RetroMonitorProps } from "./retro-monitor"

const COLORS = ["#3fa9f5", "#3ddc84", "#ffa726", "#ff62d0", "#d9dee4"]
/** Words it types by itself, one per phosphor, until you take over. */
const WORDS = ["Hello you", "Say hi", "Good night"]

export default function Demo({ color: picked = COLORS[0], ...props }: Pick<RetroMonitorProps, "color" | "caseColor" | "glassColor">) {
  const [text, setText] = useState("Hel")
  const [color, setColor] = useState(picked)
  const [last, setLast] = useState(picked)
  const [on, setOn] = useState(true)

  // The viewer's picker wins whenever it changes.
  if (picked !== last) {
    setLast(picked)
    setColor(picked)
  }

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let [word, at, erasing] = [0, 3, false]
    const step = () => {
      const goal = WORDS[word]
      if (!erasing && at < goal.length) {
        setText(goal.slice(0, ++at))
        timer = setTimeout(step, at === goal.length ? 2600 : 125)
      } else if (at > 0) {
        erasing = true
        setText(goal.slice(0, --at))
        timer = setTimeout(step, 55)
      } else {
        erasing = false
        word = (word + 1) % WORDS.length
        setColor(COLORS[word])
        timer = setTimeout(step, 260)
      }
    }
    timer = setTimeout(step, 700)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-3">
      <RetroMonitor
        {...props}
        value={text}
        onValueChange={setText}
        color={color}
        onColorChange={setColor}
        phosphors={COLORS}
        on={on}
        onPowerChange={setOn}
        className="max-w-[276px]"
      />
    </div>
  )
}
