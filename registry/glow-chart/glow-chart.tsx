"use client"

// Rebuilt from the price chart in Revolut (https://60fps.design/shots/revolut-graph-glow-drag-interaction). Only the video was used.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type GlowChartRange = {
  /** Word on the button, such as "1W". */
  label: string
  /** What the change is measured against, such as "past week". */
  since?: string
  /** Oldest first. `at` is a time in ms. */
  points: { at: number; value: number }[]
}

export type GlowChartProps = {
  title: string
  ranges: GlowChartRange[]
  /** The range on show. Leave it out and the piece keeps its own. */
  range?: number
  onRangeChange?: (range: number) => void
  /** Called with the point under the finger, or null when it is let go. */
  onScrub?: (point: { at: number; value: number } | null) => void
  /** Turns a value into words. */
  format?: (value: number) => string
  /** Turns a time into words. */
  formatTime?: (at: number, range: GlowChartRange) => string
  /** How bright the light is, 0 to 2. */
  glow?: number
  /** How late the light follows the finger, 0 to 2. */
  lag?: number
  /** Width of the line, in px. */
  thickness?: number
  /** The line and its light. */
  color?: string
  /** The middle of the light. White on dark, a deep `color` on light by default. */
  hotColor?: string
  /** A change upwards. */
  upColor?: string
  /** A change downwards. */
  downColor?: string
  className?: string
}

const N = 220

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** Points to `N` even steps, with soft corners between them. */
function even(points: { value: number }[]) {
  const v = points.map((p) => p.value)
  const at = (i: number) => v[Math.min(v.length - 1, Math.max(0, i))]
  return Array.from({ length: N }, (_, i) => {
    const x = (i / (N - 1)) * (v.length - 1)
    const k = Math.floor(x)
    const t = x - k
    // Steepness is held back at every peak, so the line never runs past the data.
    const slope = (j: number) => {
      const [a, b] = [at(j) - at(j - 1), at(j + 1) - at(j)]
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    }
    return (2 * t ** 3 - 3 * t * t + 1) * at(k) + (t ** 3 - 2 * t * t + t) * slope(k) + (-2 * t ** 3 + 3 * t * t) * at(k + 1) + (t ** 3 - t * t) * slope(k + 1)
  })
}

/**
 * A price line that goes dark when you touch it, except for one bright spot that runs after your finger.
 * Hold still for a moment and a second line stays there, so you can read the change between two points.
 */
