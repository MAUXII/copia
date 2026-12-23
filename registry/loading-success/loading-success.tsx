"use client"

// Rebuilt from Loading Success by DesignBookmark (https://designbookmark.com/motion/loading-success).
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type LoadingSuccessProps = {
  /**
   * The work to wait for. Return or resolve to `false` (or reject) to say it failed: the
   * circle opens into the error pill instead, and a press tries again.
   */
  action?: () => void | boolean | Promise<void | boolean>
  /** Text of the button. */
  label?: string
  /** Text next to the check. */
  doneLabel?: string
  /** Text next to the cross when the action failed. */
  errorLabel?: string
  /** Read out while the action runs. */
  loadingLabel?: string
  /** Shortest time the spinner stays, in ms, so a fast answer does not flash. */
  minDuration?: number
  /** How long the result stays before the button comes back, in ms. */
  holdDuration?: number
  /** Fill of the button. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Text and spinner of the button. Defaults to the theme's background. */
  buttonTextColor?: string
  /** Fill once the action is done. */
  doneColor?: string
  /** Check and text on the done fill. */
  doneTextColor?: string
  /** Fill when the action failed. */
  errorColor?: string
  /** Cross and text on the error fill. */
  errorTextColor?: string
  /** The button element. */
  ref?: Ref<HTMLButtonElement>
  className?: string
}

type Phase = "idle" | "loading" | "done" | "error"

// Springs from the reference: "stiffness damping".
const WIDTH = { type: "spring", stiffness: 300, damping: 22 } as const
const TEXT = { type: "spring", stiffness: 400, damping: 30 } as const
const SPINNER = { type: "spring", stiffness: 300, damping: 28 } as const
const RESULT = { type: "spring", stiffness: 220, damping: 20 } as const
const TINT = { type: "spring", stiffness: 200, damping: 30 } as const
const MARK = { type: "spring", stiffness: 120, damping: 20 } as const
const SHAKE = { type: "spring", stiffness: 520, damping: 16, velocity: 420 } as const
const NOW = { duration: 0 } as const
const HEIGHT = 56
const IDLE_WIDTH = 168
const RESULT_WIDTH = 140
const RING = "radial-gradient(circle closest-side, transparent 68%, #000 72%)"
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/**
 * A submit button. The pill closes into a round spinner, opens into a green pill with a
 * check that draws itself, then settles back. If the action fails it opens red, shakes
 * and offers to try again.
 */
