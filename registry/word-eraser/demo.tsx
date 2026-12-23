"use client"

import { useEffect, useRef, useState } from "react"
import { WordEraser, type WordEraserHandle, type WordEraserProps } from "./word-eraser"

const NOTE =
  "==Do I need the lamp?== It is too big for the desk. I measured it twice. The cat would have it on the floor ==by Tuesday.== But it is so green. Somebody else will buy it. ==Go home.=="

/** The strokes it rubs by itself: across the first lines, back and forth. Fractions of the sheet. */
const STROKE = [
  [0.09, 0.78],
  [0.3, 0.3],
  [0.84, 0.24],
  [0.4, 0.42],
  [0.94, 0.4],
  [0.5, 0.56],
  [0.98, 0.56],
]

type Controls = Pick<WordEraserProps, "fontSize" | "paperColor" | "inkColor" | "sleeveColor" | "rubberColor">

/** Rubs out a few lines and puts them back by itself, until you press something. */
export default function Demo({ paperColor, inkColor, ...props }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const note = useRef<WordEraserHandle>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let frame = 0
    let timer: ReturnType<typeof setTimeout>
    const pointerId = 4711 // its own finger, so your mouse does not steer it
    const send = (type: string, x: number, y: number) => {
      const eraser = root.current?.querySelector("button[aria-label^=Eraser]")
      const sheet = eraser?.parentElement?.getBoundingClientRect()
      if (!eraser || !sheet) return
      const at = { clientX: sheet.left + x * sheet.width, clientY: sheet.top + y * sheet.height }
      eraser.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, ...at }))
    }
    const round = () => {
      const start = performance.now()
      send("pointerdown", ...(STROKE[0] as [number, number]))
      const move = (now: number) => {
        const p = Math.max(0, now - start) / 330
        const i = Math.min(STROKE.length - 2, Math.floor(p))
        const t = Math.min(1, p - i)
        const e = t * t * (3 - 2 * t)
        const [a, b] = [STROKE[i], STROKE[i + 1]]
        send("pointermove", a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e)
        if (p < STROKE.length - 1) frame = requestAnimationFrame(move)
        else {
          send("pointerup", b[0], b[1])
          timer = setTimeout(() => {
            note.current?.restore()
            timer = setTimeout(round, 2900)
          }, 1000)
        }
      }
      frame = requestAnimationFrame(move)
    }
    timer = setTimeout(round, 1400)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      send("pointerup", 0, 0)
    }
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-5">
      <WordEraser
        {...props}
        ref={note}
        text={NOTE}
        className="max-[470px]:h-[340px]"
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        paperColor={paperColor?.toLowerCase() === "#262627" ? undefined : paperColor}
        inkColor={inkColor?.toLowerCase() === "#efece4" ? undefined : inkColor}
      />
    </div>
  )
}
