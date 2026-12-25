"use client"

// Shaped by the Distorted Link Effects of Codrops (https://tympanus.net/Development/DistortedLinkEffects/).
// The pen here is Copia's own: each mark is drawn stroke by stroke, never the same twice, and boils while it stays.

import { type AnchorHTMLAttributes, useCallback, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type ScribbleMark = "underline" | "circle" | "strike" | "box" | "highlight" | "wave" | "scratch" | "burst"

export type ScribbleLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** What the pen does. */
  mark?: ScribbleMark
  /** Ink. */
  color?: string
  /** Width of the pen (px). The highlight uses the height of the text instead. */
  nib?: number
  /** Time to draw the mark (ms). */
  duration?: number
  /** Redraws the mark by hand a few times a second while it shows. */
  boil?: boolean
  /** The word trembles with the pen. */
  shake?: boolean
  /** Keeps the mark on, for the current page. */
  active?: boolean
}

type Point = [x: number, y: number]
/** `flat` is a felt marker: even pressure and square ends. */
type Stroke = { points: Point[]; width: number; flat?: boolean }

const TAU = Math.PI * 2
const BOIL = 120

/** A small random generator, so one mark can be redrawn with the same hand. */
function hand(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Points of a straight pull of the pen that bows a little. */
function pull(from: Point, to: Point, bow: number, n = 16): Point[] {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const long = Math.hypot(dx, dy) || 1
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const off = Math.sin(t * Math.PI) * bow
    return [from[0] + dx * t - (dy / long) * off, from[1] + dy * t + (dx / long) * off]
  })
}

/** The plan of a mark around a word of w by h px. */
function plan(mark: ScribbleMark, w: number, h: number, nib: number, seed: number): Stroke[] {
  const r = hand(seed)
  const around = (v: number) => (r() - 0.5) * 2 * v
  const low = h * 0.93
  switch (mark) {
    case "circle": {
      const start = -0.6 + around(0.25)
      const turns = TAU * (1.12 + r() * 0.1)
      const lean = around(0.05) - 0.04
      const points = Array.from({ length: 65 }, (_, i): Point => {
        const t = i / 64
        const a = start - t * turns
        const grow = 0.96 + t * 0.09
        const x = Math.cos(a) * (w / 2 + h * 0.34) * grow
        const y = Math.sin(a) * h * 0.6 * grow
        return [w / 2 + x - y * lean, h / 2 + y + x * lean]
      })
      return [{ points, width: nib }]
    }
    case "strike":
      return [
        { points: pull([-h * 0.12, h * (0.6 + around(0.05))], [w + h * 0.14, h * (0.5 + around(0.05))], around(3)), width: nib * 1.15 },
        { points: pull([w * 0.98, h * (0.62 + around(0.04))], [w * 0.04, h * (0.68 + around(0.04))], around(4)), width: nib * 0.9 },
      ]
    case "box": {
      const p = h * 0.2
      const q = h * 0.06
      const corner = () => around(h * 0.05)
      const at: Point[] = [[-p, q + corner()], [w + p, q + corner()], [w + p + corner(), h - q], [-p + corner(), h - q + corner()]]
      const over = h * 0.1
      return [
        { points: pull([at[0][0] - over, at[0][1]], [at[1][0] + over * 0.6, at[1][1]], around(2)), width: nib },
        { points: pull([at[1][0], at[1][1] - over], at[2], around(1.5), 8), width: nib },
        { points: pull([at[2][0] + over, at[2][1]], [at[3][0] - over * 0.5, at[3][1]], around(2)), width: nib },
        { points: pull([at[3][0], at[3][1] + over * 0.7], [at[0][0], at[0][1] - over * 0.6], around(1.5), 8), width: nib },
      ]
    }
    case "highlight":
      return [{ points: pull([-h * 0.12, h * (0.6 + around(0.03))], [w + h * 0.14, h * (0.52 + around(0.03))], around(2)), width: h * 0.62, flat: true }]
    case "wave": {
      const waves = Math.max(3, Math.round(w / (h * 0.55)))
      const n = waves * 10
      return [{ points: Array.from({ length: n + 1 }, (_, i): Point => [(i / n) * (w + h * 0.1) - h * 0.05, low + h * 0.06 + Math.sin((i / n) * waves * TAU + seed) * h * 0.065 * (0.8 + 0.4 * r())]), width: nib }]
    }
    case "scratch": {
      const passes = Math.max(7, Math.round(w / (h * 0.17)))
      const points: Point[] = []
      for (let i = 0; i <= passes; i++) {
        const x = -h * 0.05 + (i / passes) * (w + h * 0.1)
        const up = i % 2 === 0
        const to: Point = [x + (up ? h * 0.16 : -h * 0.02) + around(3), h * (up ? 0.2 : 0.86) + around(h * 0.07)]
        if (points.length) points.push(...pull(points[points.length - 1], to, around(2), 7).slice(1))
        else points.push(to)
      }
      return [{ points, width: nib * 0.95 }]
    }
    case "burst":
      return Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI + (i / 12) * Math.PI + around(0.05)
        const x = Math.cos(a)
        const y = Math.sin(a)
        const near = 1.05 + r() * 0.05
        const far = near + 0.2 + r() * 0.16
        const rx = w / 2 + h * 0.14
        const ry = h * 0.62
        return { points: pull([w / 2 + x * rx * near, h * 0.6 + y * ry * near], [w / 2 + x * (rx + h * 0.5 * (far - near) * 4 * Math.abs(x)) , h * 0.6 + y * ry * far * 1.1], around(1), 5), width: nib }
      })
    default:
      return [
        { points: pull([-h * 0.06, low + around(1.5)], [w + h * 0.1, low - h * 0.04 + around(2)], h * 0.05 + around(2)), width: nib * 1.1 },
        { points: pull([w * (0.96 + around(0.03)), low + h * 0.05], [w * (0.3 + around(0.12)), low + h * 0.13], around(2)), width: nib * 0.85 },
      ]
  }
}

