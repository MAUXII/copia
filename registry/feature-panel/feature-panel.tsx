"use client"

import { AnimatePresence, animate, motion, MotionConfig, useInView, useMotionValue, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type Feature = { id: string; title: string; text: string; color: string; example: ReactNode }

export type FeaturePanelProps = {
  features: Feature[]
  title?: ReactNode
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Seconds on each feature. 0 stops the walk. */
  seconds?: number
  /** Groups of dots at the edges of the panel. */
  groups?: number
  dotColor?: string
  className?: string
}

type Dot = { x: number; y: number; vx: number; vy: number; goalX: number; goalY: number; stiff: number; beat: number }

/** Small groups of dots that sit at the edges. On a change they scatter and meet somewhere else. */
function Dots({ turn, groups, color }: { turn: string; groups: number; color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const seats = useRef<(() => void) | null>(null)
  const calm = useReducedMotion()
  const seen = useInView(canvas)
  const look = useRef(color)
  useEffect(() => {
    look.current = color
  }, [color])
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!el || !ctx || !seen) return
    const EACH = 14
    const GRID = 9
    const dots: Dot[] = Array.from({ length: groups * EACH }, () => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, goalX: 0, goalY: 0, stiff: 60 + Math.random() * 110, beat: Math.random() * 10 }))
    // Places are kept in parts of the panel, so a new size keeps the picture.
    const seat = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      for (let g = 0; g < groups; g++) {
        const side = g % 4
        const along = 0.08 + Math.random() * 0.76
        const deep = 0.035 + Math.random() * 0.05
        const cx = side === 0 ? along : side === 1 ? 1 - deep - (GRID * 4) / w : side === 2 ? along : deep
        const cy = side === 0 ? deep : side === 1 ? along : side === 2 ? 1 - deep - (GRID * 4) / h : along
        const taken = new Set<number>()
        for (let i = 0; i < EACH; i++) {
          let cell = Math.floor(Math.random() * 25)
          while (taken.has(cell)) cell = (cell + 1) % 25
          taken.add(cell)
          const d = dots[g * EACH + i]
          d.goalX = cx + ((cell % 5) * GRID) / w
          d.goalY = cy + (Math.floor(cell / 5) * GRID) / h
          d.vx += (Math.random() - 0.5) * 2.4
          d.vy += (Math.random() - 0.5) * 2.4
        }
      }
    }
    seat()
    for (const d of dots) {
      d.x = d.goalX
      d.y = d.goalY
      d.vx = d.vy = 0
    }
    seats.current = seat
    let frame = 0
    let last = performance.now()
    const paint = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000)
      last = now
      const ratio = Math.min(2, devicePixelRatio || 1)
      const w = el.clientWidth
      const h = el.clientHeight
      if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
        el.width = Math.round(w * ratio)
        el.height = Math.round(h * ratio)
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = look.current
      for (const d of dots) {
        if (calm) {
          d.x = d.goalX
          d.y = d.goalY
        } else {
          d.vx += ((d.goalX - d.x) * d.stiff - d.vx * 13) * dt
          d.vy += ((d.goalY - d.y) * d.stiff - d.vy * 13) * dt
          d.x += d.vx * dt
          d.y += d.vy * dt
        }
        ctx.globalAlpha = calm ? 0.7 : 0.25 + 0.75 * Math.max(0, Math.sin(now / 620 + d.beat * 5)) ** 2
        ctx.fillRect(d.x * w, d.y * h, 3, 3)
      }
      ctx.globalAlpha = 1
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [groups, calm, seen])
  const first = useRef(turn)
  useEffect(() => {
    if (first.current !== turn) seats.current?.()
    first.current = turn
  }, [turn])
  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
}

