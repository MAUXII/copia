"use client"

import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type WindowTransitionProps = {
  /** Id of the page on screen. Change it to start the transition. */
  page: string
  /** Draws a page. It gets the id. */
  children: (page: string) => ReactNode
  /** Seconds for the whole way. */
  duration?: number
  /** Width of the window when it stops half way, in parts of the box. */
  window?: number
  /** Round corners of the window, in px. */
  radius?: number
  /** Where the window comes from, in parts of the box. */
  origin?: { x: number; y: number }
  onDone?: (page: string) => void
  className?: string
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10))
const part = (t: number, from: number, to: number) => smooth((t - from) / (to - from))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** The next page comes up in a small window, looks at you, and opens until it is the page. */
export function WindowTransition({ page, children, duration = 1.5, window: half = 0.37, radius = 18, origin, onDone, className }: WindowTransitionProps) {
  const calm = useReducedMotion()
  const [shown, setShown] = useState(page)
  const [next, setNext] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const time = useMotionValue(1)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  const from = origin ?? { x: 0.5, y: 0.96 }

  const draw = (t: number) => {
    const el = root.current
    const top = front.current
    if (!el || !top) return
    const w = el.clientWidth
    const h = el.clientHeight
    // First it rises as a drop, then it rests as a window, then it opens.
    const rise = part(t, 0.02, 0.46)
    const grow = part(t, 0.1, 0.5)
    const open = part(t, 0.48, 1)
    const small = Math.min(w, h) * 0.05
    const width = mix(mix(small, w * half, grow), w, open)
    const height = mix(mix(small * 0.7, h * half, grow), h, open)
    const x = mix(w * from.x, w / 2, Math.max(rise, open))
    const y = mix(mix(h * from.y, h * 0.6, rise), h / 2, open)
    const round = Math.min(height / 2, mix(radius * (1 + (1 - grow) * 2), 0, part(t, 0.72, 1)))
    // What is in the window keeps to its middle.
    top.style.transform = t >= 1 ? "" : `translate(${x - w / 2}px, ${y - h / 2}px)`
    top.style.clipPath = t >= 1 ? "" : `inset(${(h - height) / 2}px ${(w - width) / 2}px round ${round}px)`
    if (back.current) {
      back.current.style.transform = `scale(${1 + 0.07 * smooth(t)})`
      back.current.style.filter = `brightness(${1 - 0.3 * smooth(t)})`
    }
  }
  useMotionValueEvent(time, "change", draw)

  if (page !== shown && next === null) setNext(page)
  useEffect(() => {
    if (next === null) return
    const finish = () => {
      setShown(next)
      setNext(null)
      done.current?.(next)
    }
    if (calm) {
      const run = animate(0, 1, { duration: 0.25, onUpdate: (v) => front.current && (front.current.style.opacity = String(v)), onComplete: finish })
      return () => run.stop()
    }
    time.jump(0)
    draw(0)
    const run = animate(time, 1, { duration, ease: "linear", onComplete: finish })
    return () => run.stop()
    // The way is fixed when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next])

  return (
    <div ref={root} className={cn("relative size-full overflow-hidden bg-background text-foreground", className)}>
      <motion.div key={shown} ref={next === null ? front : back} inert={next !== null} className="absolute inset-0 overflow-auto bg-background">{children(shown)}</motion.div>
      {next !== null && <motion.div key={next} ref={front} className="absolute inset-0 overflow-auto bg-background will-change-[clip-path,transform]">{children(next)}</motion.div>}
    </div>
  )
}
