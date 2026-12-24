"use client"

// Rebuilt from the day streak pill by Caleb Wu (https://x.com/calebwu_/status/2035377140024115308). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type DayStreakProps = {
  /** Days in a row. Raise it by one and the flame is made anew; set it to 0 and it goes out. */
  count: number
  /** Weekday of the first day of the streak. 0 is Sunday. */
  startDay?: number
  label?: string
  /** Days in the little week. The later half is still to come. */
  days?: number
  /** Every so many days the flame burns in the milestone colour. */
  milestone?: number
  /** Whether it is folded out. Leave it out and pointing or pressing opens it, and a new day does too. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Letters of the week, Sunday first. */
  weekdays?: string
  /** The pill. Black on a light page and dark grey on a dark one when left out. */
  color?: string
  textColor?: string
  flameColor?: string
  /** The bottom of the flame, and some of the embers. */
  glowColor?: string
  coreColor?: string
  milestoneColor?: string
  milestoneGlowColor?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 330, damping: 25, mass: 0.9 } as const
const STEP = 1.65 // em between two days
type Point = readonly [number, number]
const FLAME: Point[] = [[-1.12, 0.52], [-0.68, -1.02], [-0.2, -0.42], [0.46, -1.62], [1.12, 0.52], [-0.02, 1.28]]
const CORE: Point[] = [[0, -0.17], [0.43, 0.4], [0, 0.88], [-0.43, 0.4]]
const DIAMOND: Point[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const CHUNKS: Point[][] = [
  [[-0.9, -0.6], [0.3, -1], [1, 0.1], [0.2, 0.95], [-0.8, 0.6]],
  [[-0.6, -0.9], [0.9, -0.5], [0.6, 0.8], [-0.9, 0.5]],
  [[-1, -0.35], [1, -0.35], [1, 0.35], [-1, 0.35]],
]
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const hash = (n: number) => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1
/** A damped spring from 0 to 1. */
const pop = (t: number, f = 17, d = 8) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * t))

/** A polygon with rounded corners. */
function trace(c: CanvasRenderingContext2D, points: Point[], x: number, y: number, sx: number, sy: number, turn: number, round: number) {
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const at = points.map(([a, b]) => [x + a * sx * cos - b * sy * sin, y + a * sx * sin + b * sy * cos])
  const last = at[at.length - 1]
  c.beginPath()
  c.moveTo((last[0] + at[0][0]) / 2, (last[1] + at[0][1]) / 2)
  at.forEach((p, i) => {
    const q = at[(i + 1) % at.length]
    c.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, round)
  })
  c.closePath()
}

type Fire = { kind: "still" | "grow" | "break"; at: number; lit: boolean; hot: boolean; wasLit: boolean; wasHot: boolean }
type Paint = { flame: string; glow: string; core: string; hotFlame: string; hotGlow: string }

