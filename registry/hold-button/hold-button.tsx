"use client"

// Rebuilt from Hold Button by DesignBookmark (https://designbookmark.com/motion/hold-button).
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type HoldButtonProps = {
  /** Text on the pill. */
  children: string
  /** Icon before the text, drawn at 18px. */
  icon?: ReactNode
  /** Called once, when the hold reaches the end. */
  onConfirm?: () => void
  /** Text that rolls in when the pill was tapped instead of held. Empty turns it off. */
  hint?: string
  /** What screen readers hear when it is confirmed. */
  doneLabel?: string
  /** How long to hold, in ms. */
  holdMs?: number
  /** How long the check stays before the pill opens again, in ms. `Infinity` keeps it. */
  doneMs?: number
  /** Width of the pill, in px. It never gets wider than its container. */
  width?: number
  disabled?: boolean
  /** The empty pill. Defaults to the theme's muted surface. */
  surfaceColor?: string
  /** The fill that grows while you hold. Defaults to the theme's foreground. */
  fillColor?: string
  /** Text where the fill covers it. Defaults to the theme's background. */
  fillTextColor?: string
  /** The circle once confirmed. */
  doneColor?: string
  /** The check in the circle. */
  checkColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const RELEASE = { type: "spring", stiffness: 260, damping: 14 } as const // the fill running back
const MORPH = { type: "spring", stiffness: 320, damping: 20 } as const // pill to circle
const REOPEN = { type: "spring", stiffness: 256, damping: 20 } as const // circle to pill
const PRESS = { type: "spring", stiffness: 520, damping: 20 } as const
const SHAKE = { type: "spring", stiffness: 700, damping: 9 } as const
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const
const HEIGHT = 56
const TAP = 0.35 // let go before this much and it counts as a tap
const HINT_MS = 1100

/**
 * Press and hold to confirm. The pill fills from the left and its text inverts exactly at
 * the edge of the fill. Let go early and the fill runs back while the pill shakes "no";
 * hold to the end and it closes into a circle that draws a check.
 */
export function HoldButton({
  children,
  icon,
  onConfirm,
  hint = "Keep holding",
  doneLabel = "Done",
  holdMs = 1200,
  doneMs = 1700,
  width = 220,
  disabled,
  surfaceColor,
  fillColor,
  fillTextColor,
  doneColor = "#34d17a",
  checkColor = "#000000",
  className,
}: HoldButtonProps) {
  const reduce = !!useReducedMotion()
  const [done, setDone] = useState(false)
  const [hinting, setHinting] = useState(false)
  const mode = useRef<"idle" | "holding" | "done">("idle")
  const filling = useRef<{ stop: () => void } | null>(null)
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const fill = useMotionValue(0) // 0..1
  const open = useMotionValue(1) // 1 pill, 0 circle
  const press = useMotionValue(1)
  const shake = useMotionValue(0)

  const spring = useCallback((s: object) => (reduce ? { duration: 0 } : s), [reduce])

  const confirm = () => {
    mode.current = "done"
    clearTimeout(hintTimer.current)
    setHinting(false)
    setDone(true)
    animate(open, 0, spring(MORPH))
    animate(press, 1, spring({ ...PRESS, velocity: 2.5 }))
    onConfirm?.()
  }

  const start = () => {
    if (mode.current !== "idle" || disabled) return
    mode.current = "holding"
    animate(press, 0.96, spring(PRESS))
    // Linear while held: it is a progress bar. It carries on from wherever the last try got to.
    const from = Math.max(0, fill.get())
    fill.jump(from)
    filling.current = animate(fill, 1, { duration: ((1 - from) * holdMs) / 1000, ease: "linear", onComplete: confirm })
  }

  const stop = () => {
    if (mode.current !== "holding") return
    mode.current = "idle"
    filling.current?.stop()
    const got = fill.get()
    animate(press, 1, spring(PRESS))
    animate(fill, 0, spring({ ...RELEASE, velocity: 0 }))
    if (!reduce) animate(shake, 0, { ...SHAKE, velocity: shake.getVelocity() + 260 * Math.min(1, got * 2 + 0.3) })
    if (hint && got < TAP) {
      setHinting(true)
      clearTimeout(hintTimer.current)
      hintTimer.current = setTimeout(() => setHinting(false), HINT_MS)
    }
  }

  useEffect(() => {
    if (!done || !Number.isFinite(doneMs)) return
    const timer = setTimeout(() => {
      fill.jump(0)
      setDone(false)
      mode.current = "idle"
      animate(open, 1, spring(REOPEN))
    }, doneMs)
    return () => clearTimeout(timer)
  }, [done, doneMs, fill, open, spring])

  useEffect(
    () => () => {
      filling.current?.stop()
      clearTimeout(hintTimer.current)
    },
    [],
  )

  const pill = useTransform(open, (o) => `calc(${HEIGHT}px + (100% - ${HEIGHT}px) * ${o})`)
  const fillWidth = useTransform(fill, (f) => `${Math.max(0, f) * 100}%`)
  // The second label only shows where the fill is.
  const clipPath = useTransform(fill, (f) => `inset(0 ${(1 - Math.min(1, Math.max(0, f))) * 100}% 0 0)`)

  const isKey = (e: KeyboardEvent) => e.key === " " || e.key === "Enter"
  const text = hinting ? hint : children

  return (
    <span className={cn("inline-grid max-w-full justify-items-center", className)} style={{ width, height: HEIGHT }}>
      <motion.button
        type="button"
        aria-label={children}
        disabled={disabled}
        className={cn(
          "relative block h-full cursor-pointer touch-none overflow-hidden rounded-[28px] bg-muted text-[15px] font-semibold tracking-[-0.01em] text-foreground select-none [-webkit-tap-highlight-color:transparent]",
          "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/80 disabled:cursor-default disabled:opacity-50",
        )}
        style={{ width: pill, x: shake, scale: press, backgroundColor: done ? doneColor : surfaceColor }}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.button !== 0) return
          start()
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {} // a scripted event has no pointer to capture
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onBlur={stop}
        onKeyDown={(e: KeyboardEvent) => {
          if (!isKey(e)) return
          e.preventDefault()
          if (!e.repeat) start()
        }}
        onKeyUp={(e: KeyboardEvent) => {
          if (!isKey(e)) return
          e.preventDefault()
          stop()
        }}
        onClick={(e) => {
          // Screen readers click without holding: that starts the hold, a second click lets go.
          if (e.detail !== 0) return
          if (mode.current === "holding") stop()
          else start()
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Label text={text} icon={icon} done={done} reduce={reduce} />
        <motion.span
          aria-hidden
          className="absolute inset-y-0 left-0 bg-foreground"
          style={{ width: fillWidth, backgroundColor: fillColor, opacity: done ? 0 : 1 }}
        />
        <motion.span
          aria-hidden
          className="absolute inset-0 text-background"
          style={{ clipPath, color: fillTextColor }}
        >
          <Label text={text} icon={icon} done={done} reduce={reduce} />
        </motion.span>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke={checkColor}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("absolute top-1/2 left-1/2 -mt-[13px] -ml-[13px] size-[26px]", done ? "opacity-100 [transition:opacity_.1s_.12s]" : "opacity-0")}
        >
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            pathLength={24}
            strokeDasharray="24 30"
            className={cn(!done ? "[stroke-dashoffset:25]" : "[stroke-dashoffset:0] motion-safe:[transition:stroke-dashoffset_.45s_cubic-bezier(.65,0,.35,1)_.16s]")}
          />
        </svg>
      </motion.button>
      <span className="sr-only" role="status">
        {done ? doneLabel : hinting ? hint : ""}
      </span>
    </span>
  )
}

/** Icon and text. A new text rolls in from below while the old one leaves on top. */
function Label({ text, icon, done, reduce }: { text: string; icon?: ReactNode; done: boolean; reduce: boolean }) {
  return (
    <span aria-hidden className={cn("absolute inset-0 transition-[opacity,filter] duration-200", done && "opacity-0 blur-[4px]")}>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap [&_svg]:size-[18px] [&_svg]:shrink-0"
          initial={reduce ? false : { y: 26, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -26, opacity: 0 }}
          transition={reduce ? { duration: 0 } : ROLL}
        >
          {icon}
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
