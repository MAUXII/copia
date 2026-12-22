"use client"

// Rebuilt from Star Rating by DesignBookmark (https://designbookmark.com/motion/star-rating).
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type StarRatingProps = {
  /** The line above the stars. */
  question: string
  /** The word for no rating, then one per star. Their number sets how many stars there are. */
  labels?: string[]
  /** Controlled rating, 0 for none. */
  value?: number
  /** Starting rating when uncontrolled. */
  defaultValue?: number
  /** Called when a rating is set: a press, the end of a slide, or an arrow key. 0 means cleared. */
  onValueChange?: (value: number) => void
  /** Colour of a lit star. */
  starColor?: string
  /** Colour of an unlit star. Defaults to 14% of the theme's foreground. */
  emptyColor?: string
  /** Extra classes for the root. */
  className?: string
}

// Springs from the reference.
const FILL = { type: "spring", stiffness: 300, damping: 24 } as const
const POP = { type: "spring", stiffness: 520, damping: 13, velocity: 7 } as const
const WORD = { type: "spring", stiffness: 260, damping: 22 } as const
const STAGGER = 50 // ms between stars as they light
const LINE = 20 // px, height of one word
const LABELS = ["Tap a star", "Poor", "Okay", "Good", "Great", "Loved it"]
const EDGE = "linear-gradient(180deg, transparent 0, #000 18%, #000 82%, transparent 100%)"
const STAR = "M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/**
 * Stars that light one after another up to the one you point at, each with a pop, while the
 * word under them rolls to match. Slide along them to change your mind, let go to rate, or
 * slide off the left end to clear.
 */
export function StarRating({
  question,
  labels = LABELS,
  value,
  defaultValue = 0,
  onValueChange,
  starColor = "#ffd23f",
  emptyColor,
  className,
}: StarRatingProps) {
  const reduce = !!useReducedMotion()
  const id = useId()
  const row = useRef<HTMLDivElement>(null)
  const sliding = useRef<number | null>(null)
  const [own, setOwn] = useState(defaultValue)
  const [pointed, setPointed] = useState<number | null>(null)
  const count = labels.length - 1
  const rating = clamp(value ?? own, 0, count)
  const shown = pointed ?? rating

  const word = useMotionValue(shown)
  const wordY = useTransform(word, (w) => -LINE * w)
  useEffect(() => {
    const run = animate(word, shown, reduce ? { duration: 0 } : WORD)
    return () => run.stop()
  }, [word, shown, reduce])

  const rate = (next: number) => {
    if (next === rating) return
    setOwn(next)
    onValueChange?.(next)
  }

  /** How many stars reach the pointer: 0 when it is left of the first one. */
  const starsAt = (x: number) =>
    [...(row.current?.children ?? [])].filter((star) => star.getBoundingClientRect().left <= x).length

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || sliding.current !== null) return
    sliding.current = e.pointerId
    row.current?.setPointerCapture(e.pointerId)
    setPointed(starsAt(e.clientX))
  }
  const onPointerMove = (e: PointerEvent) => {
    if (sliding.current === null ? e.pointerType !== "touch" : sliding.current === e.pointerId) setPointed(starsAt(e.clientX))
  }
  const onPointerUp = (e: PointerEvent) => {
    if (sliding.current !== e.pointerId) return
    sliding.current = null
    rate(starsAt(e.clientX))
    const box = row.current?.getBoundingClientRect()
    const inside = box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
    if (e.pointerType === "touch" || !inside) setPointed(null)
  }
  const onPointerCancel = () => {
    sliding.current = null
    setPointed(null)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const next = {
      ArrowRight: rating + 1,
      ArrowUp: rating + 1,
      ArrowLeft: rating - 1,
      ArrowDown: rating - 1,
      Home: 1,
      End: count,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const to = clamp(next, 0, count)
    setPointed(null)
    rate(to)
    row.current?.querySelectorAll("button")[Math.max(to - 1, 0)]?.focus()
  }

  return (
    <div
      className={cn("w-[300px] max-w-full rounded-[28px] bg-muted px-4 py-[22px] text-center text-foreground", className)}
      style={
        {
          "--star-on": starColor,
          "--star-off": emptyColor ?? "color-mix(in srgb, var(--foreground) 14%, var(--muted))",
        } as CSSProperties
      }
    >
      <p id={id} className="text-[17px] leading-tight font-semibold tracking-[-0.02em]">
        {question}
      </p>
      <div
        ref={row}
        role="radiogroup"
        aria-labelledby={id}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={() => sliding.current === null && setPointed(null)}
        onKeyDown={onKeyDown}
        className="mx-auto mt-4 mb-3 flex w-fit cursor-pointer touch-pan-y gap-1.5 select-none"
      >
        {labels.slice(1).map((label, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={rating === i + 1}
            aria-label={`${i + 1} of ${count}, ${label}`}
            tabIndex={i === Math.max(rating - 1, 0) ? 0 : -1}
            // Pointer presses are handled by the row; this is for Enter, Space and screen readers.
            onClick={() => rate(i + 1)}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-xl",
              "[transition:scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.9] motion-reduce:active:scale-100",
              "focus-visible:outline-2 focus-visible:outline-foreground/80",
            )}
          >
            <Star lit={i < shown} delay={i * STAGGER} reduce={reduce} />
          </button>
        ))}
      </div>
      <div aria-hidden className="h-5 overflow-hidden" style={{ maskImage: EDGE, WebkitMaskImage: EDGE }}>
        <motion.div className="will-change-transform" style={{ y: wordY }}>
          {labels.map((label, i) => (
            <span key={i} className="block h-5 truncate text-[14px] leading-5 font-medium text-foreground/[.78]">
              {label}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

/** One star. Lighting waits its turn, then fills and pops; going out is immediate. */
function Star({ lit, delay, reduce }: { lit: boolean; delay: number; reduce: boolean }) {
  const fill = useMotionValue(lit ? 1 : 0)
  const scale = useMotionValue(1)
  const color = useTransform(fill, (f) => `color-mix(in srgb, var(--star-on) ${(clamp(f, 0, 1) * 100).toFixed(1)}%, var(--star-off))`)
  const was = useRef(lit)

  useEffect(() => {
    if (was.current === lit) return
    if (reduce) {
      was.current = lit
      fill.jump(lit ? 1 : 0)
      return
    }
    const timer = setTimeout(
      () => {
        was.current = lit
        animate(fill, lit ? 1 : 0, FILL)
        if (!lit) return
        scale.jump(0.7)
        animate(scale, 1, POP)
      },
      lit ? delay : 0,
    )
    return () => clearTimeout(timer)
  }, [lit, delay, reduce, fill, scale])

  return (
    <motion.svg viewBox="0 0 24 24" aria-hidden className="size-[34px] overflow-visible" style={{ scale }}>
      <motion.path d={STAR} strokeWidth={1.6} strokeLinejoin="round" style={{ fill: color, stroke: color }} />
    </motion.svg>
  )
}
