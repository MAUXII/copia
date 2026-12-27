"use client"

import { useEffect, useRef } from "react"
import { CalendarDays, Mail, MessageCircle, Plus } from "lucide-react"
import { SpecInspector, type SpecInspectorProps } from "./spec-inspector"

type Hand = { to: (place: string | [number, number], ms?: number) => Promise<void>; press: (selector: string, ms?: number) => Promise<void>; down: () => void; up: () => void; type: (selector: string, text: string, ms?: number) => Promise<void>; wait: (ms: number) => Promise<void> }

/** A pointer that shows the piece by itself. It stops for good when you take over. */
function useHand(play: (hand: Hand) => Promise<void>) {
  const root = useRef<HTMLDivElement>(null)
  const mark = useRef<SVGSVGElement>(null)
  const script = useRef(play)
  useEffect(() => {
    const el = root.current
    const cursor = mark.current
    if (!el || !cursor || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let live = true
    let over: Element | null = null
    let held: Element | null = null
    const first = el.getBoundingClientRect()
    let x = first.left + first.width * 0.7
    let y = first.top + first.height * 0.85
    const fire = (type: string, target: Element | null, relatedTarget: Element | null = null) => target?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: "mouse", isPrimary: true, button: 0, buttons: held ? 1 : 0, clientX: x, clientY: y, relatedTarget }))
    const move = () => {
      const box = el.getBoundingClientRect()
      cursor.style.transform = `translate(${x - box.left}px, ${y - box.top}px)`
      const next = document.elementFromPoint(x, y)
      if (next !== over) {
        fire("pointerout", over, next)
        fire("pointerover", next, over)
        over = next
      }
      fire("pointermove", held ?? next)
    }
    const hand: Hand = {
      wait: (ms) => new Promise((done) => setTimeout(() => live && done(), ms)),
      to: (place, ms = 550) =>
        new Promise((done) => {
          const from = [x, y]
          const start = performance.now()
          const step = (time: number) => {
            if (!live) return
            const t = Math.min(1, Math.max(0, (time - start) / ms))
            const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
            const area = (typeof place === "string" ? el.querySelector(place) : el)?.getBoundingClientRect()
            if (area) {
              const [u, v] = typeof place === "string" ? [0.5, 0.5] : place
              x = from[0] + (area.left + area.width * u - from[0]) * k
              y = from[1] + (area.top + area.height * v - from[1]) * k
              move()
            }
            if (t < 1) requestAnimationFrame(step)
            else done()
          }
          requestAnimationFrame(step)
        }),
      press: async (selector, ms) => {
        await hand.to(selector, ms)
        hand.down()
        await hand.wait(90)
        hand.up()
      },
      down: () => {
        held = document.elementFromPoint(x, y)
        // This pointer is not real, so it is captured by hand.
        for (let node = held; node && node !== el; node = node.parentElement) node.setPointerCapture = () => void (held = node)
        fire("pointerdown", held)
      },
      up: () => {
        const target = held
        held = null
        fire("pointerup", target)
        if (target?.contains(document.elementFromPoint(x, y))) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }))
      },
      type: async (selector, text, ms = 60) => {
        const field = el.querySelector<HTMLInputElement>(selector)
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
        for (let i = 1; field && i <= text.length; i++) {
          set?.call(field, text.slice(0, i))
          field.dispatchEvent(new Event("input", { bubbles: true }))
          await hand.wait(ms)
        }
      },
    }
    const stop = (e: Event) => {
      if (!e.isTrusted || !live) return
      live = false
      if (held) fire("pointerup", held)
      cursor.style.opacity = "0"
    }
    const events = ["pointermove", "pointerdown", "wheel", "keydown", "touchstart"] as const
    for (const name of events) window.addEventListener(name, stop, { capture: true, passive: true })
    cursor.style.opacity = "1"
    move()
    const loop = async () => {
      while (live) await script.current(hand)
    }
    void loop()
    return () => {
      live = false
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])
  const cursor = (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-50 overflow-clip">
      <svg ref={mark} viewBox="0 0 24 24" className="absolute top-0 left-0 size-6 opacity-0 drop-shadow-sm">
        <path d="M5 3.5v15.2l4.1-3.9 2.6 5.9 2.8-1.2-2.6-5.8h5.7z" className="fill-foreground stroke-background" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </span>
  )
  return { root, cursor }
}

const ROWS = [
  { icon: Mail, name: "Mail", text: "Reads and sorts", on: true, color: "#e8523f" },
  { icon: CalendarDays, name: "Calendar", text: "Knows your week", on: true, color: "#2f7bf0" },
  { icon: MessageCircle, name: "Messages", text: "Answers for you", on: false, color: "#27a35c" },
]

export default function SpecInspectorDemo(props: Partial<SpecInspectorProps>) {
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(700)
    const box = root.current!.getBoundingClientRect()
    const area = root.current!.querySelector("[data-stage]")!.getBoundingClientRect()
    const at = (u: number, v: number): [number, number] => [(area.left + area.width * u - box.left) / box.width, (area.top + area.height * v - box.top) / box.height]
    await hand.to(at(0.06, 0.05), 700)
    hand.down()
    await hand.to(at(0.6, 0.62), 1100)
    await hand.to(at(0.94, 0.91), 900)
    await hand.wait(1300)
    hand.up()
    await hand.wait(300)
    await hand.to(at(0.8, 0.98), 400)
    hand.down()
    await hand.wait(80)
    hand.up()
    await hand.press("[data-stage] button", 600)
    await hand.wait(1300)
    await hand.press("[data-stage] button", 60)
    await hand.wait(500)
  })
  return (
    <div ref={root} className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden p-4">
      <SpecInspector {...props}>
        <div data-stage className="px-9 py-7 max-[420px]:px-4">
          <div className="w-[300px] max-w-full rounded-[20px] border border-border bg-muted p-3">
            <div className="flex items-center justify-between pb-3 pl-1">
              <p className="text-[15px] leading-5 font-semibold">Connections</p>
              <button type="button" className="flex h-7 items-center gap-1 rounded-lg bg-foreground px-2.5 text-[12px] font-medium text-background"><Plus className="size-3" />Add</button>
            </div>
            <ul className="grid gap-1.5">
              {ROWS.map((r) => (
                <li key={r.name} className="flex items-center gap-3 rounded-xl bg-background p-2.5">
                  <span className="grid size-8 place-items-center rounded-[10px] text-white" style={{ backgroundColor: r.color }}><r.icon className="size-4" /></span>
                  <span className="min-w-0 flex-1 text-[13px]"><span className="block leading-[17px] font-medium">{r.name}</span><span className="block text-[12px] leading-4 text-muted-foreground">{r.text}</span></span>
                  <span className={`flex h-5 w-8 items-center rounded-full p-0.5 ${r.on ? "justify-end bg-foreground" : "bg-muted-foreground/35"}`}><span className="size-4 rounded-full bg-background" /></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SpecInspector>
      {cursor}
    </div>
  )
}