/** One frame. Everything is a function of the time since the last change, so nothing can drift. Units are em. */
function paint(c: CanvasRenderingContext2D, now: number, fire: Fire, p: Paint) {
  const t = fire.kind === "still" ? 9 : (now - fire.at) / 1000
  const life = now / 1000
  const [main, glow] = fire.hot ? [p.hotFlame, p.hotGlow] : [p.flame, p.glow]
  const fill = (color: string, alpha = 1) => {
    c.globalAlpha = clamp(alpha)
    c.fillStyle = color
    c.fill()
  }
  const flame = (sx: number, sy: number, a: string, b: string, alpha = 1) => {
    if (sx <= 0.01) return
    const sway = Math.sin(life * 2.6) * 0.05
    const lick = Math.sin(life * 5.1) * 0.05
    const shape = FLAME.map(([x, y], i) => (i === 1 ? [x + sway, y - lick] : i === 3 ? [x - sway * 1.4, y + lick] : [x, y]) as Point)
    const g = c.createLinearGradient(0, 0.2 * sy, 0, 1.25 * sy)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    c.globalAlpha = clamp(alpha)
    trace(c, shape, 0, 0.1, sx, sy, 0, 0.17 * sx)
    c.fillStyle = g
    c.fill()
    trace(c, CORE, 0, 0.1, sx, sy * (1 + lick), 0, 0.13 * sx)
    fill(p.core, alpha)
  }
  const ember = (alpha = 1) => {
    const beat = 1 + Math.sin(life * 2.4) * 0.05
    trace(c, DIAMOND, 0, 0.45, 0.62 * beat, 0.46 * beat, 0, 0.15)
    fill(p.core, alpha * 0.5)
  }

  if (fire.kind === "break" && t < 1.1) {
    // It falls to pieces: they drop, turn and go dark, and one cold ember stays
    const [a, b] = fire.wasHot ? [p.hotFlame, p.hotGlow] : [p.flame, p.glow]
    if (t < 0.12) flame(1 + t * 1.5, 1 - t * 3, a, b)
    for (let i = 0; i < 9 && t >= 0.08; i++) {
      const u = t - 0.08
      const x = (hash(i) - 0.5) * 1.6 + (hash(i + 9) - 0.5) * 2.4 * u
      const y = (hash(i + 20) - 0.6) * 1.5 - (0.6 + hash(i + 4)) * 1.8 * u + 6.5 * u * u
      const s = (0.18 + hash(i + 40) * 0.26) * (1 - u * 0.5)
      trace(c, CHUNKS[i % 2], x, y, s, s, u * 7 * (hash(i + 60) - 0.5), s * 0.3)
      fill(i % 3 ? a : b, 1 - u * 1.1)
    }
    ember(clamp((t - 0.5) * 2.5))
    return
  }
  if (!fire.lit) return ember()

  if (t < 0.12 && fire.kind === "grow") {
    if (fire.wasLit) flame(1 - t * 6, 1 - t * 7, fire.wasHot ? p.hotFlame : p.flame, fire.wasHot ? p.hotGlow : p.glow, 1 - t * 5)
    else ember(1 - t * 8)
  }
  if (fire.kind === "grow" && t < 1.02) {
    // The pieces swing down, round the left and back into the middle
    for (let i = 0; i < 9; i++) {
      const u = clamp((t - 0.03 - i * 0.012) / (0.86 + hash(i) * 0.1))
      if (u <= 0 || u >= 1) continue
      const big = i === 0
      const turn = Math.PI * (0.42 + hash(i + 7) * (big ? 0 : 1.5) + 1.35 * u * u * (3 - 2 * u))
      const reach = (big ? 1.45 : 0.9 + hash(i + 3) * 1.1) * Math.sin(Math.PI * u ** 0.85) ** 0.8
      const s = (big ? 0.42 : 0.1 + hash(i + 11) * 0.13) * (0.75 + 0.25 * Math.sin(u * Math.PI)) * clamp((1 - u) * 5)
      trace(c, big ? CHUNKS[0] : i % 3 === 0 ? CHUNKS[2] : DIAMOND, Math.cos(turn) * reach, 0.1 + Math.sin(turn) * reach, s, s, turn * 1.6, s * 0.3)
      fill(i % 3 === 1 ? glow : main, clamp(u * 2.4))
    }
  }
  if (fire.kind === "grow" && t > 0.88 && t < 1.36) {
    const u = t - 0.88
    const s = 1.55 * pop(u, 20, 13) * (u < 0.22 ? 1 : 1 - ((u - 0.22) / 0.26) ** 2)
    if (s > 0.02) {
      const spin = u * 0.5 - 0.1
      c.beginPath()
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2
        const at = (k: number, r: number) => [Math.cos(a + k) * r, 0.1 + Math.sin(a + k) * r] as const
        const tip = at(-0.07, s)
        if (i === 0) c.moveTo(...tip)
        else c.quadraticCurveTo(...at(-Math.PI / 4, s * 0.2), ...tip)
        c.quadraticCurveTo(...at(0, s * 1.07), ...at(0.07, s))
        if (i === 3) c.quadraticCurveTo(...at(Math.PI / 4, s * 0.2), ...([Math.cos(spin - 0.07) * s, 0.1 + Math.sin(spin - 0.07) * s] as const))
      }
      c.closePath()
      fill("#ffffff")
    }
  }
  const born = fire.kind === "grow" ? t - 1.28 : 9
  if (born < 0) return
  const sparks = fire.hot ? 14 : 9
  for (let i = 0; i < sparks && born < 0.8; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash(i) * 0.5
    const r = 0.8 + (1 - Math.exp(-born * 6)) * (fire.hot ? 1.75 : 1.35) * (0.75 + hash(i + 5) * 0.5)
    trace(c, CHUNKS[2], Math.cos(a) * r, Math.sin(a) * r, 0.17, 0.12, a, 0.05)
    fill(i % 2 ? glow : main, clamp(1.4 - born * 2))
  }
  // Embers that leave the tips for as long as it burns
  const every = 0.46
  for (let k = Math.floor(life / every), n = 0; n < 3; n++, k--) {
    const age = (life - k * every) / 1.15
    if (age > 1 || born < 0.3) continue
    const s = (0.13 + hash(k) * 0.13) * (1 - age * 0.35)
    trace(c, DIAMOND, (hash(k + 0.5) - 0.42) * 2 + Math.sin(age * 5 + k) * 0.14, -0.5 - age * 1.5, s, s, 0, s * 0.3)
    fill(hash(k + 0.2) > 0.45 ? main : glow, clamp(age * 8) * clamp((1 - age) * 2.6))
  }
  // It jumps up tall and sinks into its own size
  const size = born > 2 ? 1 : pop(born, 15, 8.5)
  flame(size, size * (1 + 0.24 * Math.sin(Math.min(1, born / 0.62) * Math.PI) * clamp(born * 5)), main, glow)
}

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function Flame({ count, hot, colors }: { count: number; hot: boolean; colors: Paint }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduce = useStill()
  const fire = useRef<Fire>({ kind: "still", at: 0, lit: count > 0, hot, wasLit: false, wasHot: false })
  const last = useRef(count)
  const look = useRef(colors)
  useEffect(() => {
    look.current = colors
  })
  useEffect(() => {
    const was = fire.current
    const same = last.current === count
    const lit = count > 0
    fire.current = {
      kind: same ? was.kind : lit === was.lit && !lit ? "still" : count > last.current ? "grow" : lit ? "still" : "break",
      at: same ? was.at : performance.now(),
      lit,
      hot,
      // Pressed again before the flame was back: go straight to the pieces
      wasLit: same ? was.wasLit : was.lit && (was.kind !== "grow" || performance.now() - was.at > 1300),
      wasHot: same ? was.wasHot : was.hot,
    }
    last.current = count
  }, [count, hot])
  useEffect(() => {
    const el = canvas.current
    const c = el?.getContext("2d")
    if (!el || !c) return
    let frame = 0
    const draw = () => {
      const px = Math.round(el.clientWidth * Math.min(3, window.devicePixelRatio || 1))
      if (px && el.width !== px) el.width = el.height = px
      const unit = el.width / 6
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, el.width, el.height)
      c.setTransform(unit, 0, 0, unit, el.width / 2, el.height / 2)
      paint(c, reduce ? 600 : performance.now(), reduce ? { ...fire.current, kind: "still" } : fire.current, look.current)
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [reduce])
  return <canvas ref={canvas} aria-hidden className="absolute -top-[3em] -left-[3em] size-[6em]" />
}

function Digits({ value }: { value: number }) {
  const reduce = useStill()
  const [step, setStep] = useState({ value, up: true })
  if (step.value !== value) setStep({ value, up: value > step.value })
  const digits = String(value).padStart(2, "0").split("")
  const from = step.up ? "-70%" : "70%"
  const to = step.up ? "70%" : "-70%"
  return (
    <span aria-hidden className="flex font-semibold tracking-[.01em] tabular-nums">
      {digits.map((digit, i) => (
        <span key={digits.length - i} className="relative inline-grid h-[1.1em] w-[.64em] place-items-center">
          <AnimatePresence initial={false}>
            <motion.span
              key={digit}
              className="absolute leading-none"
              initial={reduce ? { opacity: 0 } : { y: from, opacity: 0, filter: "blur(6px)" }}
              animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
              exit={reduce ? { opacity: 0 } : { y: to, opacity: 0, filter: "blur(6px)", transition: { duration: 0.14 } }}
              transition={{ type: "spring", stiffness: 260, damping: 19, opacity: { duration: 0.16 }, filter: { duration: 0.22 } }}
            >
              {digit}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

/**
 * A pill that keeps your streak. Add a day and the flame flies apart, its pieces swing round into one white
 * star, and a new flame jumps out of it while the number rolls and the week moves one place.
 */
export function DayStreak({
  count,
  startDay = 1,
  label = "Day Streak",
  days = 4,
  milestone = 10,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  weekdays = "SMTWTFS",
  color,
  textColor = "#ffffff",
  flameColor = "#f4560a",
  glowColor = "#ffae62",
  coreColor = "#ffe3d3",
  milestoneColor = "#2f6bff",
  milestoneGlowColor = "#7fe0ff",
  className,
}: DayStreakProps) {
  const reduce = useStill()
  const [pinned, setPinned] = useState(defaultOpen)
  const [near, setNear] = useState(false)
  const [news, setNews] = useState(false)
  const seen = useRef(count)
  const open = openProp ?? (pinned || near || news)
  useEffect(() => {
    if (seen.current === count) return
    seen.current = count
    setNews(true)
    const timer = setTimeout(() => setNews(false), 3400)
    return () => clearTimeout(timer)
  }, [count])
  const told = useRef(open)
  useEffect(() => {
    if (told.current === open) return
    told.current = open
    onOpenChange?.(open)
  }, [open, onOpenChange])

  const hot = count > 0 && milestone > 0 && count % milestone === 0
  const done = Math.ceil(days / 2)
  const first = count - done + 1
  const wide = 17 + days * STEP
  const spring = reduce ? { duration: 0 } : SPRING
  return (
    <div className={cn("relative grid h-[6em] max-w-full shrink-0 place-items-center text-[14px] leading-none [--pill:#000] select-none dark:[--pill:#1d1d20]", className)} style={{ width: `${wide}em`, ...(color && { "--pill": color }) } as CSSProperties}>
      <motion.button
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${count}`}
        initial={false}
        animate={{ width: open ? `${wide}em` : "7.4em", height: open ? "6em" : "2.7em" }}
        transition={spring}
        onPointerEnter={(e) => e.pointerType === "mouse" && setNear(true)}
        onPointerLeave={() => setNear(false)}
        onClick={() => {
          // Pointing at it has opened it already, so the first press keeps it open
          const next = openProp !== undefined ? !openProp : !pinned
          setPinned(next)
          if (!next) {
            setNear(false)
            setNews(false)
          }
          if (openProp !== undefined) onOpenChange?.(next)
        }}
        className="relative max-w-full cursor-pointer overflow-clip rounded-[3em] bg-[var(--pill)] shadow-[0_1.4em_2.6em_-1.4em_rgb(0_0_0/.45)] outline-offset-4 outline-ring focus-visible:outline-2"
        style={{ color: textColor }}
      >
        <motion.span className="absolute top-1/2" initial={false} animate={{ left: open ? "3.4em" : "2em", scale: open ? 1 : 0.46 }} transition={spring}>
          <Flame count={count} hot={hot} colors={{ flame: flameColor, glow: glowColor, core: coreColor, hotFlame: milestoneColor, hotGlow: milestoneGlowColor }} />
        </motion.span>
        <motion.span
          className="absolute top-1/2 left-0 origin-left"
          initial={false}
          animate={{ x: open ? "6.1em" : "3.5em", y: open ? "-1.62em" : "-.82em", scale: open ? 1 : 0.8 }}
          transition={spring}
        >
          <span className="block text-[1.5em]">
            <Digits value={count} />
          </span>
        </motion.span>
        <motion.span initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: open ? 0.25 : 0.1, delay: open && !reduce ? 0.12 : 0 }} className="absolute top-1/2 left-[6.1em] mt-[.5em] whitespace-nowrap">
          <span className="text-[.86em] opacity-45">{label}</span>
        </motion.span>
        <motion.span
          aria-hidden
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={{ duration: open ? 0.25 : 0.1, delay: open && !reduce ? 0.12 : 0 }}
          className="absolute top-1/2 right-[1.1em] h-[3em] -translate-y-1/2 [mask-image:linear-gradient(to_right,transparent,#000_.7em,#000_calc(100%-1.4em),transparent)]"
          style={{ width: `${days * STEP + 0.6}em` }}
        >
          <AnimatePresence initial={false}>
            {Array.from({ length: days }, (_, i) => {
              const n = first + i
              const on = n <= count && n > 0
              return (
                <motion.span
                  key={n}
                  className="absolute top-0 left-[.3em] flex w-[1.65em] flex-col items-center"
                  initial={{ x: `${(i + (n > count ? 1 : -1)) * STEP}em`, opacity: 0 }}
                  animate={{ x: `${i * STEP}em`, opacity: 1 }}
                  exit={{ opacity: 0, x: `${(i - 1) * STEP}em` }}
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 240, damping: 26, opacity: { duration: 0.2 } }}
                >
                  <span className="flex h-[1.5em] items-center text-[.86em] transition-opacity duration-300" style={{ opacity: on ? 1 : 0.5 }}>
                    {weekdays[(((startDay + n - 1) % 7) + 7) % 7]}
                  </span>
                  <span className="relative mt-[.3em] size-[.84em]">
                    <svg viewBox="0 0 20 20" className="absolute inset-0 opacity-55">
                      <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3.4 3.67" />
                    </svg>
                    <motion.span
                      className="absolute -inset-px rounded-full bg-current"
                      initial={false}
                      animate={{ scale: on ? 1 : 0 }}
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 13, delay: on && n === count ? 0.16 : 0 }}
                    />
                  </span>
                </motion.span>
              )
            })}
          </AnimatePresence>
        </motion.span>
      </motion.button>
      <span role="status" className="sr-only">
        {label}: {count}
      </span>
    </div>
  )
}
