"use client"

// Shaped by the Wave Slider of Shiv (https://x.com/shiv_visual/status/2018612499625787881).
// Copia's own: the bars are real water. Dragging pushes a wave ahead and leaves ripples behind.

import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type WaveSliderProps = {
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** Name read by screen readers. */
  label: string
  /** Text in the valley, and what screen readers say. */
  format?: (value: number) => string
  /** Filled bars. */
  color?: string
  /** How many bars. They thin out by themselves when there is no room. */
  bars?: number
  /** How strongly a drag stirs the water. 0 is still. */
  splash?: number
  /** Keeps the bars tall when nobody points at it. */
  alwaysOpen?: boolean
  disabled?: boolean
  className?: string
}

const HEIGHT = 112
const FLOOR = 104 // where the bars stand
const TALL = 52
const SHORT = 9
const GAP = 6 // least distance between two bars (px)

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** A slider made of bars that dip under your finger and ripple like water. */
export function WaveSlider({ value, defaultValue, onValueChange, min = 0, max = 100, step = 1, label, format = String, color = "#0a84ff", bars = 56, splash = 1, alwaysOpen = false, disabled = false, className }: WaveSliderProps) {
  const [own, setOwn] = useState(defaultValue ?? min)
  const current = clamp(value ?? own, min, max)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPathElement>(null)
  const fade = useRef<SVGLinearGradientElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const water = useRef({ width: 0, count: 0, u: new Float32Array(0), v: new Float32Array(0), at: 0, speed: 0, open: 0, openSpeed: 0, held: false, over: false, focus: false, moved: 0, frame: 0, last: 0, ready: false })
  const goal = useRef({ share: 0, splash, alwaysOpen })

  const draw = useCallback(function draw(now: number) {
    const w = water.current
    w.frame = 0
    if (!line.current || !tag.current || !fade.current || !w.width) return
    const dt = Math.min(0.032, w.last ? (now - w.last) / 1000 : 1 / 60)
    w.last = now
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const { share, splash, alwaysOpen } = goal.current
    const n = w.count
    const space = (w.width - 4) / (n - 1)
    const last = w.at
    if (calm || !w.ready) {
      w.at = share
      w.speed = 0
      w.ready = true
    }
    const wanted = w.held || w.over || w.focus || alwaysOpen || now - w.moved < 700 ? 1 : 0
    const steps = Math.max(1, Math.round(dt / 0.004))
    const h = dt / steps
    // One valley, as wide as a thumb whatever the number of bars.
    const reach = 25 / space
    for (let s = 0; s < steps; s++) {
      if (!calm) {
        w.speed += ((share - w.at) * 520 - w.speed * 36) * h
        w.at += w.speed * h
      }
      w.openSpeed += ((wanted - w.open) * 380 - w.openSpeed * 30) * h
      w.open += w.openSpeed * h
      const thumb = w.at * (n - 1)
      const push = calm ? 0 : clamp(w.speed * (n - 1), -90, 90) * splash
      for (let i = 0; i < n; i++) {
        const d = (i - thumb) / reach
        const dip = -0.9 * Math.exp(-d * d)
        // Water piles up ahead of the thumb and is dragged down behind it.
        const bow = push * 0.95 * d * Math.exp(-d * d * 0.6)
        const left = w.u[i ? i - 1 : 0]
        const right = w.u[i < n - 1 ? i + 1 : n - 1]
        const pull = calm ? 0 : 5200 / (space * space) * (left + right - 2 * w.u[i])
        w.v[i] += (pull + (dip - w.u[i]) * (150 + 500 * Math.exp(-d * d)) + bow) * h
        w.v[i] *= Math.exp(-h * (calm ? 60 : 7.5))
      }
      for (let i = 0; i < n; i++) w.u[i] = clamp(w.u[i] + w.v[i] * h, -0.96, 0.42)
    }
    const open = clamp(w.open, 0, 1.15)
    const body = SHORT + (TALL - SHORT) * open
    let d = ""
    let stir = Math.abs(share - w.at) * 40 + Math.abs(wanted - w.open) + Math.abs(w.openSpeed) * 0.1
    for (let i = 0; i < n; i++) {
      const tall = Math.max(0.1, body * (1 + w.u[i] * open))
      const x = 2 + i * space
      const y = FLOOR - 2 - (TALL - body) * 0.5 * (1 - open)
      d += `M${x.toFixed(2)} ${y.toFixed(2)}V${(y - tall).toFixed(2)}`
      stir += Math.abs(w.v[i]) * 0.05
    }
    line.current.setAttribute("d", d)
    const x = 2 + w.at * (w.width - 4)
    fade.current.setAttribute("x1", String(x - 13))
    fade.current.setAttribute("x2", String(x + 5))
    // The number floats in the valley and leans back when it is pulled.
    const lean = calm ? 0 : clamp(w.speed * -11, -13, 13)
    const half = tag.current.offsetWidth / 2
    tag.current.style.transform = `translate(${clamp(x, Math.min(half, w.width / 2), Math.max(w.width - half, w.width / 2)) - half}px, ${(1 - open) * 26}px) rotate(${lean}deg) scale(${0.72 + 0.28 * Math.min(open, 1.1)})`
    if (stir > 0.012 || Math.abs(last - w.at) > 1e-5 || now - w.moved < 760) w.frame = requestAnimationFrame(draw)
    else w.last = 0
  }, [])

  const wake = useCallback(() => {
    water.current.frame ||= requestAnimationFrame(draw)
  }, [draw])

  useEffect(() => {
    const share = max > min ? (current - min) / (max - min) : 0
    if (water.current.ready && share !== goal.current.share) water.current.moved = performance.now()
    goal.current = { share, splash, alwaysOpen }
    wake()
  }, [current, min, max, splash, alwaysOpen, wake])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const w = water.current
    const fit = () => {
      const width = el.clientWidth
      const count = clamp(Math.min(bars, Math.floor((width - 4) / GAP) + 1), 8, 400)
      if (count !== w.count) {
        w.u = new Float32Array(count)
        w.v = new Float32Array(count)
      }
      w.width = width
      w.count = count
      wake()
    }
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    fit()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(w.frame)
      w.frame = 0
    }
  }, [bars, wake])

  const change = (next: number) => {
    const digits = (String(step).split(".")[1] ?? "").length
    const snapped = clamp(Number((Math.round((next - min) / step) * step + min).toFixed(digits)), min, max)
    if (snapped === current) return
    if (value === undefined) setOwn(snapped)
    onValueChange?.(snapped)
  }

  const follow = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect()
    change(min + clamp((event.clientX - box.left) / box.width, 0, 1) * (max - min))
  }

  const keys = (event: KeyboardEvent) => {
    const big = (max - min) / 10
    const by: Record<string, number> = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big, Home: -Infinity, End: Infinity }
    if (disabled || !(event.key in by)) return
    event.preventDefault()
    change(clamp(current + by[event.key], min, max))
  }

  const mark = (key: "held" | "over" | "focus", on: boolean) => {
    water.current[key] = on
    wake()
  }

  return (
    <div
      ref={root}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-valuetext={format(current)}
      aria-disabled={disabled || undefined}
      onKeyDown={keys}
      onFocus={(e) => mark("focus", e.currentTarget.matches(":focus-visible"))}
      onBlur={() => mark("focus", false)}
      onPointerEnter={(e) => e.pointerType === "mouse" && !disabled && mark("over", true)}
      onPointerLeave={() => mark("over", false)}
      onPointerDown={(e) => {
        if (disabled || e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        mark("held", true)
        follow(e)
      }}
      onPointerMove={(e) => water.current.held && follow(e)}
      onPointerUp={() => mark("held", false)}
      onPointerCancel={() => mark("held", false)}
      onLostPointerCapture={() => mark("held", false)}
      className={cn("relative w-full cursor-grab touch-pan-y rounded-xl select-none outline-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring aria-disabled:pointer-events-none aria-disabled:opacity-50", className)}
      style={{ height: HEIGHT }}
    >
      <svg aria-hidden className="absolute inset-0 size-full overflow-visible text-foreground">
        <defs>
          <linearGradient ref={fade} id={id} gradientUnits="userSpaceOnUse" x1={0} x2={1} y1={0} y2={0}>
            <stop offset="0" stopColor={color} />
            <stop offset="1" stopColor="currentColor" stopOpacity={0.2} />
          </linearGradient>
        </defs>
        <path ref={line} fill="none" stroke={`url(#${id})`} strokeWidth={3} strokeLinecap="round" />
      </svg>
      <div ref={tag} aria-hidden className="pointer-events-none absolute top-4 left-0 origin-bottom rounded-full px-1.5 text-xl leading-7 font-semibold tracking-tight whitespace-nowrap tabular-nums will-change-transform">
        {format(current)}
      </div>
    </div>
  )
}
