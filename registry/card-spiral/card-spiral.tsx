"use client"

/* eslint-disable @next/next/no-img-element */
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SpiralCard = { id: string; src: string; alt: string }

export type CardSpiralProps = {
  /** The spiral has no end: the cards come back. */
  cards: SpiralCard[]
  /** Cards in one turn. */
  turn?: number
  /** Height of one turn, in parts of a card. */
  rise?: number
  /** Radius, in parts of the width of a card. */
  radius?: number
  /** Blur of the far side, in px. */
  blur?: number
  /** Runs with the card that stands in front. */
  onChange?: (index: number) => void
  className?: string
}

const COPIES = 25

/** Cards on a spiral around an empty middle. Scroll or drag, and it turns and climbs at once. It always stops with a card in front. */
export function CardSpiral({ cards, turn = 9, rise = 1.75, radius = 1.62, blur = 2.5, onChange, className }: CardSpiralProps) {
  const root = useRef<HTMLDivElement>(null)
  const state = useRef({ at: 0, goal: 0, speed: 0, hold: null as null | { x: number; y: number; goal: number; moved: boolean }, rest: 0, stir: 0 })
  const wake = useRef(() => {})
  const change = useRef(onChange)
  const [front, setFront] = useState(0)
  useEffect(() => {
    change.current = onChange
  }, [onChange])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const seats = [...el.querySelectorAll<HTMLElement>("[data-seat]")]
    const pictures = seats.map((seat) => seat.querySelector("img")!)
    const n = cards.length
    let frame = 0
    let last = 0
    let shown = -1
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.033, (time - last) / 1000) : 1 / 60
      last = time
      const s = state.current
      // When the hand is off, the nearest card comes to the front.
      const goal = s.hold || time < s.rest ? s.goal : Math.round(s.goal)
      if (!s.hold && time >= s.rest) s.goal = goal
      if (calm) s.at = goal
      const k = s.hold ? 260 : 70
      for (let i = 0; i < 2; i++) {
        s.speed += ((goal - s.at) * k - s.speed * 2 * Math.sqrt(k) * 0.9) * (dt / 2)
        s.at += s.speed * (dt / 2)
      }
      const [W, H] = [el.clientWidth, el.clientHeight]
      const w = Math.min(W * 0.23, H * 0.31)
      const h = w * 1.25
      const base = Math.round(s.at) - Math.floor(seats.length / 2)
      const lean = Math.max(-1, Math.min(1, s.speed / 14))
      seats.forEach((seat, j) => {
        // A seat keeps its card while it is on the screen, so pictures never flash.
        const i = base + ((((j - base) % seats.length) + seats.length) % seats.length)
        const d = i - s.at
        const a = (d / turn) * Math.PI * 2
        const x = Math.sin(a) * w * radius
        const z = (Math.cos(a) - 1) * w * radius
        const y = (d / turn) * rise * h
        const near = (Math.cos(a) + 1) / 2
        const card = ((i % n) + n) % n
        if (seat.dataset.card !== String(card)) {
          seat.dataset.card = String(card)
          pictures[j].src = cards[card].src
          seat.setAttribute("aria-label", cards[card].alt)
        }
        seat.dataset.place = String(i)
        seat.style.width = `${w.toFixed(1)}px`
        seat.style.height = `${h.toFixed(1)}px`
        seat.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${((a * 180) / Math.PI).toFixed(2)}deg) rotateX(${(lean * -9).toFixed(2)}deg)`
        seat.style.zIndex = String(Math.round(near * 100))
        // Only the turn in front is in the light.
        const light = near ** 2.2 * Math.max(0, 1 - Math.max(0, Math.abs(d) - turn * 0.3) / (turn * 0.55))
        seat.style.setProperty("--veil", (0.8 * (1 - light)).toFixed(3))
        pictures[j].style.filter = light < 0.55 ? `blur(${((0.55 - light) * 1.8 * blur).toFixed(1)}px)` : ""
        seat.style.visibility = Math.abs(y) > H * 0.5 + h ? "hidden" : ""
      })
      const now = ((Math.round(s.at) % n) + n) % n
      if (now !== shown) {
        shown = now
        setFront(now)
        change.current?.(now)
      }
      if (s.hold || time < s.rest || Math.abs(goal - s.at) > 0.0008 || Math.abs(s.speed) > 0.004) frame = requestAnimationFrame(paint)
      else last = 0
    }
    wake.current = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      state.current.goal += e.deltaY / 170
      state.current.rest = performance.now() + 160
      wake.current()
    }
    el.addEventListener("wheel", wheel, { passive: false })
    const size = new ResizeObserver(() => wake.current())
    size.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      el.removeEventListener("wheel", wheel)
      wake.current = () => {}
    }
  }, [cards, turn, rise, radius, blur])

  const go = (to: number) => {
    state.current.goal = to
    state.current.rest = 0
    wake.current()
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = state.current
    if (!s.hold) return
    const by = s.hold.x - e.clientX + (s.hold.y - e.clientY) * 0.6
    if (!s.hold.moved && Math.abs(by) > 5) {
      s.hold.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (s.hold.moved) s.goal = s.hold.goal + by / (e.currentTarget.clientHeight * 0.2)
    wake.current()
  }
  const up = () => {
    const s = state.current
    if (!s.hold) return
    const { moved } = s.hold
    s.hold = null
    s.stir = moved ? performance.now() : 0
    if (moved) s.goal += Math.max(-6, Math.min(6, s.speed * 0.22))
    wake.current()
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    go(Math.round(state.current.goal) + by)
  }
  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={cards[front]?.alt}
      tabIndex={0}
      onKeyDown={keys}
      onPointerDown={(e) => e.button === 0 && ((state.current.hold = { x: e.clientX, y: e.clientY, goal: state.current.goal, moved: false }), wake.current())}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn("relative h-full w-full cursor-grab touch-none overflow-hidden bg-background outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing", className)}
      style={{ perspective: 1200 }}
    >
      {Array.from({ length: COPIES }, (_, i) => (
        <button
          key={i}
          type="button"
          data-seat
          tabIndex={-1}
          onClick={(e) => performance.now() - state.current.stir > 80 && go(Number(e.currentTarget.dataset.place))}
          className="absolute top-1/2 left-1/2 cursor-[inherit] overflow-hidden rounded-[8%] outline-none will-change-transform"
        >
          <img alt="" draggable={false} className="size-full object-cover" />
          <span aria-hidden className="absolute inset-0 bg-background opacity-(--veil)" />
        </button>
      ))}
      <span aria-live="polite" className="sr-only">{cards[front]?.alt}</span>
    </div>
  )
}
