"use client"

import { useEffect, useRef, useState } from "react"
import { MoneyPull, type MoneyPullProps } from "./money-pull"

const photo = (name: string) => `/demo/money-pull/${name}.webp`
const ME = { id: "me", name: "You", photo: photo("surreal-face"), balance: 600 }
const PEOPLE = [
  { id: "mia", name: "Mia", photo: photo("blue-portrait"), balance: 89 },
  { id: "theo", name: "Theo", photo: photo("red-portrait"), balance: 24 },
]

/** Pays one friend, then both at once, until you take over. */
export default function Demo({ color, ...props }: Pick<MoneyPullProps, "split" | "stretch" | "reach" | "color" | "gotColor" | "errorColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number) => new Promise<void>((done) => (timer = setTimeout(done, ms)))
    const middle = (el?: Element | null) => {
      const r = el?.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : { x: 0, y: 0, w: 0 }
    }
    const drop = () => box.current?.querySelector("[data-drop]")
    const hand = (type: string, x: number, y: number) => drop()?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 77 }))
    const drag = async (to: { x: number; y: number }, ms: number, stay: number) => {
      const from = middle(drop())
      hand("pointerdown", from.x, from.y)
      const start = performance.now()
      for (let t = 0; alive && t < 1; await new Promise(requestAnimationFrame)) {
        t = Math.min(1, (performance.now() - start) / ms)
        const k = t * t * (3 - 2 * t)
        hand("pointermove", from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * from.w * 0.1)
      }
      await wait(stay)
      if (alive) hand("pointerup", to.x, to.y)
    }
    const play = async () => {
      await wait(500)
      while (alive) {
        const [a, b] = [...(box.current?.querySelectorAll("[data-person]") ?? [])].map(middle)
        await drag({ x: a.x - a.w * 0.95, y: a.y + a.w * 0.12 }, 850, 60)
        await wait(900)
        if (!alive) return
        await drag({ x: a.x - a.w * 0.92, y: (a.y + b.y) / 2 }, 900, 950)
        await wait(1700)
        for (const chip of alive ? (box.current?.querySelectorAll<HTMLButtonElement>("[title='Take it back']") ?? []) : []) chip.click()
        await wait(900)
        if (alive) box.current?.querySelector<HTMLButtonElement>("[title='Take it back']")?.click()
        await wait(1500)
      }
    }
    void play()
    return () => {
      alive = false
      clearTimeout(timer)
      hand("pointercancel", 0, 0)
    }
  }, [own])
  return (
    <div ref={box} className="relative min-h-80 flex-1 overflow-clip" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="absolute inset-x-1 inset-y-3 min-[700px]:inset-10 [@media(min-height:520px)]:bottom-24">
        <MoneyPull {...props} me={ME} people={PEOPLE} color={color === "#000000" ? undefined : color} gotColor={props.gotColor === "#000000" ? undefined : props.gotColor} />
      </div>
    </div>
  )
}
