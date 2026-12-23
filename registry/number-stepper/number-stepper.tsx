"use client"

// Rebuilt from Number Stepper by DesignBookmark (https://designbookmark.com/motion/number-stepper).
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type NumberStepperProps = {
  /** What is being counted. */
  label: string
  /** Quiet second line, such as the limit. */
  description?: string
  /** Controlled value. Leave out to let the stepper keep it. */
  value?: number
  /** Starting value when uncontrolled. */
  defaultValue?: number
  onValueChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** Keep a button pressed to keep counting. */
  repeat?: boolean
  /** The card. Defaults to the theme's muted surface. */
  surfaceColor?: string
  /** The two round buttons. Defaults to a tint of the theme's foreground. */
  buttonColor?: string
  /** Number, label and signs. Defaults to the theme's foreground. */
  textColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const ROLL = { type: "spring", stiffness: 260, damping: 24 } as const // the number
const KICK = { type: "spring", stiffness: 600, damping: 14 } as const // the button at the wall
const NUDGE = { type: "spring", stiffness: 500, damping: 16 } as const // the number at the wall
const REPEAT_AFTER = 400
const REPEAT_EVERY = 140

/**
 * Minus and plus roll the number up or down. At the limit the button shakes and the
 * number leans the same way, so you feel the wall.
 */
export function NumberStepper({
  label,
  description,
  value: valueProp,
  defaultValue,
  onValueChange,
  min = 0,
  max = 10,
  step = 1,
  repeat = true,
  surfaceColor,
  buttonColor,
  textColor,
  className,
}: NumberStepperProps) {
  const id = useId()
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultValue ?? min)
  const value = valueProp ?? own
  const last = Math.floor((max - min) / step + 1e-6)
  const at = Math.min(last, Math.max(0, Math.round((value - min) / step)))
  const show = (i: number) => (i < 0 || i > last ? "" : String(Number((min + i * step).toFixed(6))))

  const roll = useMotionValue(at) // the position on the roll, in steps; it runs through every number on the way
  const lean = useMotionValue(0)
  const kicks = { [-1]: useMotionValue(0), [1]: useMotionValue(0) }
  const latest = useRef(at)

  useEffect(() => {
    latest.current = at
    const run = animate(roll, at, reduce ? { duration: 0 } : ROLL)
    return () => run.stop()
  }, [at, roll, reduce])

  /** Returns false at the wall. */
  const change = (dir: -1 | 1) => {
    const next = latest.current + dir
    if (next < 0 || next > last) {
      if (!reduce) {
        animate(kicks[dir], 0, { ...KICK, velocity: 190 * dir })
        animate(lean, 0, { ...NUDGE, velocity: 150 * dir })
      }
      return false
    }
    latest.current = next
    const v = Number(show(next))
    setOwn(v)
    onValueChange?.(v)
    // A controlled parent may refuse the change: the next press starts from what it shows.
    return true
  }
  const newest = useRef(change)
  useEffect(() => {
    newest.current = change
    latest.current = at
  })

  const onKeyDown = (e: KeyboardEvent) => {
    const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key] as -1 | 1 | undefined
    if (!dir) return
    e.preventDefault()
    change(dir)
  }

  const digits = Math.max(show(0).length, show(last).length)

  return (
    <div
      role="group"
      aria-labelledby={id}
      onKeyDown={onKeyDown}
      className={cn("flex w-[320px] max-w-full items-center justify-between gap-4 rounded-[28px] bg-muted p-5 text-foreground select-none", className)}
      style={{ backgroundColor: surfaceColor, color: textColor }}
    >
      <span className="grid min-w-0 gap-0.5">
        <b id={id} className="truncate text-[17px] leading-tight font-semibold tracking-[-0.01em]">
          {label}
        </b>
        {description && <span className="truncate text-[13px] text-muted-foreground">{description}</span>}
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        <Step dir={-1} label={`Decrease ${label}`} off={at === 0} kick={kicks[-1]} change={newest} repeat={repeat} color={buttonColor}>
          <path d="M6 12h12" />
        </Step>
        <motion.span
          aria-hidden
          className="relative h-10 overflow-hidden text-[32px] leading-none font-semibold tracking-[-0.02em] tabular-nums"
          style={{ x: lean, width: `max(44px, ${digits * 0.62 + 0.3}em)` }}
        >
          <Num roll={roll} slot={0} show={show} />
          <Num roll={roll} slot={1} show={show} />
        </motion.span>
        <Step dir={1} label={`Increase ${label}`} off={at === last} kick={kicks[1]} change={newest} repeat={repeat} color={buttonColor}>
          <path d="M6 12h12M12 6v12" />
        </Step>
      </span>
      <output className="sr-only" aria-live="polite">
        {show(at)}
      </output>
    </div>
  )
}

/** One of the two numbers in view: the one the roll is leaving or the one it is reaching. */
function Num({ roll, slot, show }: { roll: MotionValue<number>; slot: 0 | 1; show: (i: number) => string }) {
  const off = (x: number) => Math.floor(x) + slot - x
  const text = useTransform(roll, (x) => show(Math.floor(x) + slot))
  const y = useTransform(roll, (x) => `${off(x) * 100}%`)
  const opacity = useTransform(roll, (x) => Math.max(0, 1 - Math.abs(off(x))))
  return (
    <motion.span className="absolute inset-0 grid place-items-center" style={{ y, opacity }}>
      <motion.span>{text}</motion.span>
    </motion.span>
  )
}

type StepProps = {
  dir: -1 | 1
  label: string
  off: boolean
  kick: MotionValue<number>
  change: { current: (dir: -1 | 1) => boolean }
  repeat: boolean
  color?: string
  children: ReactNode
}

function Step({ dir, label, off, kick, change, repeat, color, children }: StepProps) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const repeated = useRef(false) // the press already counted, so its click must not
  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])

  const hold = (e: PointerEvent) => {
    repeated.current = false
    if (!repeat || e.button !== 0) return
    const again = () => {
      repeated.current = true
      if (change.current(dir)) timer.current = setTimeout(again, REPEAT_EVERY)
    }
    stop()
    timer.current = setTimeout(again, REPEAT_AFTER)
  }

  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-disabled={off}
      onPointerDown={hold}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // A keyboard click (detail 0) always counts.
        if (repeated.current && e.detail !== 0) return
        change.current(dir)
      }}
      className="group grid size-11 cursor-pointer touch-manipulation place-items-center rounded-full bg-foreground/[.09] [transition:scale_.22s_cubic-bezier(.23,1,.32,1)] [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80 active:scale-[.93] motion-reduce:active:scale-100"
      style={{ x: kick, backgroundColor: color }}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("size-[18px] transition-opacity duration-200", off && "opacity-40")}
      >
        {children}
      </svg>
    </motion.button>
  )
}
