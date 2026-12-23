"use client"

// Rebuilt from the preview of Shred to delete by DesignBookmark (https://designbookmark.com/motion/shred-to-delete). No source code was used.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { animate, AnimatePresence, motion, motionValue, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type ShredToDeleteProps = {
  /** What goes through the shredder: the content of the card. Without it the button is off. */
  children?: ReactNode
  /** Called once, when the card is all strips. Pass the next card, or nothing, as `children`. */
  onDelete?: () => void
  /** How long the strips can still be called back, in ms: the button then reads "Undo". 0 turns it off. */
  undoMs?: number
  /** Called when the strips are called back. Pass the deleted card as `children` again. */
  onUndo?: () => void
  /** How long to hold, in ms. */
  holdMs?: number
  /** How many strips the shredder cuts, 4 to 24. */
  strips?: number
  /** Width of the button, in px. The card is 40px narrower. Never wider than its container. */
  width?: number
  /** Height of the card, in px. */
  cardHeight?: number
  /** Text of the button at rest. */
  label?: string
  /** Text while the card is fed in. */
  busyLabel?: string
  /** Text once it is gone. */
  doneLabel?: string
  /** Text while the strips can be called back. */
  undoLabel?: string
  /** The card. Defaults to the theme's muted surface. */
  cardColor?: string
  /** Every other strip, so the cuts can be read. Defaults to a shade off the card. */
  stripColor?: string
  /** The button. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Text and icon of the button. Defaults to the theme's background. */
  buttonTextColor?: string
  className?: string
}

const BUTTON = 56
const GAP = 18
const MOST = 24
const FALL = 0.8 // s until the strips are gone
const NEXT_MS = 800 // the next card drops in
const HOME = { type: "spring", stiffness: 320, damping: 19 } as const // the card zipping back out
const KNIT = { type: "spring", stiffness: 620, damping: 34 } as const // a strip falling back in line
const PRESS = { type: "spring", stiffness: 520, damping: 20 } as const
const DROP = { type: "spring", stiffness: 380, damping: 21 } as const
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** The same "random" number for the same strip, between -1 and 1. */
const noise = (i: number, k: number) => {
  const n = Math.sin(i * 91.7 + k * 37.3) * 43758.5
  return (n - Math.floor(n)) * 2 - 1
}

/**
 * Hold the button and the card above is fed through it like a paper shredder, coming out below
 * in strips. Let go early and the strips line up and zip back; hold to the end and they fall.
 */