/** Outline of the part of a stroke from `a` to `b` (0 to 1), thick and thin like a real nib. */
function ink({ points, width, flat }: Stroke, a: number, b: number, seed: number, rough: number) {
  const n = points.length - 1
  if (b - a < 0.001) return ""
  const r = hand(seed)
  const wobble = [r() * TAU, r() * TAU, r() * TAU]
  const left: string[] = []
  const right: string[] = []
  const steps = Math.max(2, Math.ceil((b - a) * n))
  for (let s = 0; s <= steps; s++) {
    const t = a + ((b - a) * s) / steps
    const at = Math.min(n - 1e-6, t * n)
    const i = Math.floor(at)
    const f = at - i
    const p = points[i]
    const q = points[i + 1]
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const long = Math.hypot(dx, dy) || 1
    const x = p[0] + dx * f + Math.sin(at * 1.1 + wobble[0]) * rough
    const y = p[1] + dy * f + Math.cos(at * 0.9 + wobble[1]) * rough
    // Pressure: light at both ends, uneven on the way.
    const ends = flat ? 1 : Math.min(1, 0.35 + Math.min(t - 0, 1 - t) * 9, 0.5 + (s / steps) * 6, 0.5 + (1 - s / steps) * 6)
    const half = (width / 2) * ends * (flat ? 1 + 0.03 * Math.sin(at * 0.7 + wobble[2]) : 0.86 + 0.24 * Math.sin(at * 0.7 + wobble[2]))
    left.push(`${(x - (dy / long) * half).toFixed(1)} ${(y + (dx / long) * half).toFixed(1)}`)
    right.push(`${(x + (dy / long) * half).toFixed(1)} ${(y - (dx / long) * half).toFixed(1)}`)
  }
  return `M${left.join("L")}L${right.reverse().join("L")}Z`
}

