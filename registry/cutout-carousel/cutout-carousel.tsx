"use client"

import { useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CutoutCard = { id: string; name: string; /** Colour of the paper. */ color: string; content: ReactNode }

export type CutoutCarouselProps = {
  /** Five or more. They repeat without an end. */
  cards: CutoutCard[]
  /** How many times a second the paper is cut again while it moves. */
  fps?: number
  /** How rough the paper at the sides is, 0 to 1. */
  rough?: number
  /** Width of the card in the middle. Without it, it fits the box. */
  size?: number
  onChange?: (index: number) => void
  onSelect?: (index: number) => void
  className?: string
}

/** From the middle card to the next one, in card widths. */
const SEAT = 1.172
const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2
const NX = 5
const NY = 8
/** Chance that stays the same for the same card, so its paper keeps its shape. */
const chance = (card: number, point: number) => {
  const v = Math.sin(card * 127.1 + point * 311.7 + 7.3) * 43758.5453
  return v - Math.floor(v)
}
/** Torn paper: points along the four edges, each pushed in. Two points in a row share a bite, so it bends instead of prickling. */
function torn(card: number, w: number, h: number, deep: number, stir: number) {
  if (deep < w * 0.004) return "none"
  let k = 0
  const bite = () => {
    const c = chance(card, k) * 0.7 + chance(card, k + 1) * 0.3
    k++
    return Math.max(0, c ** 1.5 + (Math.random() - 0.5) * stir) * deep
  }
  const points: string[] = []
  for (let i = 0; i < NX; i++) points.push(`${(i / NX) * w + (i ? 0 : bite())}px ${bite()}px`)
  for (let i = 0; i < NY; i++) points.push(`${w - bite()}px ${(i / NY) * h + (i ? 0 : bite())}px`)
  for (let i = NX; i > 0; i--) points.push(`${(i / NX) * w - (i < NX ? 0 : bite())}px ${h - bite()}px`)
  for (let i = NY; i > 0; i--) points.push(`${bite()}px ${(i / NY) * h - (i < NY ? 0 : bite())}px`)
  return `polygon(${points.join(",")})`
}
/** Two lines by hand around the middle seat, bent once on every side. */
const sketch = (w: number, h: number) =>
  [0, 1]
    .map((line) => {
      const j = (deep = 0.045) => (Math.random() - 0.5) * w * deep
      const out = line * w * 0.02
      const l = -out
      const r = w + out
      const b = h + out
      return `M${l + j()} ${l + j()}L${w * 0.5 + j(0.3)} ${l + j()}L${r + j()} ${l + j()}L${r + j()} ${h * 0.5 + j(0.6)}L${r + j()} ${b + j()}L${w * 0.5 + j(0.3)} ${b + j()}L${l + j()} ${b + j()}L${l + j()} ${h * 0.5 + j(0.6)}Z`
    })
    .join("")

/** A carousel of cut paper, with a frame by hand around the one in the middle. */
export function CutoutCarousel({ cards, fps = 9, rough = 0.6, size, onChange, onSelect, className }: CutoutCarouselProps) {
  const calm = useReducedMotion()
  const n = cards.length
  const root = useRef<HTMLDivElement>(null)
  const seats = useRef<(HTMLDivElement | null)[]>([])
  const lines = useRef<SVGPathElement>(null)
  const label = useRef<HTMLParagraphElement>(null)
  const pos = useRef({ now: 0, goal: 0, held: false })
  const drag = useRef<{ x: number; from: number; moved: boolean; time: number; speed: number } | null>(null)
  const [at, setAt] = useState(0)
  const [wide, setWide] = useState(0)
  const look = useRef({ fps, rough, calm })
  const told = useRef(onChange)
  useEffect(() => {
    look.current = { fps, rough, calm }
    told.current = onChange
  }, [fps, rough, calm, onChange])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setWide(size ?? Math.max(110, Math.min(300, el.clientWidth * 0.25, el.clientHeight * 0.44)))
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [size])

  useEffect(() => {
    if (!wide || !n) return
    const w = wide
    const h = wide * 1.5
    const step = w * 1.2
    let raf = 0
    let last = 0
    let cut = 0
    let drawn = ""
    let mark = -1
    let first = true
    const edges: string[] = []
    const paint = (time: number) => {
      raf = requestAnimationFrame(paint)
      const s = look.current
      const p = pos.current
      const gap = Math.min(50, time - last) / 1000
      last = time
      const moving = p.now !== p.goal
      const state = `${p.now} ${s.rough}`
      // At rest nothing moves and nothing is painted.
      if (!moving && drawn === state) return
      p.now = s.calm || Math.abs(p.goal - p.now) < 0.002 ? p.goal : p.now + (p.goal - p.now) * (1 - Math.exp(-gap / (p.held ? 0.035 : 0.16)))
      // The cards glide at the full rate. Only the scissors are slow.
      const snip = time - cut > 1000 / s.fps || p.now === p.goal || !edges.length
      if (snip) cut = time
      const stir = s.calm || p.now === p.goal ? 0 : 0.35
      seats.current.forEach((el, i) => {
        if (!el) return
        const off = wrap(i - p.now, n)
        const near = Math.max(0, 1 - Math.abs(off))
        const scale = 0.76 + near * 0.24
        // Neighbours leave some air around the big card.
        const x = off * step * 0.86 + Math.sign(off) * Math.min(1, Math.abs(off)) * w * 0.14
        el.style.visibility = Math.abs(off) > 3.4 ? "hidden" : "visible"
        el.style.transform = `translate(${x.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`
        el.style.zIndex = near > 0.5 ? "2" : "1"
        if (snip) edges[i] = torn(i, w, h, w * (1 - near) ** 1.3 * 0.3 * s.rough, stir)
        el.style.clipPath = edges[i]
      })
      if (!lines.current?.getAttribute("d") || (snip && !s.calm)) lines.current?.setAttribute("d", sketch(w * 1.04, h * 1.04))
      drawn = `${p.now} ${s.rough}`
      const next = ((Math.round(p.now) % n) + n) % n
      if (next !== mark) {
        mark = next
        setAt(next)
        if (told.current && !first) told.current(next)
        first = false
      }
    }
    raf = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(raf)
  }, [wide, n])

  // A new name comes in the colour of its paper.
  const color = cards[at]?.color
  useEffect(() => {
    label.current?.animate?.([{ color, offset: 0 }, { color, offset: 0.4 }, {}], 450)
  }, [color])

  const go = (by: number) => (pos.current.goal = Math.round(pos.current.goal) + by)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, from: pos.current.goal, moved: false, time: performance.now(), speed: 0 }
    pos.current.held = true
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (Math.abs(e.clientX - d.x) > 4) d.moved = true
    const to = d.from - (e.clientX - d.x) / (wide * SEAT)
    const now = performance.now()
    d.speed = d.speed * 0.5 + ((to - pos.current.goal) / Math.max(8, now - d.time)) * 500
    d.time = now
    pos.current.goal = to
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    pos.current.held = false
    if (!d) return
    if (d.moved) {
      // Held still before letting go: no throw.
      if (performance.now() - d.time > 90) d.speed = 0
      pos.current.goal = Math.round(pos.current.goal + Math.max(-1.4, Math.min(1.4, d.speed * 0.3)))
      return
    }
    const box = root.current?.getBoundingClientRect()
    if (!box) return
    const off = Math.round((e.clientX - box.left - box.width / 2) / (wide * SEAT))
    if (off) go(off)
    else onSelect?.(at)
  }
  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (by) {
      e.preventDefault()
      go(by)
    } else if (e.key === "Enter") onSelect?.(at)
  }
  const now = cards[at]
  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={now?.name}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={cn("relative size-full cursor-grab touch-pan-y overflow-hidden bg-background text-foreground outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring active:cursor-grabbing", className)}
    >
      <div className="absolute top-[46%] left-1/2" style={{ width: wide, height: wide * 1.5, marginLeft: -wide / 2, marginTop: -wide * 0.75, visibility: wide ? undefined : "hidden" }}>
        {cards.map((card, i) => (
          <div key={card.id} ref={(el) => void (seats.current[i] = el)} aria-hidden={i !== at} className="absolute inset-0 overflow-hidden [container-type:inline-size]" style={{ backgroundColor: card.color }}>
            {card.content}
          </div>
        ))}
        <svg aria-hidden className="pointer-events-none absolute z-[3] overflow-visible" style={{ left: "-2%", top: "-2%", width: "104%", height: "104%", color: now?.color }}>
          <path ref={lines} fill="none" stroke="currentColor" strokeWidth={Math.max(2, wide * 0.02)} strokeLinejoin="round" />
        </svg>
        <p ref={label} aria-live="polite" className="absolute top-full left-1/2 mt-[9%] w-max -translate-x-1/2 text-[15px] leading-[18px] font-medium">
          {now?.name}
          <span className="flex justify-between gap-3 tabular-nums"><span aria-hidden>→</span>{String(at + 1).padStart(3, "0")}</span>
        </p>
      </div>
    </div>
  )
}
