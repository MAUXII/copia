"use client"

/* eslint-disable @next/next/no-img-element */
import { ArrowLeft, ArrowRight } from "lucide-react"
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CascadeSlide = { id: string; src: string; alt: string; title: string }

export type CascadingSliderProps = {
  /** At least five. They go around without an end. */
  slides: CascadeSlide[]
  value?: number
  defaultValue?: number
  onValueChange?: (index: number) => void
  /** Width of the slide in the middle, in parts of the whole. */
  wide?: number
  gap?: number
  /** Width over height of the whole. */
  ratio?: number
  className?: string
}

const mod = (n: number, m: number) => ((n % m) + m) % m

/** One wide photo in the middle. Its neighbours get thin and turn into strips, and each one opens as it comes in. */
export function CascadingSlider({ slides, value, defaultValue = 0, onValueChange, wide = 0.6, gap = 10, ratio = 2.55, className }: CascadingSliderProps) {
  const [own, setOwn] = useState(defaultValue)
  const now = value ?? own
  const stage = useRef<HTMLDivElement>(null)
  /** A number without end, so the way around is always the short one. */
  const goal = useRef(now)
  const wake = useRef(() => {})
  const grab = useRef<{ x: number; at: number; moved: boolean } | null>(null)
  const n = slides.length

  useEffect(() => {
    let by = mod(now - goal.current, n)
    if (by > n / 2) by -= n
    goal.current += by
    if (!grab.current) goal.current = Math.round(goal.current)
    wake.current()
  }, [now, n])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const cards = [...el.children] as HTMLElement[]
    let at = goal.current
    let speed = 0
    let frame = 0
    let last = 0
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.032, (time - last) / 1000) : 1 / 60
      last = time
      if (calm) at = goal.current
      const k = grab.current ? 900 : 130
      for (let i = 0; i < 2; i++) {
        speed += ((goal.current - at) * k - speed * 2 * Math.sqrt(k) * 0.96) * (dt / 2)
        at += speed * (dt / 2)
      }
      const W = el.clientWidth
      // Widths by distance from the middle: wide, narrow, strip, nothing. Together they fill the stage.
      const narrow = (W * (1 - wide) - gap * 4) / 2 * 0.73
      const strip = (W * (1 - wide) - gap * 4) / 2 * 0.27
      const sizes = [W * wide, narrow, strip, 0, 0]
      const width = (d: number) => {
        const a = Math.min(3.999, Math.abs(d))
        const i = Math.floor(a)
        return sizes[i] + (sizes[i + 1] - sizes[i]) * (a - i)
      }
      // From the middle outwards, so the row stays centred.
      const base = Math.floor(at)
      const seat = new Map<number, [number, number]>()
      let x = 0
      for (let i = base - 3; i <= base + 4; i++) {
        const w = width(i - at)
        seat.set(i, [x, w])
        x += w + (w > 0.5 ? gap : gap * (w / 0.5))
      }
      const middle = (i: number) => seat.get(i)![0] + seat.get(i)![1] / 2
      const shift = W / 2 - (middle(base) + (middle(base + 1) - middle(base)) * (at - base))
      cards.forEach((card, i) => {
        let near = i + Math.round((at - i) / n) * n
        if (!seat.has(near)) near = base
        const mine = seat.has(near) && mod(near, n) === i ? seat.get(near)! : [0, 0]
        const away = Math.abs(near - at)
        card.style.visibility = mine[1] < 0.6 ? "hidden" : ""
        card.style.width = `${mine[1].toFixed(2)}px`
        card.style.transform = `translate3d(${(mine[0] + shift).toFixed(2)}px, 0, 0)`
        card.style.setProperty("--open", Math.max(0, 1 - away * 2.4).toFixed(3))
      })
      if (Math.abs(goal.current - at) > 0.0004 || Math.abs(speed) > 0.002 || grab.current) frame = requestAnimationFrame(paint)
      else last = 0
    }
    wake.current = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const observer = new ResizeObserver(() => wake.current())
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      wake.current = () => {}
    }
  }, [n, wide, gap])

  const go = (by: number) => {
    const next = mod(now + by, n)
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  const down = (e: PointerEvent) => {
    if (e.button) return
    grab.current = { x: e.clientX, at: goal.current, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g) return
    if (!g.moved && Math.abs(e.clientX - g.x) > 5) {
      g.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (g.moved) goal.current = g.at - (e.clientX - g.x) / (e.currentTarget.clientWidth * 0.42)
    wake.current()
  }
  const up = (e: PointerEvent) => {
    const g = grab.current
    grab.current = null
    if (!g?.moved) return
    const by = g.at - (e.clientX - g.x) / (stage.current!.clientWidth * 0.42) - g.at
    // A short, clear pull is enough for one step.
    const steps = Math.abs(by) < 0.12 ? 0 : Math.sign(by) * Math.max(1, Math.round(Math.abs(by)))
    goal.current = Math.round(g.at) + steps
    if (steps) {
      const next = mod(goal.current, n)
      if (value === undefined) setOwn(next)
      onValueChange?.(next)
    }
    wake.current()
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    go(e.key === "ArrowLeft" ? -1 : 1)
  }
  const button = "grid size-10 cursor-pointer place-items-center rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
  return (
    <section aria-roledescription="carousel" aria-label="Photos" onKeyDown={keys} className={cn("w-full text-foreground", className)}>
      <div ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="relative w-full [container-type:inline-size] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing" style={{ aspectRatio: ratio }}>
        {slides.map((slide, i) => (
          <button
            key={slide.id}
            type="button"
            tabIndex={i === now ? 0 : -1}
            aria-label={slide.title}
            aria-current={i === now}
            onClick={() => {
              if (grab.current?.moved) return
              let by = mod(i - now, n)
              if (by > n / 2) by -= n
              if (by) go(by)
            }}
            className="absolute inset-y-0 left-0 cursor-[inherit] overflow-hidden rounded-lg bg-muted text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {/* The photo is as big as the widest seat and stands still. Only the window over it opens. */}
            <img src={slide.src} alt="" draggable={false} className="absolute top-0 left-1/2 h-full max-w-none -translate-x-1/2 object-cover" style={{ width: `calc(100cqw * ${wide})`, minWidth: "100%" }} />
            <span className="absolute inset-0 bg-linear-to-t from-black/55 via-black/0 via-45% to-transparent opacity-(--open)" />
            <span className="absolute bottom-[7%] left-[5%] text-[clamp(16px,2.6cqw,26px)] font-medium tracking-[-0.03em] whitespace-nowrap text-white opacity-(--open)">{slide.title}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className={button}><ArrowLeft className="size-4.5" /></button>
        <button type="button" aria-label="Next photo" onClick={() => go(1)} className={button}><ArrowRight className="size-4.5" /></button>
      </div>
      <p aria-live="polite" className="sr-only">{slides[now].title}</p>
    </section>
  )
}
