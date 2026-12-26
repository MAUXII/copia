"use client"

import { AnimatePresence, animate, motion, MotionConfig, type MotionValue, useMotionValue, useTransform } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ScrubNumberProps = {
  label: string
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  /** Runs once, when you let go or press Enter. */
  onCommit?: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  /** Pixels that you pull for one step. */
  pixels?: number
  /** Colour of the part that is filled. Without it, a grey of the theme. */
  color?: string
  disabled?: boolean
  className?: string
}

const SPRING = { type: "spring", stiffness: 420, damping: 32 } as const
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const places = (step: number) => String(step).split(".")[1]?.length ?? 0
/** Past an end the pull gets heavy, like rubber. */
const soft = (over: number, room: number) => Math.sign(over) * room * (1 - 1 / (Math.abs(over) / (room * 2) + 1))

function Badge({ delta, x, text }: { delta: number; x: MotionValue<number>; text: string }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 -translate-x-1/2 rounded-full bg-foreground px-2 py-0.5 text-[12px] leading-[18px] font-semibold text-background tabular-nums"
      style={{ x }}
      initial={{ opacity: 0, y: 8, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.8 }}
      transition={{ type: "spring", stiffness: 500, damping: 26 }}
    >
      {delta >= 0 ? "+" : "−"}{text}
    </motion.span>
  )
}

/** A number you hold and pull. A small badge says how far you are from where you began. */
export function ScrubNumber({ label, value: given, defaultValue = 0, onValueChange, onCommit, min = 0, max = 100, step = 1, unit, pixels = 2, color, disabled, className }: ScrubNumberProps) {
  const id = useId()
  const [own, setOwn] = useState(defaultValue)
  const value = given ?? own
  const [typing, setTyping] = useState<string | null>(null)
  const [pull, setPull] = useState<{ from: number; raw: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const held = useRef<{ x: number; from: number; at: number; moved: boolean } | null>(null)
  const editing = useRef(false)
  const badge = useMotionValue(0)
  // How far the field leans over its end, in px.
  const lean = useMotionValue(0)
  const x = useTransform(lean, (v) => v * 0.35)
  const wide = useTransform(lean, (v) => 1 + Math.abs(v) / 900)
  const digits = places(step)
  const write = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: Math.max(digits, 1), useGrouping: false })

  const set = (next: number) => {
    const v = +clamp(Math.round((next - min) / step) * step + min, min, max).toFixed(digits)
    if (v !== value) {
      setOwn(v)
      onValueChange?.(v)
    }
    return v
  }

  const edit = (all: boolean) => {
    editing.current = true
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true })
      if (all) input.current?.select()
    })
  }
  const commit = (next: number) => {
    const v = set(next)
    onCommit?.(v)
  }

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button || typing !== null) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = { x: e.clientX, from: value, at: value, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current
    const box = root.current?.getBoundingClientRect()
    if (!h || !box) return
    if (!h.moved && Math.abs(e.clientX - h.x) < 3) return
    h.moved = true
    // Shift goes ten times as fast, Alt ten times as fine.
    const pace = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
    h.at += ((e.clientX - h.x) / pixels) * step * pace
    h.x = e.clientX
    const over = h.at > max ? h.at - max : h.at < min ? h.at - min : 0
    const room = (max - min) * 0.2
    lean.set(over ? (soft(over, room) / room) * 60 : 0)
    badge.set(clamp(e.clientX - box.left, -80, box.width + 80))
    set(h.at)
    setPull({ from: h.from, raw: over ? clamp(h.at, min, max) + soft(over, room) : clamp(h.at, min, max) })
  }
  const up = () => {
    const h = held.current
    held.current = null
    setPull(null)
    animate(lean, 0, { type: "spring", stiffness: 520, damping: 18 })
    if (!h) return
    if (h.moved) onCommit?.(value)
    else {
      setTyping(write(value))
      edit(true)
    }
  }
  const finish = (keep: boolean) => {
    // The field is gone after Escape, and its blur must not save the text.
    if (!editing.current) return
    editing.current = false
    if (keep && typing !== null && typing.trim() !== "" && Number.isFinite(Number(typing.replace(",", ".")))) commit(Number(typing.replace(",", ".")))
    setTyping(null)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || typing !== null) return
    const move = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]
    if (move) {
      e.preventDefault()
      commit(value + move * step * (e.shiftKey ? 10 : 1))
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault()
      commit(e.key === "Home" ? min : max)
    } else if (e.key === "Enter" || /^[\d.-]$/.test(e.key)) {
      e.preventDefault()
      setTyping(e.key === "Enter" ? write(value) : e.key)
      edit(e.key === "Enter")
    }
  }

  const over = pull !== null && (pull.raw > max || pull.raw < min)
  const shown = pull && over ? pull.raw : value
  const delta = pull ? shown - pull.from : 0
  return (
    <MotionConfig reducedMotion="user">
      <motion.div ref={root} style={{ x, scaleX: wide }} className={cn("relative w-52 text-[15px] select-none", disabled && "opacity-50", className)}>
        <AnimatePresence>{pull && <Badge key="badge" x={badge} delta={delta} text={write(Math.abs(delta))} />}</AnimatePresence>
        <div
          role="slider"
          tabIndex={typing === null && !disabled ? 0 : -1}
          aria-labelledby={id}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={`${write(value)}${unit ? ` ${unit}` : ""}`}
          aria-disabled={disabled}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
          className={cn("group relative flex h-11 touch-none items-center justify-between overflow-hidden rounded-xl bg-muted px-3.5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", typing === null && !disabled && "cursor-ew-resize")}
        >
          <motion.span aria-hidden className={cn("absolute inset-y-0 left-0", !color && "bg-foreground/12")} style={{ background: color }} initial={false} animate={{ width: `${((value - min) / (max - min || 1)) * 100}%` }} transition={pull ? { duration: 0 } : SPRING} />
          <span id={id} className={cn("relative transition-colors", pull ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>{label}</span>
          <span className={cn("relative flex items-baseline gap-1 font-medium tabular-nums transition-opacity duration-150", over && "opacity-55")}>
            {typing === null ? (
              write(shown)
            ) : (
              <input
                ref={input}
                aria-label={label}
                inputMode="decimal"
                value={typing}
                onChange={(e) => setTyping(e.target.value)}
                onBlur={() => finish(true)}
                onKeyDown={(e) => {
                  e.stopPropagation()
                  if (e.key !== "Enter" && e.key !== "Escape") return
                  finish(e.key === "Enter")
                  requestAnimationFrame(() => root.current?.querySelector<HTMLElement>("[role=slider]")?.focus())
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="w-16 bg-transparent text-right font-medium outline-none"
              />
            )}
            {unit && <span className="font-normal text-muted-foreground">{unit}</span>}
          </span>
        </div>
      </motion.div>
    </MotionConfig>
  )
}