export function GlowChart({
  title,
  ranges,
  range: rangeProp,
  onRangeChange,
  onScrub,
  format = (v) => v.toLocaleString("en-US", { style: "currency", currency: "USD" }),
  formatTime = (at) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }),
  glow = 1,
  lag = 1,
  thickness = 2.5,
  color = "#2ee6a6",
  hotColor,
  upColor = "#18b67d",
  downColor = "#f0405a",
  className,
}: GlowChartProps) {
  const still = useStill()
  const id = useId()
  const [own, setOwn] = useState(0)
  const index = Math.min(ranges.length - 1, rangeProp ?? own)
  const range = ranges[index]
  const { points } = range
  const [at, setAt] = useState<number | null>(null)
  const [pin, setPin] = useState<number | null>(null)
  const plot = useRef<HTMLDivElement>(null)
  const lines = useRef<(SVGPathElement | null)[]>([])
  const spots = useRef<(SVGRadialGradientElement | null)[]>([])
  const dot = useRef<HTMLSpanElement>(null)
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wake = useRef<() => void>(() => {})
  const goal = useMemo(() => {
    const y = even(points)
    const [lo, hi] = [Math.min(...points.map((p) => p.value)), Math.max(...points.map((p) => p.value))]
    return { lo, hi, y: y.map((v) => (hi === lo ? 0.5 : (v - lo) / (hi - lo))) }
  }, [points])
  const s = useRef({ y: null as number[] | null, x: 1, vx: 0, tail: 1, on: 0, w: 1, h: 1 })
  const latest = useRef({ goal, at, points, still, glow, lag, format })
  useEffect(() => {
    latest.current = { goal, at, points, still, glow, lag, format }
    wake.current()
  })
  useEffect(() => () => clearTimeout(hold.current), [])

  useEffect(() => {
    let frame = 0
    let last = 0
    const step = (now: number) => {
      const o = latest.current
      const m = s.current
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000)
      last = now
      const y = (m.y ??= o.goal.y.slice())
      const morph = o.still ? 1 : 1 - Math.exp(-dt * 9)
      let far = 0
      for (let i = 0; i < N; i++) {
        y[i] += (o.goal.y[i] - y[i]) * morph
        far = Math.max(far, Math.abs(o.goal.y[i] - y[i]))
      }
      const count = Math.max(1, o.points.length - 1)
      const to = o.at === null ? 1 : o.at / count
      const quick = 260 / (0.35 + o.lag) ** 2
      if (o.still || o.lag <= 0) {
        m.x = to
        m.vx = 0
        m.tail = to
      } else
        for (let i = 0; i < 3; i++) {
          m.vx += ((to - m.x) * quick - m.vx * 1.75 * Math.sqrt(quick)) * (dt / 3)
          m.x += m.vx * (dt / 3)
          m.tail += (m.x - m.tail) * (1 - Math.exp((-dt / 3) * (13 / (0.35 + o.lag))))
        }
      m.on += ((o.at === null ? 0 : 1) - m.on) * (o.still ? 1 : 1 - Math.exp(-dt * 12))
      const { w, h } = m
      const place = (x: number) => {
        const k = Math.min(1, Math.max(0, x)) * (N - 1)
        const i = Math.min(N - 2, Math.floor(k))
        return [k / (N - 1) * w, (1 - (y[i] + (y[i + 1] - y[i]) * (k - i))) * h]
      }
      let d = ""
      for (let i = 0; i < N; i++) d += `${i ? "L" : "M"}${((i / (N - 1)) * w).toFixed(1)} ${((1 - y[i]) * h).toFixed(1)}`
      for (const line of lines.current) line?.setAttribute("d", d)
      // The light is a round lamp that only the line can catch. Its tail is a second, slower lamp.
      const reach = Math.min(64, w * 0.13)
      ;[m.x, (m.x + m.tail) / 2, m.tail].forEach((x, i) => {
        const [cx, cy] = place(x)
        const spot = spots.current[i]
        spot?.setAttribute("cx", `${cx}`)
        spot?.setAttribute("cy", `${cy}`)
        spot?.setAttribute("r", `${reach * [1, 0.72, 0.5][i] * (0.55 + 0.45 * m.on)}`)
      })
      const box = plot.current
      if (box) {
        box.style.setProperty("--on", m.on.toFixed(3))
        const [cx, cy] = place(m.x)
        if (dot.current) dot.current.style.transform = `translate(${cx}px,${cy}px)`
      }
      const done = far < 0.0005 && Math.abs(to - m.x) < 0.0003 && Math.abs(m.vx) < 0.002 && Math.abs(m.x - m.tail) < 0.0005 && (o.at === null ? m.on < 0.004 : m.on > 0.996)
      frame = done ? 0 : requestAnimationFrame(step)
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const watch = new ResizeObserver(([e]) => {
      s.current.w = e.contentRect.width
      s.current.h = e.contentRect.height
      wake.current()
    })
    watch.observe(plot.current!)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
      wake.current = () => {}
    }
  }, [])

  const pick = useCallback(
    (next: number | null) => {
      setAt(next)
      onScrub?.(next === null ? null : points[next])
    },
    [onScrub, points],
  )
  const wait = (i: number) => {
    clearTimeout(hold.current)
    if (pin === null) hold.current = setTimeout(() => setPin(i), 520)
  }
  const follow = (e: PointerEvent) => {
    const r = plot.current!.getBoundingClientRect()
    const i = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (points.length - 1))
    if (i === at) return
    pick(i)
    if (e.buttons) wait(i)
    else clearTimeout(hold.current)
  }
  const leave = () => {
    clearTimeout(hold.current)
    setPin(null)
    pick(null)
  }
  const choose = (i: number) => {
    leave()
    setOwn(i)
    onRangeChange?.(i)
  }
  const keys = (e: KeyboardEvent) => {
    const now = at ?? points.length - 1
    const by = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10, Home: -Infinity, End: Infinity }[e.key]
    if (by !== undefined) {
      e.preventDefault()
      pick(Math.min(points.length - 1, Math.max(0, now + by * (e.shiftKey ? 5 : 1))))
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      setPin(pin === null ? now : null)
      if (at === null) pick(now)
    } else if (e.key === "Escape" && at !== null) {
      e.stopPropagation()
      leave()
    }
  }

  const here = points[at ?? points.length - 1]
  const base = pin === null ? points[0] : points[pin]
  const change = here.value - base.value
  const share = base.value ? (change / base.value) * 100 : 0
  const x = (i: number) => `${(i / (points.length - 1)) * 100}%`
  const when = at === null ? (range.since ?? range.label) : pin === null ? formatTime(here.at, range) : `${formatTime(points[Math.min(pin, at)].at, range)} to ${formatTime(points[Math.max(pin, at)].at, range)}`

  return (
    <div
      className={cn("relative flex flex-col text-[14px] text-foreground select-none [--hot:color-mix(in_oklab,var(--line)_70%,black)] dark:[--hot:#fff]", className)}
      style={{ "--line": color, "--glow": glow, "--way": change < 0 ? downColor : upColor, ...(hotColor && { "--hot": hotColor }) } as CSSProperties}
    >
      <div className="px-(--side,1.4em)">
        <p className="text-[1.05em] font-medium text-muted-foreground">{title}</p>
        <p className="mt-[.1em] text-[2.9em] leading-[1.15] font-semibold tracking-[-.045em] tabular-nums">
          {format(here.value)}
        </p>
        <p className="mt-[.25em] flex flex-wrap items-center gap-x-[.6em] tabular-nums">
          <span className="flex items-center gap-[.35em] font-medium text-(--way)">
            <svg aria-hidden viewBox="0 0 10 8" className={cn("size-[.62em] fill-current transition-transform duration-300 motion-reduce:transition-none", change < 0 && "rotate-180")}>
              <path d="M5 0 10 8H0Z" />
            </svg>
            {format(Math.abs(change))} ({Math.abs(share).toFixed(2)}%)
          </span>
          <span className="text-muted-foreground">{when}</span>
        </p>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${title}, ${range.since ?? range.label}`}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={at ?? points.length - 1}
        aria-valuetext={`${format(here.value)}, ${when}`}
        onKeyDown={keys}
        onBlur={leave}
        onPointerDown={(e) => {
          if (e.button) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const r = plot.current!.getBoundingClientRect()
          const i = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (points.length - 1))
          setPin(null)
          pick(i)
          clearTimeout(hold.current)
          hold.current = setTimeout(() => setPin(i), 520)
        }}
        onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && follow(e)}
        onPointerUp={(e) => {
          clearTimeout(hold.current)
          setPin(null)
          if (e.pointerType !== "mouse") leave()
        }}
        onPointerCancel={leave}
        onPointerLeave={(e) => !e.currentTarget.hasPointerCapture(e.pointerId) && leave()}
        className="relative mt-[1.6em] min-h-0 flex-1 cursor-crosshair touch-pan-y rounded-[.6em] py-[1.4em] outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <div ref={plot} className="relative mr-[.45em] h-full" style={{ "--on": 0 } as CSSProperties}>
          {pin !== null && at !== null && <span aria-hidden className="absolute -inset-y-[1.4em] bg-(--way)/12" style={{ left: x(Math.min(pin, at)), width: `${(Math.abs(pin - at) / (points.length - 1)) * 100}%` }} />}
          <svg aria-hidden className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
            <defs>
              {[1, 0.75, 0.5].map((power, i) => (
                <radialGradient key={i} id={`${id}-${i}`} ref={(el) => void (spots.current[i] = el)} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="var(--hot)" stopOpacity={power} />
                  <stop offset=".35" stopColor="var(--hot)" stopOpacity={power * 0.75} />
                  <stop offset=".62" stopColor="var(--line)" stopOpacity={power * 0.6} />
                  <stop offset="1" stopColor="var(--line)" stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>
            <path ref={(el) => void (lines.current[0] = el)} stroke="var(--line)" strokeWidth={thickness} style={{ opacity: "calc(1 - .62 * var(--on))" }} className="saturate-[.8]" />
            <g style={{ opacity: "calc(var(--on) * min(1, var(--glow)))" }}>
              <path ref={(el) => void (lines.current[1] = el)} stroke={`url(#${id}-0)`} strokeWidth={thickness * 7} style={{ filter: `blur(${thickness * 4.2}px)`, stroke: `url(#${id}-0)`, opacity: "min(1, var(--glow) * .8)" }} />
              <path ref={(el) => void (lines.current[2] = el)} stroke={`url(#${id}-0)`} strokeWidth={thickness * 3} style={{ filter: `blur(${thickness * 1.5}px)` }} />
              <path ref={(el) => void (lines.current[3] = el)} stroke={`url(#${id}-2)`} strokeWidth={thickness * 0.9} />
              <path ref={(el) => void (lines.current[4] = el)} stroke={`url(#${id}-1)`} strokeWidth={thickness * 1.1} />
              <path ref={(el) => void (lines.current[5] = el)} stroke={`url(#${id}-0)`} strokeWidth={thickness * 1.45} />
            </g>
          </svg>
          {at !== null && <span aria-hidden className="absolute -inset-y-[1.4em] w-px bg-foreground/45" style={{ left: x(at) }} />}
          {pin !== null && <span aria-hidden className="absolute -inset-y-[1.4em] w-px bg-[repeating-linear-gradient(var(--foreground)_0_4px,transparent_4px_8px)] opacity-60" style={{ left: x(pin) }} />}
          <span ref={dot} aria-hidden className="absolute top-0 left-0" style={{ opacity: "calc(1 - var(--on))" }}>
            <span className="absolute size-[.7em] -translate-1/2 rounded-full bg-(--line) shadow-[0_0_1em_var(--line)]" />
            <span className="absolute -mt-[.35em] -ml-[.35em] size-[.7em] animate-ping rounded-full bg-(--line)/50 motion-reduce:hidden" />
          </span>
        </div>
        {(["hi", "lo"] as const).map((side) => (
          <span key={side} aria-hidden className={cn("pointer-events-none absolute right-(--side,1.4em) text-[.78em] text-muted-foreground tabular-nums", side === "hi" ? "top-0" : "bottom-0")}>
            {format(goal[side])}
          </span>
        ))}
      </div>
      {ranges.length > 1 && (
        <div role="group" aria-label="Range" className="mx-(--side,1.4em) mt-[1em] flex rounded-full bg-muted p-[.25em]">
          {ranges.map((r, i) => (
            <button
              key={r.label}
              type="button"
              aria-pressed={i === index}
              onClick={() => choose(i)}
              className="h-[2.3em] flex-1 cursor-pointer rounded-full text-[.93em] font-medium text-muted-foreground outline-ring transition-colors duration-200 hover:text-foreground focus-visible:outline-2 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-foreground/14"
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
