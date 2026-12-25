"use client"

import { useEffect, useRef, useState } from "react"
import { SendUndo, type SendUndoProps } from "./send-undo"

const FIRST = "Fine. Keep the cat, I keep the sofa."
const SECOND = "Sorry about that. Dinner at eight?"

/** Sends in anger, takes it back, and sends something better, until you take over. */
export default function Demo({ color, inkColor, undoColor, ...props }: Pick<SendUndoProps, "seconds" | "holdOnHover" | "color" | "inkColor" | "undoColor" | "doneColor" | "bubbleColor" | "bubbleTextColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [text, setText] = useState(FIRST)
  useEffect(() => {
    if (own) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number) => new Promise<void>((done) => (timer = setTimeout(done, ms)))
    const press = (name: string) => alive && [...(box.current?.querySelectorAll("button") ?? [])].find((b) => (b.ariaLabel ?? b.textContent) === name)?.click()
    const play = async () => {
      while (alive) {
        setText(FIRST)
        await wait(1100)
        press("Send")
        await wait(3800)
        press("Undo")
        await wait(700)
        for (let n = FIRST.length; alive && n >= 0; n -= 2) {
          setText(FIRST.slice(0, n))
          await wait(18)
        }
        for (let n = 1; alive && n <= SECOND.length; n++) {
          setText(SECOND.slice(0, n))
          await wait(38)
        }
        await wait(600)
        press("Send")
        await wait(5000 + 3400)
      }
    }
    void play()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [own])
  return (
    <div ref={box} className="grid min-h-80 flex-1 place-items-center overflow-clip px-3 [@media(min-height:520px)]:pb-28" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <SendUndo {...props} color={color === "#000000" ? undefined : color} inkColor={inkColor === "#ffffff" ? undefined : inkColor} undoColor={undoColor === "#9cc4ff" ? undefined : undoColor} value={text} onValueChange={setText} className="text-[15.5px] min-[700px]:text-[24px] min-[1100px]:text-[32px]" />
    </div>
  )
}
