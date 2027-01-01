"use client"

import { useEffect, useRef, useState } from "react"
import { WindowShade, type WindowShadeProps } from "./window-shade"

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

const WORKS = [["Harbour app", "2026"], ["Field guide", "2025"], ["Night trains", "2024"]]
const VARS = { "--background": ["#ffffff", "#0b0b0c"], "--foreground": ["#111111", "#f4f4f5"], "--muted-foreground": ["#77777c", "#8f8f97"], "--border": ["#e7e7ea", "#26262a"] }

export default function WindowShadeDemo({ size, ...props }: Partial<WindowShadeProps>) {
  const [dark, setDark] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  // Every colour of the page is a mix, so it goes grey half way, like the light in a cabin.
  const paint = (part: number) => {
    for (const [name, [day, night]] of Object.entries(VARS)) page.current?.style.setProperty(name, `color-mix(in oklab, ${day}, ${night} ${part * 100}%)`)
  }
  useEffect(() => {
    // It starts as the page around it, and follows it.
    const around = page.current?.closest(".dark, .light") ?? document.documentElement
    const read = () => setDark(around.classList.contains("dark"))
    read()
    paint(around.classList.contains("dark") ? 1 : 0)
    const watch = new MutationObserver(read)
    watch.observe(around, { attributeFilter: ["class"] })
    return () => watch.disconnect()
  }, [])
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(700)
    await hand.to("[role=switch]", 650)
    const down = root.current?.querySelector("[role=switch]")?.getAttribute("aria-checked") === "true"
    const box = root.current!.getBoundingClientRect()
    const glass = root.current!.querySelector("[role=switch]")!.getBoundingClientRect()
    const at = (v: number): [number, number] => [(glass.left + glass.width / 2 - box.left) / box.width, (glass.top + glass.height * v - box.top) / box.height]
    await hand.to(at(down ? 0.78 : 0.24), 350)
    hand.down()
    await hand.to(at(0.5), 850)
    await hand.wait(350)
    await hand.to(at(down ? 0.16 : 0.86), 750)
    await hand.wait(120)
    hand.up()
    await hand.to([0.8, 0.84], 600)
    await hand.wait(900)
  })
  return (
    <div ref={root} className="relative flex min-h-80 flex-1 overflow-hidden">
      <div ref={page} className="flex flex-1 items-center justify-center bg-background p-5 text-foreground">
        <div className="flex w-full max-w-[440px] items-center gap-8 max-[430px]:flex-col max-[430px]:items-start [@media(min-height:520px)]:max-w-[520px] [@media(min-height:520px)]:gap-12">
          <WindowShade src="https://image.tmdb.org/t/p/w1280/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg" size={size ?? 138} {...props} value={dark} onValueChange={setDark} onPull={paint} />
          <div className="w-full min-w-0 flex-1">
            <p className="text-[15px] leading-5 font-semibold">Noor Haddad</p>
            <p className="mt-1.5 text-[13px] leading-[19px] text-pretty text-muted-foreground">Designer of quiet software. I write most of it at the window seat.</p>
            <ul className="mt-5 text-[13px]">
              {WORKS.map(([name, year]) => <li key={name} className="flex justify-between border-t border-border py-2"><span className="font-medium">{name}</span><span className="text-muted-foreground tabular-nums">{year}</span></li>)}
            </ul>
          </div>
        </div>
      </div>
      {cursor}
    </div>
  )
}
