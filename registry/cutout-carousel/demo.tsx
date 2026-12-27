"use client"

import { type ReactNode, useEffect, useRef } from "react"
import { CutoutCarousel, type CutoutCard, type CutoutCarouselProps } from "./cutout-carousel"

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

const art = (children: ReactNode) => <svg viewBox="0 0 200 300" aria-hidden className="absolute inset-0 size-full">{children}</svg>
const big = (text: string, y: number, size: number, fill: string, stretch = 1) => <text x="100" y={y / stretch} textAnchor="middle" fill={fill} fontSize={size} fontWeight="900" letterSpacing={-size * 0.05} transform={`scale(1 ${stretch})`} fontFamily="Arial Black, Arial, sans-serif">{text}</text>

const CARDS: CutoutCard[] = [
  { id: "salt", name: "Salt Club", color: "#f5cf1d", content: art(<>{big("SALT", 92, 62, "#16130a", 1.4)}{big("CLUB", 278, 62, "#16130a", 1.4)}<circle cx="100" cy="150" r="42" fill="#e5391f" /><circle cx="114" cy="142" r="42" fill="#f5cf1d" /></>) },
  { id: "moth", name: "Moth Radio", color: "#f59ac0", content: art(<><path d="M100 90C60 20 6 40 18 110c6 40 40 46 70 36-40 16-50 60-20 84 22 16 32-20 32-60 0 40 10 76 32 60 30-24 20-68-20-84 30 10 64 4 70-36C194 40 140 20 100 90Z" fill="#a51237" />{big("moth", 282, 54, "#a51237")}</>) },
  { id: "ice", name: "Ice Hours", color: "#bfe0ef", content: art(<>{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x="20" y={26 + i * 25} width={160 - i * 21} height="13" fill="#1a3fd6" />)}{big("23:00", 270, 58, "#1a3fd6", 1.15)}</>) },
  { id: "red", name: "Red Letters", color: "#e63a22", content: art(<>{big("R", 172, 190, "#fbe6d3", 1.05)}{big("ED", 288, 104, "#fbe6d3")}</>) },
  { id: "fern", name: "Fern Hill", color: "#1f8a4c", content: art(<>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <g key={i} fill="#d7ee4f"><ellipse cx={100 - 34 + i * 2} cy={40 + i * 25} rx={34 - i * 2.4} ry="9" transform={`rotate(24 ${66 + i * 2} ${40 + i * 25})`} /><ellipse cx={134 - i * 2} cy={40 + i * 25} rx={34 - i * 2.4} ry="9" transform={`rotate(-24 ${134 - i * 2} ${40 + i * 25})`} /></g>)}<path d="M98 20h4v240h-4z" fill="#d7ee4f" />{big("FERN", 288, 30, "#d7ee4f")}</>) },
  { id: "noon", name: "Noon Bakery", color: "#f4822a", content: art(<><path d="M20 172a80 80 0 0 1 160 0Z" fill="#fff3dc" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${52 + i * 24} 172v-${44 + (2 - Math.abs(i - 2)) * 12}`} stroke="#f4822a" strokeWidth="7" strokeLinecap="round" />)}{big("NOON", 250, 58, "#5a1c06", 1.2)}</>) },
  { id: "vio", name: "Violet Hall", color: "#8a5cf0", content: art(<>{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${20 + i * 16} 300V${130 - i * 8 + i * 8}a${80 - i * 16} ${80 - i * 16} 0 0 1 ${160 - i * 32} 0V300`} fill={i % 2 ? "#8a5cf0" : "#f2dcff"} />)}{big("HALL", 38, 32, "#f2dcff")}</>) },
  { id: "post", name: "Paper Post", color: "#f3ead6", content: art(<><path d="M24 96h152v104H24Z" fill="#17151a" /><path d="m24 96 76 62 76-62" fill="none" stroke="#f3ead6" strokeWidth="6" /><circle cx="156" cy="70" r="26" fill="#e63a22" />{big("POST", 268, 58, "#17151a", 1.15)}</>) },
]

export default function CutoutCarouselDemo(props: Partial<CutoutCarouselProps>) {
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(700)
    for (let i = 0; i < 3; i++) {
      await hand.to([0.68, 0.5], 550)
      hand.down()
      await hand.to([i === 1 ? 0.22 : 0.4, 0.52], i === 1 ? 520 : 700)
      hand.up()
      await hand.wait(1100)
    }
  })
  return (
    <div ref={root} className="relative min-h-80 flex-1 overflow-hidden">
      <div className="absolute inset-0"><CutoutCarousel cards={CARDS} {...props} /></div>
      {cursor}
    </div>
  )
}