/** A list of features that walks by itself, with one panel that changes for each. */
export function FeaturePanel({ features, title, value, defaultValue, onValueChange, seconds = 5, groups = 9, dotColor = "#ffffff", className }: FeaturePanelProps) {
  const id = useId()
  const [own, setOwn] = useState(defaultValue ?? features[0]?.id)
  const active = value ?? own
  const at = Math.max(0, features.findIndex((f) => f.id === active))
  const now = features[at]
  const [still, setStill] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const seen = useInView(root, { amount: 0.4 })
  const calm = useReducedMotion()
  const line = useMotionValue(0)
  const next = useRef<() => void>(() => {})

  const go = (to: string) => {
    if (to === active) return
    setOwn(to)
    onValueChange?.(to)
  }
  useEffect(() => {
    next.current = () => go(features[(at + 1) % features.length].id)
  })
  // The line is the clock: it stops under the pointer and goes on from the same place.
  useEffect(() => {
    line.set(0)
  }, [active, line])
  useEffect(() => {
    if (still || !seen || calm || seconds <= 0 || features.length < 2) return
    const run = animate(line, 1, { duration: seconds * (1 - line.get()), ease: "linear", onComplete: () => next.current() })
    return () => run.stop()
  }, [active, still, seen, calm, seconds, features.length, line])
  if (!now) return null

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 300, damping: 34 }}>
      <div ref={root} className={cn("@container w-full text-foreground", className)}>
        <div className="grid gap-5 @[440px]:grid-cols-2 @[440px]:items-center @[440px]:gap-6 @[760px]:gap-14">
          <div>
            {title && <h2 className="mb-3 text-[19px] leading-[1.15] font-medium tracking-[-0.03em] text-balance @[760px]:mb-7 @[760px]:text-[34px]">{title}</h2>}
            <div role="tablist" aria-orientation="vertical" onPointerEnter={() => setStill(true)} onPointerLeave={() => setStill(false)} onFocus={(e) => e.target.matches(":focus-visible") && setStill(true)} onBlur={() => setStill(false)}>
              {features.map((f, i) => {
                const on = i === at
                return (
                  <div key={f.id} className="relative">
                    {on && <motion.span layoutId={`${id}-box`} className="absolute inset-0 rounded-xl bg-muted" />}
                    <button
                      type="button"
                      role="tab"
                      id={`${id}-${f.id}`}
                      aria-selected={on}
                      aria-controls={`${id}-panel`}
                      tabIndex={on ? 0 : -1}
                      onClick={() => go(f.id)}
                      onKeyDown={(e) => {
                        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: features.length - 1 }[e.key]
                        if (to === undefined) return
                        e.preventDefault()
                        const goal = features[(to + features.length) % features.length]
                        go(goal.id)
                        document.getElementById(`${id}-${goal.id}`)?.focus()
                      }}
                      className={cn("relative block w-full overflow-hidden rounded-xl px-3 py-1.5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @[760px]:px-4 @[760px]:py-3", !on && "text-muted-foreground hover:text-foreground")}
                    >
                      {on && <motion.span aria-hidden className="absolute inset-x-0 top-0 h-0.5 origin-left" style={{ scaleX: line, backgroundColor: f.color }} />}
                      <span className="block text-[13px] leading-5 font-medium @[760px]:text-[15px]">{f.title}</span>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.span key="text" className="block overflow-hidden text-[12px] leading-[17px] text-muted-foreground @[760px]:text-[14px] @[760px]:leading-5" initial={{ height: 0, opacity: 0, filter: "blur(4px)" }} animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }} exit={{ height: 0, opacity: 0, filter: "blur(4px)" }}>
                            <span className="block pt-0.5 pb-1 text-pretty">{f.text}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
          <motion.div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${now.id}`} initial={false} animate={{ backgroundColor: now.color }} transition={{ duration: 0.5, ease: "easeInOut" }} className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-[20px] @[760px]:rounded-[28px]">
            <Dots turn={now.id} groups={groups} color={dotColor} />
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={now.id} className="relative w-[66%]" initial={{ opacity: 0, scale: 0.92, filter: "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 1.05, filter: "blur(12px)" }} transition={{ type: "spring", stiffness: 220, damping: 28 }}>
                {now.example}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </MotionConfig>
  )
}
