"use client"

import { useEffect, useRef, useState } from "react"
import { WordPickup, type PickupMessage, type WordPickupProps } from "./word-pickup"

const START: PickupMessage[] = [
  { id: "0", author: "Dana", time: "10:31", text: "Morning! Any news about the home page? The team is curious." },
  { id: "1", author: "Noa", time: "10:38", text: "The new home page is up, have a look when you can." },
  { id: "2", author: "Dana", time: "10:42", text: "Love where this is going. Can we make the headline one line and move the video under the button?" },
]
const REPLY = "On it, live by tonight"

/** A hand marks five words, carries them down, types a reply and sends it. It stops for good when you press anywhere. */
export default function Demo(props: Pick<WordPickupProps, "tilt" | "max" | "color">) {
  const box = useRef<HTMLDivElement>(null)
  const hand = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState(START)
  const [own, setOwn] = useState(false)
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (own) return
    let over = false
    const at = { x: 0, y: 0 }
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const fire = (type: string) => {
      const el = document.elementFromPoint(at.x, at.y) ?? document.body
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: at.x, clientY: at.y, pointerId: 78, pointerType: "mouse" }))
    }
    const go = (x: number, y: number, ms: number) =>
      new Promise<void>((done) => {
        const from = { ...at }
        const start = performance.now()
        const step = (now: number) => {
          if (over) return done()
          const t = Math.min(1, Math.max(0, (now - start) / ms))
          const f = t * t * (3 - 2 * t)
          at.x = from.x + (x - from.x) * f
          at.y = from.y + (y - from.y) * f
          const b = box.current?.getBoundingClientRect()
          if (b && hand.current) hand.current.style.transform = `translate(${at.x - b.left}px, ${at.y - b.top}px)`
          fire("pointermove")
          if (t < 1) requestAnimationFrame(step)
          else done()
        }
        requestAnimationFrame(step)
      })
    const word = (n: number, side: number) => {
      const r = box.current?.querySelector(`[data-message="2"] [data-word="${n}"]`)?.getBoundingClientRect()
      return r ? ([r.left + r.width * side, r.top + r.height / 2] as const) : ([0, 0] as const)
    }
    const play = async () => {
      const b = box.current?.getBoundingClientRect()
      if (!b) return
      at.x = b.right - b.width * 0.15
      at.y = b.top + b.height * 0.35
      await wait(350)
      const field = box.current?.querySelector("textarea")
      await go(...word(7, 0.1), 500)
      if (over) return
      fire("pointerdown")
      await go(...word(11, 0.8), 520)
      fire("pointerup")
      await wait(160)
      await go(...word(9, 0.5), 200)
      if (over) return
      fire("pointerdown")
      const to = field?.getBoundingClientRect()
      if (to) await go(to.left + Math.min(170, to.width * 0.5), to.top + to.height / 2 + 6, 950)
      await wait(420)
      fire("pointerup")
      await wait(700)
      if (over) return
      void go(at.x + 90, at.y + 26, 500)
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set
      for (let i = 1; i <= REPLY.length; i++) {
        if (over || !field) return
        set?.call(field, REPLY.slice(0, i))
        field.dispatchEvent(new Event("input", { bubbles: true }))
        await wait(48)
      }
      await wait(500)
      if (over) return
      box.current?.querySelector("form")?.requestSubmit()
      await wait(2800)
      if (over) return
      setMessages(START)
      setRun((r) => r + 1)
    }
    void play()
    return () => {
      over = true
      window.dispatchEvent(new PointerEvent("pointerup", { clientX: -999, clientY: -999 }))
    }
  }, [own, run])

  return (
    <div ref={box} className="relative min-h-80 flex-1 overflow-hidden" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="absolute inset-0 mx-auto max-w-[46em] px-5 pb-5 text-[14px] min-[700px]:text-[17px] min-[1100px]:text-[19px] [@media(min-height:520px)]:pb-28">
        <WordPickup
          key={run}
          {...props}
          messages={messages}
          onSend={(text, quotes) => setMessages((all) => [...all, { id: String(all.length + 1), author: "Noa", time: "10:44", text: text || "👍", quotes }])}
          className="text-[1em]"
        />
      </div>
      {!own && (
        <div ref={hand} aria-hidden className="pointer-events-none absolute top-0 left-0 z-30" style={{ transform: "translate(-99px,-99px)" }}>
          <svg viewBox="0 0 16 16" className="size-5 drop-shadow-sm" fill={props.color ?? "#1592e6"} stroke="var(--background)" strokeWidth={1.2} strokeLinejoin="round">
            <path d="M1.5 1.5 14 6.4 8.3 8.4 6.3 14Z" />
          </svg>
        </div>
      )}
    </div>
  )
}