export function LoadingSuccess({
  action,
  label = "Submit",
  doneLabel = "Sent",
  errorLabel = "Try again",
  loadingLabel = "Loading",
  minDuration = 1600,
  holdDuration = 2000,
  buttonColor = "var(--foreground)",
  buttonTextColor = "var(--background)",
  doneColor = "#34d17a",
  doneTextColor = "#04140a",
  errorColor = "#ff5a5f",
  errorTextColor = "#1c0405",
  ref,
  className,
}: LoadingSuccessProps) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<Phase>("idle")
  const [failed, setFailed] = useState(false) // kept while the result fades out
  const run = useRef(0)
  const textEl = useRef<HTMLSpanElement>(null)
  const resultEl = useRef<HTMLSpanElement>(null)

  const room = useMotionValue(IDLE_WIDTH) // space the button keeps in the layout
  const width = useMotionValue(IDLE_WIDTH)
  const text = useMotionValue(1)
  const spinner = useMotionValue(0)
  const result = useMotionValue(0)
  const tint = useMotionValue(0)
  const mark = useMotionValue(0)
  const x = useMotionValue(0)

  useLayoutEffect(() => {
    room.jump(Math.max(IDLE_WIDTH, (textEl.current?.offsetWidth ?? 0) + 56))
    if (phase === "idle" && !width.isAnimating()) width.jump(room.get())
  }, [label, phase, room, width])

  useEffect(() => {
    const go = (mv: typeof x, to: number, spring: object) => animate(mv, to, reduce ? NOW : spring)
    const timers: ReturnType<typeof setTimeout>[] = []
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, reduce ? 0 : ms))
    const ended = phase === "done" || phase === "error"
    go(spinner, phase === "loading" ? 1 : 0, SPINNER)
    go(result, ended ? 1 : 0, RESULT)
    go(tint, ended ? 1 : 0, TINT)
    if (phase === "loading") {
      go(text, 0, TEXT)
      go(width, HEIGHT, WIDTH)
      go(mark, 0, MARK)
    } else if (ended) {
      go(width, Math.max(RESULT_WIDTH, (resultEl.current?.offsetWidth ?? 0) + 56), WIDTH)
      after(150, () => go(mark, 1, MARK))
      if (phase === "error" && !reduce) animate(x, 0, SHAKE)
    } else {
      go(width, room.get(), WIDTH)
      go(mark, 0, MARK)
      after(120, () => go(text, 1, TEXT))
    }
    return () => timers.forEach(clearTimeout)
  }, [phase, reduce, room, width, text, spinner, result, tint, mark, x])

  useEffect(() => {
    if (phase !== "done" && phase !== "error") return
    const timer = setTimeout(() => setPhase("idle"), holdDuration)
    return () => clearTimeout(timer)
  }, [phase, holdDuration])

  useEffect(
    () => () => {
      run.current++ // an answer after unmount is ignored
    },
    [],
  )

  const press = async () => {
    if (phase === "loading" || phase === "done") return
    const id = ++run.current
    setPhase("loading")
    const wait = new Promise((resolve) => setTimeout(resolve, minDuration))
    let ok = true
    try {
      ok = (await action?.()) !== false
    } catch {
      ok = false
    }
    await wait
    if (run.current !== id) return
    setFailed(!ok)
    setPhase(ok ? "done" : "error")
  }

  const background = useTransform(
    tint,
    (g) =>
      `color-mix(in srgb, ${failed ? errorColor : doneColor} ${(clamp(g) * 100).toFixed(1)}%, ${buttonColor})`,
  )
  const textOpacity = useTransform(text, (t) => clamp(t))
  const textY = useTransform(text, (t) => (1 - t) * 14)
  const spinnerOpacity = useTransform(spinner, (p) => clamp(p))
  const spinnerScale = useTransform(spinner, (p) => 0.6 + 0.4 * clamp(p, 0, 1.2))
  const resultOpacity = useTransform(result, (d) => clamp(d))
  const resultY = useTransform(result, (d) => (1 - d) * 12)
  const drawn = useTransform(mark, (k) => 22 * (1 - clamp(k)))
  const inked = useTransform(mark, (k) => (k > 0.02 ? 1 : 0)) // no round cap left behind at zero length

  const name = { idle: label, loading: loadingLabel, done: doneLabel, error: errorLabel }[phase]
  const layer = "absolute inset-0 flex items-center justify-center whitespace-nowrap"

  return (
    <motion.span className={cn("relative inline-grid h-14 place-items-center", className)} style={{ width: room }}>
      <motion.button
        ref={ref}
        type="button"
        aria-label={name}
        aria-busy={phase === "loading"}
        aria-disabled={phase === "loading" || phase === "done"}
        onClick={press}
        className={cn(
          "relative h-14 cursor-pointer overflow-hidden rounded-full text-base font-semibold tracking-[-0.01em] aria-disabled:cursor-default",
          "[transition:scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
        )}
        style={{ width, x, background, color: buttonTextColor }}
      >
        <motion.span className={layer} style={{ opacity: textOpacity, y: textY }}>
          <span ref={textEl}>{label}</span>
        </motion.span>
        <motion.span
          className="absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6"
          style={{ opacity: spinnerOpacity, scale: spinnerScale }}
        >
          <span
            className="block size-full animate-spin rounded-full"
            style={{
              animationDuration: reduce ? "2.4s" : ".714s", // 1.4 turns a second
              animationPlayState: phase === "loading" ? "running" : "paused",
              background: "conic-gradient(transparent 0 10%, currentColor 85%, transparent 85%)",
              maskImage: RING,
              WebkitMaskImage: RING,
            }}
          />
        </motion.span>
        <motion.span
          className={layer}
          style={{ opacity: resultOpacity, y: resultY, color: failed ? errorTextColor : doneTextColor }}
        >
          <span ref={resultEl} className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" aria-hidden>
              <motion.path
                d={failed ? "M7 7l10 10M17 7L7 17" : "M5 12.5l4.5 4.5L19 7.5"}
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={22}
                style={{ strokeDashoffset: drawn, opacity: inked }}
              />
            </svg>
            {failed ? errorLabel : doneLabel}
          </span>
        </motion.span>
      </motion.button>
      <span role="status" className="sr-only">
        {phase === "idle" ? "" : name}
      </span>
    </motion.span>
  )
}