export function ShredToDelete({
  children,
  onDelete,
  undoMs = 0,
  onUndo,
  holdMs = 1350,
  strips = 12,
  width = 296,
  cardHeight = 60,
  label = "Hold to delete",
  busyLabel = "Shredding",
  doneLabel = "Deleted",
  undoLabel = "Undo",
  cardColor,
  stripColor,
  buttonColor,
  buttonTextColor,
  className,
}: ShredToDeleteProps) {
  const reduce = !!useReducedMotion()
  const count = Math.round(clamp(strips, 4, MOST))
  const empty = children === undefined || children === null || children === false
  const [phase, setPhase] = useState<"idle" | "feeding" | "gone">("idle")
  const [cut, setCut] = useState<ReactNode>(null) // the deleted card, while its strips fall

  const mode = useRef<"idle" | "feeding" | "gone" | "rewind">("idle")
  const run = useRef<{ stop: () => void } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const undoArmed = useRef(false)

  const feed = useMotionValue(0) // 0 at rest, 1 all the way through
  const fall = useMotionValue(0) // seconds since the strips were let go
  const enter = useMotionValue(1) // the next card dropping in
  const press = useMotionValue(1)
  const [loose] = useState(() => Array.from({ length: MOST }, () => motionValue(1))) // 1 fanned out, 0 in line

  const travel = GAP + cardHeight + 2
  const cardY = useTransform([feed, enter], ([f, e]: number[]) => f * travel - (1 - e) * 16)
  const cardOpacity = useTransform(enter, (e) => clamp(e * 2, 0, 1))

  const loosen = useCallback(
    (to: number, stagger = 0) => loose.map((m, i) => animate(m, to, reduce ? { duration: 0 } : { ...KNIT, delay: i * stagger })),
    [loose, reduce],
  )

  /** The strips line up, then the card is pulled back out of the slot. */
  const zip = () => {
    const out = feed.get() * travel > GAP
    loosen(0, 0.012)
    run.current = animate(feed, 0, reduce ? { duration: 0.2 } : { ...HOME, velocity: 0, delay: out ? 0.17 : 0 })
  }

  const finish = () => {
    mode.current = "gone"
    undoArmed.current = false
    setCut(children)
    setPhase("gone")
    animate(press, 1, PRESS)
    fall.jump(0)
    run.current = animate(fall, FALL, { duration: FALL, ease: "linear" })
    onDelete?.()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      mode.current = "idle"
      feed.jump(0)
      fall.jump(0)
      setCut(null)
      setPhase("idle")
      enter.jump(0)
      animate(enter, 1, reduce ? { duration: 0.2 } : DROP)
    }, Math.max(NEXT_MS, undoMs))
  }

  const start = () => {
    if (mode.current !== "idle" || empty) return
    mode.current = "feeding"
    setPhase("feeding")
    run.current?.stop()
    loosen(1)
    animate(press, 0.985, PRESS)
    // Linear while held: a motor pulls at one speed. It carries on from wherever the last try got to.
    const from = Math.max(0, feed.get())
    feed.jump(from)
    run.current = animate(feed, 1, { duration: ((1 - from) * holdMs) / 1000, ease: "linear", onComplete: finish })
  }

  const stop = () => {
    if (mode.current !== "feeding") return
    mode.current = "idle"
    run.current?.stop()
    setPhase("idle")
    animate(press, 1, PRESS)
    zip()
  }

  const undo = () => {
    if (mode.current !== "gone" || undoMs <= 0) return
    mode.current = "rewind"
    clearTimeout(timer.current)
    run.current?.stop()
    setPhase("idle")
    onUndo?.()
    run.current = animate(fall, 0, {
      duration: reduce ? 0 : fall.get() * 0.6,
      ease: "easeOut",
      onComplete: () => {
        mode.current = "idle"
        setCut(null)
        zip()
      },
    })
  }

  useEffect(
    () => () => {
      run.current?.stop()
      clearTimeout(timer.current)
    },
    [],
  )

  const undoable = phase === "gone" && undoMs > 0
  const text = phase === "feeding" ? busyLabel : phase === "gone" ? (undoable ? undoLabel : doneLabel) : label
  const isKey = (e: KeyboardEvent) => e.key === " " || e.key === "Enter"
  const paper = cut ?? children

  return (
    <div className={cn("relative max-w-full select-none", className)} style={{ width, height: cardHeight + GAP + BUTTON }}>
      {/* The card, cut off halfway behind the button. */}
      <div className="absolute inset-x-5 top-0 [clip-path:inset(-60px_-60px_0)]" style={{ height: cardHeight + GAP + BUTTON / 2 }}>
        {!empty && (
          <motion.div style={{ y: cardY, opacity: cardOpacity }}>
            <Card height={cardHeight} color={cardColor}>
              {children}
            </Card>
          </motion.div>
        )}
      </div>

      {/* The same card, cut in strips, from halfway behind the button down. */}
      <div
        aria-hidden
        inert
        className="pointer-events-none absolute inset-x-5 bottom-0 [clip-path:inset(0_-80px_-400px)]"
        style={{ height: BUTTON / 2 }}
      >
        {paper !== null &&
          paper !== undefined &&
          paper !== false &&
          Array.from({ length: count }, (_, i) => (
            <Strip key={i} index={i} count={count} height={cardHeight} travel={travel} feed={feed} fall={fall} loose={loose[i]} reduce={reduce}>
              <Card height={cardHeight} color={i % 2 ? (stripColor ?? "color-mix(in oklab, var(--muted), var(--foreground) 8%)") : cardColor}>
                {paper}
              </Card>
            </Strip>
          ))}
      </div>

      <motion.button
        type="button"
        aria-label={undoable ? undoLabel : label}
        disabled={empty && phase === "idle"}
        className={cn(
          "absolute inset-x-0 bottom-0 cursor-pointer touch-none rounded-[18px] bg-foreground text-[15px] font-semibold tracking-[-0.01em] text-background shadow-[0_7px_9px_-7px_rgb(0_0_0/.55)] [-webkit-tap-highlight-color:transparent]",
          "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/80 disabled:cursor-default",
        )}
        style={{ height: BUTTON, scale: press, backgroundColor: buttonColor, color: buttonTextColor }}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.button !== 0) return
          undoArmed.current = mode.current === "gone"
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
          if (e.repeat) return
          if (mode.current === "gone") undo()
          else start()
        }}
        onKeyUp={(e: KeyboardEvent) => {
          if (!isKey(e)) return
          e.preventDefault()
          stop()
        }}
        onClick={(e: MouseEvent) => {
          // The click that ends the hold itself must not undo it.
          if (mode.current === "gone") {
            if (undoArmed.current || e.detail === 0) undo()
          } else if (e.detail === 0) {
            // Screen readers click without holding: that starts the feed, a second click lets go.
            if (mode.current === "feeding") stop()
            else start()
          }
        }}
        onContextMenu={(e: MouseEvent) => e.preventDefault()}
      >
        <motion.span
          aria-hidden
          className="flex h-full items-center justify-center gap-2.5"
          animate={{ x: phase === "feeding" && !reduce ? [0, 0.7, -0.6, 0.5, -0.7, 0] : 0 }}
          transition={phase === "feeding" ? { duration: 0.17, repeat: Infinity, ease: "linear" } : { duration: 0.1 }}
        >
          <Bin rattle={phase === "feeding" && !reduce} />
          <Rolling text={text} reduce={reduce} />
        </motion.span>
      </motion.button>
      <span className="sr-only" role="status">
        {phase === "gone" ? doneLabel : ""}
      </span>
    </div>
  )
}