/** A link that a pen marks when you point at it: underlined, circled, struck, boxed… */
export function ScribbleLink({ mark = "underline", color = "#ff3b30", nib = 3, duration = 380, boil = true, shake = true, active = false, className, children, onPointerEnter, onPointerLeave, onFocus, onBlur, ...props }: ScribbleLinkProps) {
  const word = useRef<HTMLSpanElement>(null)
  const path = useRef<SVGPathElement>(null)
  const pen = useRef({ on: false, hover: false, focus: false, seed: 1, start: 0, from: 0, to: 0, strokes: [] as Stroke[], frame: 0 })
  const settings = useRef({ mark, nib, duration, boil, shake, active })

  const draw = useCallback(function draw(now: number) {
    const p = pen.current
    const el = word.current
    if (!el || !path.current) return
    p.frame = 0
    const { duration, boil, shake } = settings.current
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    p.start ||= now
    const time = now - p.start
    const t = calm ? 1 : Math.min(1, time / (p.on ? duration : duration * 0.55))
    const eased = 1 - (1 - t) ** 2.4
    // On: the tip runs ahead. Off: the tail catches up with it.
    if (p.on) p.to = Math.max(p.to, eased)
    else p.from = p.to * eased
    const beat = boil && !calm ? Math.floor(now / BOIL) % 4 : 0
    const long = p.strokes.map(({ points }) => points.reduce((sum, q, i) => (i ? sum + Math.hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) : 0), 0) + 14)
    const total = long.reduce((a, b) => a + b, 0)
    let before = 0
    let d = ""
    p.strokes.forEach((stroke, i) => {
      const part = (v: number) => Math.min(1, Math.max(0, (v * total - before) / long[i]))
      d += ink(stroke, part(p.from), part(p.to), p.seed + i * 31 + beat * 977, beat ? 0.75 : 0.35)
      before += long[i]
    })
    path.current.setAttribute("d", d)
    const trembling = shake && p.on && !calm
    el.style.transform = trembling ? `translate(${[0, 0.6, -0.5, 0.3][beat]}px, ${[0, -0.5, 0.4, 0.5][beat]}px) rotate(${[0, -0.5, 0.45, -0.2][beat]}deg)` : ""
    if (t < 1) p.frame = requestAnimationFrame(draw)
    else if (p.on && boil && !calm) p.frame = window.setTimeout(() => (p.frame = requestAnimationFrame(draw)), BOIL)
  }, [])

  const stop = () => {
    cancelAnimationFrame(pen.current.frame)
    clearTimeout(pen.current.frame)
  }

  const update = useCallback(() => {
    const p = pen.current
    const on = p.hover || p.focus || settings.current.active
    if (on === p.on || !word.current) return
    stop()
    p.on = on
    p.start = 0
    if (on) {
      const { mark, nib } = settings.current
      p.seed = Math.floor(Math.random() * 1e6)
      p.from = 0
      p.to = 0
      p.strokes = plan(mark, word.current.offsetWidth, word.current.offsetHeight, nib, p.seed)
    }
    p.frame = requestAnimationFrame(draw)
  }, [draw])

  useEffect(() => {
    settings.current = { mark, nib, duration, boil, shake, active }
    update()
  }, [mark, nib, duration, boil, shake, active, update])

  useEffect(() => stop, [])

  const set = (key: "hover" | "focus", value: boolean) => {
    pen.current[key] = value
    update()
  }

  return (
    <a
      {...props}
      className={cn("relative inline-block rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring", className)}
      onPointerEnter={(e) => {
        onPointerEnter?.(e)
        set("hover", true)
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e)
        set("hover", false)
      }}
      onFocus={(e) => {
        onFocus?.(e)
        set("focus", e.currentTarget.matches(":focus-visible"))
      }}
      onBlur={(e) => {
        onBlur?.(e)
        set("focus", false)
      }}
    >
      <svg aria-hidden className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", mark === "highlight" ? "z-0" : "z-10")}>
        <path ref={path} fill={color} fillOpacity={mark === "highlight" ? 0.55 : 1} />
      </svg>
      <span ref={word} className="relative inline-block">
        {children}
      </span>
    </a>
  )
}
