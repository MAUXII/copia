"use client"

// Rebuilt from Weight Wave by DesignBookmark (https://designbookmark.com/motion/weight-wave).
import { useImperativeHandle, useRef, type PointerEvent, type Ref } from "react"
import { useAnimationFrame, useInView, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type WeightWaveHandle = {
  /** Sends a ripple of weight out from a point of the line: 0 is its left end, 1 its right end. */
  ripple: (at: number) => void
}

export type WeightWaveProps = {
  /** The line of text. The font must be variable, with a weight axis. */
  text: string
  /** Weight of the letters at rest. */
  light?: number
  /** Weight at the top of the swell. */
  bold?: number
  /** Width of the swell, as a share of the line. */
  spread?: number
  /** Opacity of the letters at rest. */
  rest?: number
  /** Sweeps back and forth by itself while nobody points at it. */
  sweep?: boolean
  /** Pressing the line sends a ripple of weight out both ways. */
  ripple?: boolean
  /** Text colour. Defaults to the colour around it. */
  color?: string
  /** Gives you `ripple(at)`, to start one from your own code. */
  ref?: Ref<WeightWaveHandle>
  className?: string
}

// Springs from the reference: [stiffness, damping].
const LETTER = [260, 22] as const
const FOCUS = [150, 22] as const
const SWEEP = 4.6 // seconds there and back
const FROM = -0.06
const SPAN = 1.12
const RIPPLE_SPEED = 0.95 // lines per second
const RIPPLE_REACH = 1.25
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

type Spring = { x: number; v: number; to: number }
const step = (s: Spring, [k, c]: readonly [number, number], dt: number) => {
  s.v += (-k * (s.x - s.to) - c * s.v) * dt
  s.x += s.v * dt
}

/**
 * A line whose letters gain weight near the pointer. A swell of bold rolls through as
 * you move, sweeps by itself when you leave, and a press sends a ripple out both ways.
 */
export function WeightWave({
  text,
  light = 300,
  bold = 820,
  spread = 0.13,
  rest = 0.42,
  sweep = true,
  ripple = true,
  color,
  ref,
  className,
}: WeightWaveProps) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLParagraphElement>(null)
  const letters = useRef<(HTMLSpanElement | null)[]>([])
  const springs = useRef<Spring[]>([])
  const focus = useRef<Spring>({ x: -0.2, v: 0, to: -0.2 })
  const ripples = useRef<{ at: number; age: number }[]>([])
  const hover = useRef(false)
  const clock = useRef(0)
  const visible = useInView(root)
  const chars = [...text]

  const send = (at: number) => {
    ripples.current = [...ripples.current.slice(-3), { at, age: 0 }]
  }
  useImperativeHandle(ref, () => ({ ripple: send }), [])

  useAnimationFrame((_, delta) => {
    const line = root.current
    if (!line || !visible || reduce) return
    const dt = clamp(delta / 1000, 0, 1 / 30)

    if (!hover.current) {
      clock.current += dt
      focus.current.to = sweep
        ? FROM + SPAN * (0.5 - 0.5 * Math.cos((clock.current * Math.PI * 2) / SWEEP))
        : focus.current.x < 0.5
          ? -0.5
          : 1.5
    }
    for (const r of ripples.current) r.age += dt
    ripples.current = ripples.current.filter((r) => r.age * RIPPLE_SPEED < RIPPLE_REACH)

    // Read every centre first, then write, so the line lays out once a frame.
    const total = line.offsetWidth || 1
    const els = letters.current.slice(0, chars.length)
    const centres = els.map((el) => (el ? (el.offsetLeft + el.offsetWidth / 2) / total : 0))
    els.forEach((el, i) => {
      if (!el) return
      const s = (springs.current[i] ??= { x: light, v: 0, to: light })
      let gain = Math.exp(-(((centres[i] - focus.current.x) / spread) ** 2))
      for (const r of ripples.current) {
        const front = r.age * RIPPLE_SPEED
        const d = (Math.abs(centres[i] - r.at) - front) / spread
        gain = Math.max(gain, (1 - front / RIPPLE_REACH) * Math.exp(-d * d))
      }
      s.to = light + (bold - light) * gain
    })
    for (let k = 0; k < 4; k++) {
      step(focus.current, FOCUS, dt / 4)
      for (const s of springs.current) step(s, LETTER, dt / 4)
    }
    els.forEach((el, i) => {
      if (!el) return
      const weight = springs.current[i].x
      el.style.fontWeight = clamp(weight, 100, 900).toFixed(1)
      el.style.opacity = (rest + (1 - rest) * clamp((weight - light) / (bold - light || 1))).toFixed(3)
    })
  })

  const at = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return (e.clientX - r.left) / r.width
  }

  return (
    <p
      ref={root}
      onPointerMove={(e) => {
        hover.current = true
        focus.current.to = at(e)
      }}
      onPointerLeave={() => {
        hover.current = false
        // Pick the sweep up where the swell is now.
        const u = clamp((focus.current.x - FROM) / SPAN)
        clock.current = (Math.acos(1 - 2 * u) / (Math.PI * 2)) * SWEEP
      }}
      onPointerDown={ripple ? (e) => send(at(e)) : undefined}
      className={cn(
        "relative w-max cursor-default text-[min(54px,10vw)] tracking-[-0.03em] whitespace-nowrap select-none",
        className,
      )}
      style={{ color, lineHeight: 1.2 }}
    >
      <span className="sr-only">{text}</span>
      {chars.map((char, i) => (
        <span
          key={i}
          ref={(el) => {
            letters.current[i] = el
          }}
          aria-hidden
          className="inline-block whitespace-pre motion-reduce:opacity-100!"
          style={{ fontWeight: light, opacity: rest }}
        >
          {char}
        </span>
      ))}
    </p>
  )
}