function Card({ children, height, color }: { children: ReactNode; height: number; color?: string }) {
  return (
    <div className="flex w-full items-center rounded-[17px] bg-muted px-2.5 text-foreground" style={{ height, backgroundColor: color }}>
      {children}
    </div>
  )
}

type StripProps = {
  index: number
  count: number
  height: number
  travel: number
  feed: MotionValue<number>
  fall: MotionValue<number>
  loose: MotionValue<number>
  reduce: boolean
  children: ReactNode
}

/** One strip: a window onto its own slice of the card. */
function Strip({ index, count, height, travel, feed, fall, loose, reduce, children }: StripProps) {
  const side = ((index + 0.5) / count) * 2 - 1 // -1 left edge, 1 right edge
  const out = (f: number) => clamp(f * travel - GAP - 1, 0, height) // px past the slot
  // Each strip drops in its own time, so the row breaks up.
  const drop = (t: number) => {
    const s = Math.max(0, t - 0.05 - 0.035 * noise(index, 1))
    return reduce ? 0 : s * (18 + 50 * noise(index, 2)) + 0.5 * 1500 * s * s
  }
  const transform = useTransform([feed, fall, loose], ([f, t, l]: number[]) => {
    const o = out(f)
    const share = o / height
    const lean = (-side * 12 + noise(index, 3) * 2.5) * Math.pow(share, 0.8) * l
    const turn = reduce ? 0 : noise(index, 4) * 75 * t * Math.min(1, t * 4) - lean * Math.min(1, t * 5) * 0.8
    const x = side * 4 * share * l + side * 26 * t
    // From the middle of the button, where the window starts, to the top of the strip.
    const y = f * travel + BUTTON - 4 - (height + GAP + BUTTON / 2)
    return `translate(${x.toFixed(2)}px, ${(y + drop(t)).toFixed(2)}px) rotate(${(reduce ? 0 : lean + turn).toFixed(2)}deg)`
  })
  // It hinges where the slot holds it, and once let go around its own middle.
  const transformOrigin = useTransform([feed, fall], ([f, t]: number[]) => `50% ${height - out(f) + (height / 2) * Math.min(1, t * 6)}px`)
  const opacity = useTransform(fall, (t) => (reduce ? 1 - clamp(t * 4, 0, 1) : 1 - clamp((drop(t) - 34) / 84, 0, 1)))
  return (
    <motion.div
      className="absolute top-0 overflow-hidden"
      style={{ height, left: `${(index / count) * 100}%`, width: `calc(${100 / count}% + 0.3px)`, transform, transformOrigin, opacity }}
    >
      <div className="absolute top-0" style={{ width: `${count * 100}%`, left: `${-index * 100}%` }}>
        {children}
      </div>
    </motion.div>
  )
}

/** A bin whose lid shakes while the motor runs. */
function Bin({ rattle }: { rattle: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0 overflow-visible">
      <path d="M5.5 7l.9 12.2a2 2 0 0 0 2 1.8h7.2a2 2 0 0 0 2-1.8L18.5 7M10 11v6M14 11v6" />
      <motion.path
        d="M3.5 6.5h17M8.5 6.5V4.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2"
        style={{ transformBox: "view-box", transformOrigin: "20px 7px" }}
        animate={{ rotate: rattle ? [4, 10, 5, 12, 4] : 0, y: rattle ? -0.6 : 0 }}
        transition={rattle ? { duration: 0.32, repeat: Infinity, ease: "easeInOut" } : { type: "spring", stiffness: 600, damping: 18 }}
      />
    </svg>
  )
}

/** The new text rolls in from below while the box takes its width. */
function Rolling({ text, reduce }: { text: string; reduce: boolean }) {
  const ghost = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number>()
  useEffect(() => {
    const el = ghost.current
    if (!el) return
    const watch = new ResizeObserver(() => setWidth(Math.ceil(el.offsetWidth)))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const roll = reduce ? { duration: 0 } : ROLL
  return (
    <motion.span className="relative block h-6 overflow-hidden whitespace-nowrap" initial={false} animate={width ? { width } : {}} transition={roll}>
      <span ref={ghost} className={cn("invisible inline-block leading-6", width && "absolute left-0")}>
        {text}
      </span>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="absolute top-0 left-0 leading-6"
          initial={reduce ? false : { y: 22, opacity: 0.4, filter: "blur(2px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -22, opacity: 0.4, filter: "blur(2px)" }}
          transition={{ ...roll, filter: { duration: reduce ? 0 : 0.18 } }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  )
}
