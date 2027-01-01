"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"
import { CurvedTabs, type CurvedTab, type CurvedTabsProps } from "./curved-tabs"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  beach: "/9XdfaXHL22kE7XjCxEiqqdp8kmF.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  tokyo: "/45He7gApNQyDbqCDjxew9BnHzjf.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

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

const page = (title: string, text: string, file?: string): ReactNode => (
  <div className="flex size-full flex-col p-5 [@media(min-height:520px)]:p-8">
    <h2 className="text-[22px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance [@media(min-height:520px)]:text-[34px]">{title}</h2>
    <p className="mt-1.5 max-w-[42ch] text-[13px] leading-[18px] text-pretty text-muted-foreground [@media(min-height:520px)]:mt-3 [@media(min-height:520px)]:text-[15px] [@media(min-height:520px)]:leading-6">{text}</p>
    {file && <img src={still(file)} alt="" className="mt-4 min-h-0 w-full flex-1 rounded-xl object-cover" />}
  </div>
)
const TABS: CurvedTab[] = [
  { id: "a", title: "Night trains of Europe", content: page("Night trains of Europe", "Go to sleep in one language and wake up in another.", "dusk") },
  { id: "b", title: "The north coast", content: page("The north coast", "Black rocks, cold water, and nobody in a hurry.", "beach") },
  { id: "c", title: "Packing list", content: page("Packing list", "One book, one jumper, one pen that works.", "rails") },
  { id: "d", title: "Tickets", content: page("Tickets", "Two beds, Thursday, 21:14. Bring breakfast.", "tunnel") },
  { id: "e", title: "Letters from Tokyo", content: page("Letters from Tokyo", "We counted the lights and gave up at four hundred.", "tokyo") },
]

export default function CurvedTabsDemo(props: Partial<CurvedTabsProps>) {
  const [tabs, setTabs] = useState(TABS)
  const [on, setOn] = useState("a")
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(700)
    await hand.press("#tab-c path", 700)
    await hand.wait(900)
    await hand.press("#tab-d path", 450)
    await hand.wait(800)
    await hand.press("[aria-label='Close Tickets']", 450)
    await hand.wait(1100)
    await hand.press("#tab-a path", 700)
    await hand.wait(500)
    setTabs(TABS)
  })
  return (
    <div ref={root} className="relative min-h-80 flex-1 overflow-hidden bg-[url(https://image.tmdb.org/t/p/original/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg)] bg-cover bg-center">
      <div className="absolute inset-0 bg-background/45 backdrop-blur-xl dark:bg-background/55" />
      <div className="absolute inset-4 [@media(min-height:520px)]:inset-7">
        <CurvedTabs length={150} onClose={(id) => setTabs((all) => (all.length > 1 ? all.filter((t) => t.id !== id) : TABS))} {...props} tabs={tabs} value={on} onValueChange={setOn} />
      </div>
      {cursor}
    </div>
  )
}
