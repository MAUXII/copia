"use client"

import { useEffect, useRef } from "react"
import { FileText, Image as Picture, Link2 } from "lucide-react"
import { DockPanel, type DockPanelProps } from "./dock-panel"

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

const ROWS = [["Pages", "12 of 14"], ["Photos", "36 MB"], ["Checked", "Today, 9:41"]]
const FILES = [[FileText, "Letter to readers"], [Picture, "Cover, final"], [Link2, "Sources"]] as const

const release = (
  <div className="px-3.5 pb-3.5 text-[13px] leading-5">
    <dl>{ROWS.map(([a, b]) => <div key={a} className="flex justify-between py-1"><dt className="text-muted-foreground">{a}</dt><dd className="font-medium">{b}</dd></div>)}</dl>
    <p className="mt-3 mb-1 font-medium">In this issue</p>
    <ul>{FILES.map(([Icon, name]) => <li key={name} className="flex items-center gap-2.5 py-1"><Icon className="size-3.5 text-muted-foreground" />{name}</li>)}</ul>
    <button type="button" className="mt-3 h-9 w-full rounded-xl bg-foreground font-medium text-background outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Send to print</button>
  </div>
)

export default function DockPanelDemo(props: Partial<DockPanelProps>) {
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(500)
    await hand.to("[role=group]", 600)
    hand.down()
    await hand.to([0.62, 0.3], 600)
    await hand.to([0.95, 0.16], 700)
    await hand.wait(550)
    hand.up()
    await hand.wait(1300)
    await hand.press("[data-dock-button]", 550)
    await hand.wait(900)
  })
  return (
    <div ref={root} className="relative min-h-80 flex-1 overflow-hidden">
      <div className="absolute inset-0">
        <DockPanel title="Issue 08" panel={release} width={212} height={294} {...props}>
          <article className="mx-auto max-w-[560px] px-6 pt-7 pb-10 [@media(min-height:520px)]:pt-14">
            <p className="text-[13px] text-muted-foreground">Issue 08, winter</p>
            <h2 className="mt-1.5 text-[28px] leading-[1.1] font-semibold tracking-[-0.04em] text-balance [@media(min-height:520px)]:text-[36px]">The last ferry leaves without a bell</h2>
            <img src="https://image.tmdb.org/t/p/w1280/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg" alt="A figure stands at the edge of a dark sea" className="mt-4 aspect-[2/1] w-full rounded-xl object-cover object-bottom" />
            <p className="mt-4 text-[15px] leading-6 text-pretty">For forty years a man with a brass bell told the harbour that it was time to go home. In October he put the bell on a shelf, and the ferry learned to be quiet.</p>
            <p className="mt-3 text-[15px] leading-6 text-pretty">We went with it on its first silent evening. There were six of us, a dog, and a crate of lemons nobody had asked for.</p>
          </article>
        </DockPanel>
      </div>
      {cursor}
    </div>
  )
}
