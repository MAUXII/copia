"use client"

import { useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CutoutCard = { id: string; name: string; /** Colour of the paper. */ color: string; content: ReactNode }

export type CutoutCarouselProps = {
  /** Five or more. They repeat without an end. */
  cards: CutoutCard[]
  /** Pictures a second. Low is the point. */
  fps?: number
  /** How rough the paper at the sides is, 0 to 1. */
  rough?: number
  /** Width of the card in the middle. Without it, it fits the box. */
  size?: number
  onChange?: (index: number) => void
  onSelect?: (index: number) => void
  className?: string
}

const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2
/** Torn paper: points along the four edges, each pushed in by chance. */
function torn(w: number, h: number, deep: number) {
  const points: string[] = []
  // Almost whole: a clean card.
  if (deep < w * 0.02) return "none"
  const nx = 4
  const ny = 6
  const bite = () => Math.random() ** 1.6 * deep
  for (let i = 0; i < nx; i++) points.push(`${((i + Math.random() * 0.4) / nx) * w}px ${bite()}px`)
  for (let i = 0; i < ny; i++) points.push(`${w - bite()}px ${((i + Math.random() * 0.4) / ny) * h}px`)
  for (let i = nx; i > 0; i--) points.push(`${((i - Math.random() * 0.4) / nx) * w}px ${h - bite()}px`)
  for (let i = ny; i > 0; i--) points.push(`${bite()}px ${((i - Math.random() * 0.4) / ny) * h}px`)
  return `polygon(${points.join(",")})`
}
/** Two lines by hand around the middle seat. */
const sketch = (w: number, h: number) =>
  [0, 1]
    .map(() => {
      const j = () => (Math.random() - 0.5) * w * 0.055
      return `M${j()} ${j()}L${w + j()} ${j()}L${w + j()} ${h + j()}L${j()} ${h + j()}Z`
    })
    .join("")

/** A carousel of cut paper, played at a few pictures a second. */
export function CutoutCarousel({ cards, fps = 9, rough = 0.6, size, onChange, onSelect, className }: CutoutCarouselProps) {
  const calm = useReducedMotion()
  const n = cards.length
  const root = useRef<HTMLDivElement>(null)
  const seats = useRef<(HTMLDivElement | null)[]>([])
  const lines = useRef<SVGPathElement>(null)
  const frame = useRef<SVGSVGElement>(null)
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
    let mark = -1
    const paint = (time: number) => {
      raf = requestAnimationFrame(paint)
      const s = look.current
      const p = pos.current
      const far = Math.abs(p.goal - p.now) > 0.004
      // At rest the paper still trembles, but more slowly.
      if (time - last < 1000 / (far || p.held ? s.fps : s.calm ? 4 : s.fps * 0.45)) return
      last = time
      p.now = s.calm || Math.abs(p.goal - p.now) < 0.012 ? p.goal : p.now + (p.goal - p.now) * (p.held ? 0.85 : 0.5)
      seats.current.forEach((el, i) => {
        if (!el) return
        const off = wrap(i - p.now, n)
        const near = Math.max(0, 1 - Math.abs(off))
        const scale = 0.74 + near * 0.26
        // Neighbours leave some air around the big card.
        const x = off * step * 0.86 + Math.sign(off) * Math.min(1, Math.abs(off)) * w * 0.14
        el.style.visibility = Math.abs(off) > 3.4 ? "hidden" : "visible"
        const shake = s.calm ? 0 : (1 - near) * s.rough * 5
        el.style.transform = `translate(${(x + (Math.random() - 0.5) * shake).toFixed(1)}px, ${((Math.random() - 0.5) * shake).toFixed(1)}px) scale(${scale}) rotate(${((Math.random() - 0.5) * shake * 0.5).toFixed(2)}deg)`
        el.style.zIndex = near > 0.5 ? "2" : "1"
        el.style.clipPath = torn(w, h, w * (0.004 + (1 - near) * 0.24 * s.rough))
      })
      if (!s.calm || !lines.current?.getAttribute("d")) lines.current?.setAttribute("d", sketch(w * 1.04, h * 1.04))
      const next = ((Math.round(p.now) % n) + n) % n
      if (next !== mark) {
        mark = next
        setAt(next)
        if (last) told.current?.(next)
      }
    }
    raf = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(raf)
  }, [wide, n])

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
    const to = d.from - (e.clientX - d.x) / (wide * 1.06)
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
      pos.current.goal = Math.round(pos.current.goal + Math.max(-1.4, Math.min(1.4, d.speed * 0.3)))
      return
    }
    const box = root.current?.getBoundingClientRect()
    if (!box) return
    const off = Math.round((e.clientX - box.left - box.width / 2) / (wide * 1.06))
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
        <svg ref={frame} aria-hidden className="pointer-events-none absolute z-[3] overflow-visible" style={{ left: "-2%", top: "-2%", width: "104%", height: "104%", color: now?.color }}>
          <path ref={lines} fill="none" stroke="currentColor" strokeWidth={Math.max(2, wide * 0.014)} strokeLinejoin="round" />
        </svg>
        <p aria-live="polite" className="absolute top-full left-1/2 mt-[9%] w-max -translate-x-1/2 text-[15px] leading-[18px] font-medium">
          {now?.name}
          <span className="flex justify-between gap-3 tabular-nums"><span aria-hidden>→</span>{String(at + 1).padStart(3, "0")}</span>
        </p>
      </div>
    </div>
  )
}
