"use client"

import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type WindowShadeProps = {
  /** True when the shade is down and it is night. */
  value: boolean
  onValueChange: (dark: boolean) => void
  /** What you see outside. */
  src: string
  label?: string
  /** Runs while the shade moves, 0 (open) to 1 (closed). Mix your page colours with it. */
  onPull?: (part: number) => void
  /** Width of the window in px. */
  size?: number
  /** Colour of the plastic. */
  color?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const
/** The handle always shows, also when the shade is open. */
const REST = 0.1

/** A plane window. Pull its shade down and the page gets dark, push it up and the day is back. */
export function WindowShade({ value, onValueChange, src, label = "Dark mode", onPull, size = 120, color = "#e9e4dd", className }: WindowShadeProps) {
  const calm = useReducedMotion()
  const down = useMotionValue(value ? 1 : 0)
  const glass = useRef<HTMLDivElement>(null)
  const held = useRef<{ y: number; from: number; moved: boolean; last: number; speed: number } | null>(null)
  const pull = useRef(onPull)
  useEffect(() => {
    pull.current = onPull
  }, [onPull])
  useMotionValueEvent(down, "change", (v) => pull.current?.(Math.min(1, Math.max(0, v))))

  useEffect(() => {
    if (held.current) return
    if (calm) {
      down.set(value ? 1 : 0)
      return
    }
    const run = animate(down, value ? 1 : 0, SPRING)
    return () => run.stop()
  }, [value, calm, down])

  const y = useTransform(down, (v) => `${(REST + v * (1 - REST) - 1) * 100}%`)
  const frame = useTransform(down, (v) => `brightness(${1 - 0.86 * Math.max(0, v)})`)
  const drift = useTransform(down, [0, 1], ["0%", "-7%"])

  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    down.stop()
    held.current = { y: e.clientY, from: down.get(), moved: false, last: e.clientY, speed: 0 }
  }
  const move = (e: PointerEvent) => {
    const h = held.current
    const tall = glass.current?.clientHeight ?? 1
    if (!h) return
    if (Math.abs(e.clientY - h.y) > 3) h.moved = true
    if (!h.moved) return
    h.speed = h.speed * 0.6 + (e.clientY - h.last) * 0.4
    h.last = e.clientY
    const to = h.from + (e.clientY - h.y) / (tall * (1 - REST))
    // It gives a little past both ends.
    down.set(to < 0 ? to * 0.12 : to > 1 ? 1 + (to - 1) * 0.06 : to)
  }
  const end = () => {
    const h = held.current
    held.current = null
    if (!h) return
    const next = h.moved ? (Math.abs(h.speed) > 4 ? h.speed > 0 : down.get() > 0.5) : !value
    if (next !== value) onValueChange(next)
    else animate(down, next ? 1 : 0, calm ? { duration: 0 } : SPRING)
  }
  const key = (e: KeyboardEvent) => {
    const next = { ArrowDown: true, ArrowUp: false, " ": !value, Enter: !value }[e.key]
    if (next === undefined) return
    e.preventDefault()
    if (next !== value) onValueChange(next)
  }

  return (
    <motion.div
      role="switch"
      tabIndex={0}
      aria-checked={value}
      aria-label={label}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={key}
      className={cn("relative shrink-0 cursor-grab touch-none rounded-[44%/34%] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:cursor-grabbing", className)}
      style={{ width: size, height: size * 1.36, filter: frame, backgroundColor: color, backgroundImage: "linear-gradient(105deg, rgb(255 255 255 / 0.7), transparent 32% 68%, rgb(0 0 0 / 0.1))", boxShadow: `inset 0 0 0 ${size * 0.006}px rgb(0 0 0 / 0.1), inset 0 ${size * 0.02}px ${size * 0.05}px rgb(255 255 255 / 0.9), inset 0 ${-size * 0.03}px ${size * 0.06}px rgb(0 0 0 / 0.12), 0 ${size * 0.02}px ${size * 0.06}px rgb(0 0 0 / 0.1)` }}
    >
      {/* The deep part of the frame. */}
      <span aria-hidden className="absolute rounded-[42%/33%]" style={{ inset: "8.5%", backgroundColor: color, backgroundImage: "linear-gradient(180deg, rgb(0 0 0 / 0.2), rgb(0 0 0 / 0.02) 30%, rgb(255 255 255 / 0.55))", boxShadow: `inset 0 ${size * 0.03}px ${size * 0.05}px rgb(0 0 0 / 0.26), inset 0 ${-size * 0.012}px ${size * 0.02}px rgb(255 255 255 / 0.9)` }} />
      <div ref={glass} aria-hidden className="absolute overflow-hidden rounded-[40%/31%]" style={{ inset: "15% 16.5%", boxShadow: "0 0 0 1px rgb(0 0 0 / 0.16)" }}>
        <motion.img src={src} alt="" draggable={false} className="absolute top-0 left-0 h-[112%] w-full max-w-none object-cover" style={{ y: drift }} />
        <span className="absolute inset-0" style={{ background: "linear-gradient(115deg, rgb(255 255 255 / 0.34), transparent 34%)", boxShadow: `inset 0 ${size * 0.03}px ${size * 0.07}px rgb(0 0 0 / 0.36)` }} />
        <span className="absolute bottom-[5%] left-1/2 size-[3%] -translate-x-1/2 rounded-full bg-black/25" />
        <motion.div className="absolute inset-0" style={{ y, backgroundColor: color, backgroundImage: "linear-gradient(180deg, rgb(0 0 0 / 0.16), rgb(0 0 0 / 0.05)), repeating-linear-gradient(180deg, rgb(0 0 0 / 0.05) 0 1px, transparent 1px 5px)", boxShadow: `0 ${size * 0.02}px ${size * 0.05}px rgb(0 0 0 / 0.4)` }}>
          <span className="absolute inset-x-0 bottom-0 h-[7%]" style={{ backgroundColor: color, backgroundImage: "linear-gradient(180deg, rgb(255 255 255 / 0.65), transparent 40%, rgb(0 0 0 / 0.16))" }} />
          <span className="absolute bottom-[2.2%] left-1/2 h-[2.6%] w-[34%] -translate-x-1/2 rounded-full bg-black/20" style={{ boxShadow: "0 1px 0 rgb(255 255 255 / 0.7)" }} />
        </motion.div>
      </div>
    </motion.div>
  )
}
