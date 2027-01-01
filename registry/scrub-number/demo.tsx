"use client"

import { useEffect, useRef, useState } from "react"
import { ScrubNumber, type ScrubNumberProps } from "./scrub-number"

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
    // Only what is inside the piece: on a page that scrolls, the point can lie over something else.
    const under = () => {
      const hit = document.elementFromPoint(x, y)
      return hit && el.contains(hit) ? hit : null
    }
    const fire = (type: string, target: Element | null, relatedTarget: Element | null = null) => target?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: "mouse", isPrimary: true, button: 0, buttons: held ? 1 : 0, clientX: x, clientY: y, relatedTarget }))
    const move = () => {
      const box = el.getBoundingClientRect()
      const scale = box.width / el.offsetWidth || 1 // A card shows the piece smaller.
      cursor.style.transform = `translate(${(x - box.left) / scale}px, ${(y - box.top) / scale}px)`
      const next = under()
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
        held = under()
        // This pointer is not real, so it is captured by hand.
        for (let node = held; node && node !== el; node = node.parentElement) node.setPointerCapture = () => void (held = node)
        fire("pointerdown", held)
      },
      up: () => {
        const target = held
        held = null
        fire("pointerup", target)
        if (target?.contains(under())) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }))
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

/** Places that the pointer goes to, next to a field. */
const marks = ["back", "less", "more", "far"].map((name, i) => <i key={name} data-at={name} aria-hidden className="absolute top-1/2 size-0" style={{ left: `${[4, 28, 82, 107][i]}%` }} />)

export default function ScrubNumberDemo(props: Partial<ScrubNumberProps>) {
  const [radius, setRadius] = useState(24)
  const [turn, setTurn] = useState(0)
  const [size, setSize] = useState(148)
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(300)
    await hand.to("[data-field=radius] [role=slider]", 500)
    hand.down()
    await hand.to("[data-field=radius] [data-at=more]", 900)
    await hand.wait(250)
    await hand.to("[data-field=radius] [data-at=far]", 800)
    await hand.wait(500)
    hand.up()
    await hand.wait(450)
    await hand.to("[data-field=turn] [role=slider]", 400)
    hand.down()
    await hand.to("[data-field=turn] [data-at=more]", 800)
    await hand.to("[data-field=turn] [data-at=less]", 700)
    hand.up()
    await hand.wait(300)
    await hand.to("[data-field=radius] [role=slider]", 400)
    hand.down()
    await hand.to("[data-field=radius] [data-at=back]", 800)
    hand.up()
    setTurn(0)
    await hand.wait(500)
  })
  return (
    <div ref={root} className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <div className="flex flex-wrap items-center justify-center gap-x-14 gap-y-8">
        <div className="grid size-44 place-items-center">
          <img src="https://image.tmdb.org/t/p/w1280/yot8byrkI5ZEvQuShZJU1je29G.jpg" alt="A burst of pink and blue light" className="max-w-none object-cover" style={{ width: size, height: size, borderRadius: radius, rotate: `${turn}deg` }} />
        </div>
        <div className="grid gap-2">
          <div data-field="radius" className="relative">{marks}<ScrubNumber {...props} label="Radius" unit="px" max={74} value={radius} onValueChange={setRadius} /></div>
          <div data-field="turn" className="relative">{marks}<ScrubNumber {...props} label="Turn" unit="°" min={-90} max={90} value={turn} onValueChange={setTurn} /></div>
          <div data-field="size"><ScrubNumber {...props} label="Size" unit="px" min={60} max={176} value={size} onValueChange={setSize} /></div>
        </div>
      </div>
      {cursor}
    </div>
  )
}
