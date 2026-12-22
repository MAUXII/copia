"use client"

// Rebuilt from Step Progress by DesignBookmark (https://designbookmark.com/motion/step-progress).
import { useEffect, useRef, useState } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type StepProgressProps = {
  /** Names of the steps, in order (two or more). The last one is the finish. */
  steps: string[]
  /** Controlled step, counted from 0. Leave out to let the component keep it. */
  value?: number
  /** Starting step when uncontrolled. */
  defaultValue?: number
  /** Called with the new step from Next, Back or a finished step. */
  onValueChange?: (step: number) => void
  /** Text of the main button. */
  nextLabel?: string
  /** Text of the second button. */
  backLabel?: string
  /** Text of the main button on the last step. */
  restartLabel?: string
  /** Colour of the line and of finished steps. */
  doneColor?: string
  /** Colour of the check on a finished step. */
  checkColor?: string
  /** Fill of the current step and the main button. Defaults to the theme's foreground. */
  activeColor?: string
  /** Text on the current step and the main button. Defaults to the theme's background. */
  activeTextColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const LINE = { type: "spring", stiffness: 160, damping: 22 } as const // the line's length
const FILL = { type: "spring", stiffness: 260, damping: 24 } as const // a step turning green
const CHECK = { type: "spring", stiffness: 140, damping: 20 } as const // the check drawing itself
const POP = { type: "spring", stiffness: 500, damping: 14, velocity: 6 } as const // the new current step
const ACTIVE = { type: "spring", stiffness: 300, damping: 26 } as const // its fill
const LABEL = { type: "spring", stiffness: 420, damping: 32 } as const // button text
const CHECK_DELAY = 120
const CHECK_LENGTH = 22
const NOW = { duration: 0 } as const
const DOT = "color-mix(in srgb, var(--foreground) 13%, var(--muted))"
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

const PRESS =
  "[transition:scale_.22s_cubic-bezier(.23,1,.32,1),opacity_.3s] active:scale-[.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"

/**
 * Progress through a few steps. The line springs to the current step, which pops up;
 * the step you leave turns green and its check draws itself. Press a finished step to
 * go straight back to it.
 */
export function StepProgress({
  steps,
  value,
  defaultValue = 0,
  onValueChange,
  nextLabel = "Next",
  backLabel = "Back",
  restartLabel = "Start over",
  doneColor = "#34d17a",
  checkColor = "#04140a",
  activeColor = "var(--foreground)",
  activeTextColor = "var(--background)",
  className,
}: StepProgressProps) {
  const reduce = useReducedMotion()
  const last = steps.length - 1
  const [own, setOwn] = useState(defaultValue)
  const current = clamp(value ?? own, 0, last)
  const end = current === last

  const line = useMotionValue(current / last)
  const width = useTransform(line, (l) => `${clamp(l) * 100}%`)
  useEffect(() => {
    const run = animate(line, current / last, reduce ? NOW : LINE)
    return () => run.stop()
  }, [line, current, last, reduce])

  const go = (step: number) => {
    const next = clamp(step, 0, last)
    if (next === current) return
    setOwn(next)
    onValueChange?.(next)
  }

  const label = end ? restartLabel : nextLabel
  return (
    <div className={cn("w-[356px] max-w-full rounded-[28px] bg-muted p-5 text-foreground", className)}>
      <ol className="relative mx-6 mt-1 h-[60px]">
        <li aria-hidden className="absolute inset-x-0 top-3.5 h-1 rounded-full" style={{ background: DOT }}>
          <motion.span className="block h-full rounded-full" style={{ width, background: doneColor }} />
        </li>
        {steps.map((name, i) => (
          <Step
            key={i}
            name={name}
            number={i + 1}
            left={`${(i / last) * 100}%`}
            current={i === current}
            done={i < current || (end && i === last)}
            reached={i <= current}
            reduce={!!reduce}
            colors={{ done: doneColor, check: checkColor, active: activeColor, text: activeTextColor }}
            onPress={() => i < current && go(i)}
          />
        ))}
      </ol>

      <div className="mt-6 flex gap-2.5">
        <button
          type="button"
          aria-disabled={current === 0}
          onClick={() => go(current - 1)}
          className={cn(
            "h-11 flex-1 cursor-pointer rounded-full bg-foreground/[.09] text-[15px] font-medium tracking-[-0.01em] aria-disabled:cursor-default",
            PRESS,
          )}
        >
          <span className={cn("transition-opacity duration-300", current === 0 && "opacity-40")}>{backLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => go(end ? 0 : current + 1)}
          className={cn("h-11 flex-1 cursor-pointer rounded-full text-[15px] font-semibold tracking-[-0.01em]", PRESS)}
          style={{ background: activeColor, color: activeTextColor }}
        >
          <motion.span
            key={label}
            className="block"
            initial={reduce ? false : { y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={LABEL}
          >
            {label}
          </motion.span>
        </button>
      </div>
    </div>
  )
}

type StepProps = {
  name: string
  number: number
  left: string
  current: boolean
  done: boolean
  reached: boolean
  reduce: boolean
  colors: { done: string; check: string; active: string; text: string }
  onPress: () => void
}

function Step({ name, number, left, current, done, reached, reduce, colors, onPress }: StepProps) {
  const fill = useMotionValue(done ? 1 : 0)
  const check = useMotionValue(done ? 1 : 0)
  const active = useMotionValue(current && !done ? 1 : 0)
  const pop = useMotionValue(1)
  const wasCurrent = useRef(current)

  useEffect(() => {
    animate(fill, done ? 1 : 0, reduce ? NOW : FILL)
    animate(active, current && !done ? 1 : 0, reduce ? NOW : ACTIVE)
    // The check waits for the green. Leaving early cancels it.
    const timer = setTimeout(
      () => animate(check, done ? 1 : 0, reduce ? NOW : CHECK),
      done && !reduce ? CHECK_DELAY : 0,
    )
    return () => clearTimeout(timer)
  }, [done, current, reduce, fill, active, check])

  useEffect(() => {
    if (wasCurrent.current === current) return
    wasCurrent.current = current
    if (!current || reduce) return
    pop.jump(0.7)
    animate(pop, 1, POP)
  }, [current, reduce, pop])

  // Green goes over the current step's fill, so one colour runs into the next.
  const background = useTransform([fill, active], ([f, a]: number[]) => {
    const under = `color-mix(in srgb, ${colors.active} ${(clamp(a) * 100).toFixed(1)}%, ${DOT})`
    return `color-mix(in srgb, ${colors.done} ${(clamp(f) * 100).toFixed(1)}%, ${under})`
  })
  const color = useTransform(active, (a) => (a > 0.5 ? colors.text : "var(--muted-foreground)"))
  const digit = useTransform(fill, (f) => 1 - clamp(f))
  const dash = useTransform(check, (c) => CHECK_LENGTH * (1 - clamp(c)))
  const ink = useTransform(check, (c) => (c > 0.02 ? 1 : 0)) // no round cap left behind at zero length

  const open = done && !current
  return (
    <li className="absolute top-0" style={{ left }} aria-current={current ? "step" : undefined}>
      <motion.button
        type="button"
        aria-label={`${number}. ${name}${done ? ", done" : ""}`}
        aria-disabled={!open}
        tabIndex={open ? 0 : -1}
        onClick={onPress}
        className={cn(
          "absolute -left-4 grid size-8 place-items-center rounded-full text-[13px] font-semibold tabular-nums before:absolute before:-inset-1.5",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
          open ? "cursor-pointer" : "cursor-default",
        )}
        style={{ background, color, scale: pop }}
        whileTap={open && !reduce ? { scale: 0.9 } : undefined}
      >
        <motion.span className="absolute" style={{ opacity: digit }}>
          {number}
        </motion.span>
        <svg viewBox="0 0 24 24" aria-hidden className="absolute size-4" fill="none">
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={colors.check}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={CHECK_LENGTH}
            style={{ strokeDashoffset: dash, opacity: ink }}
          />
        </svg>
      </motion.button>
      <span
        aria-hidden
        className={cn(
          "absolute top-[42px] -translate-x-1/2 text-[13px] leading-[18px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors duration-300",
          reached ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {name}
      </span>
    </li>
  )
}
