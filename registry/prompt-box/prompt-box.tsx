"use client"

// Rebuilt from Prompt Box by DesignBookmark (https://designbookmark.com/motion/prompt-box).
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type PromptBoxProps = {
  /**
   * Called with the prompt. The box thinks until it settles; resolve to a string to show it
   * instead of `doneLabel`. `signal` aborts when Stop is pressed.
   */
  onSubmit?: (prompt: string, signal: AbortSignal) => void | string | Promise<void | string>
  /** Controlled text. Leave out to let the box keep it. */
  value?: string
  onValueChange?: (value: string) => void
  /** Text of the empty field, also its accessible name. */
  placeholder?: string
  /** Status line while it works. */
  thinkingLabel?: string
  /** Status line when it is done. */
  doneLabel?: string
  /** Status line after Stop. */
  stoppedLabel?: string
  /** Status line when `onSubmit` rejects. */
  errorLabel?: string
  /** The box. Defaults to the theme's muted surface. */
  surfaceColor?: string
  /** The round button once there is something to send. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Arrow and stop sign on that button. Defaults to the theme's background. */
  buttonIconColor?: string
  /** The dot when it is done. */
  doneColor?: string
  className?: string
}

type Status = "thinking" | "done" | "stopped" | "error"

// Springs from the reference: "stiffness damping".
const HEIGHT = { type: "spring", stiffness: 420, damping: 34 } as const // the field
const LINE = { type: "spring", stiffness: 380, damping: 30 } as const // the status line
const MORPH = { type: "spring", stiffness: 520, damping: 30 } as const // arrow to stop
const POP = { type: "spring", stiffness: 520, damping: 16 } as const
const FADE = { type: "spring", stiffness: 420, damping: 32 } as const
const STATUS = 30 // height of the status line
const TALLEST = 88 // four lines; more than this scrolls
const RISE = 28
const LEAVE = 0.3 // seconds before the field closes behind the prompt
const STAY = 1600 // how long the outcome stays
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/**
 * An AI input. It grows with the text, the prompt lifts out as you send it, a status line
 * opens above and Send turns into Stop. Stop puts the prompt back in the field.
 */
export function PromptBox({
  onSubmit,
  value: valueProp,
  onValueChange,
  placeholder = "Ask anything",
  thinkingLabel = "Thinking",
  doneLabel = "Done",
  stoppedLabel = "Stopped",
  errorLabel = "Something went wrong",
  surfaceColor,
  buttonColor,
  buttonIconColor,
  doneColor = "#34d17a",
  className,
}: PromptBoxProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState("")
  const value = valueProp ?? own
  const [status, setStatus] = useState<Status>("done")
  const [said, setSaid] = useState("")
  const [sent, setSent] = useState("") // the prompt on its way out
  const [away, setAway] = useState(false) // true once it left, false when it comes back
  const [gone, setGone] = useState(true) // the field is clear for the placeholder
  const busy = status === "thinking"

  const field = useRef<HTMLTextAreaElement>(null)
  const text = useRef(value)
  const run = useRef<AbortController | null>(null)
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const leaving = useRef(false)

  const height = useMotionValue(22)
  const line = useMotionValue(0) // status line, 0 closed, 1 open
  const morph = useMotionValue(0) // button, 0 arrow, 1 stop
  const lift = useMotionValue(0) // the prompt, 0 in the field, 1 gone

  const write = (next: string) => {
    text.current = next
    setOwn(next)
    onValueChange?.(next)
  }

  // The field takes the height of its text.
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    text.current = value
    let goal = -1
    const fit = (first?: boolean) => {
      const now = el.style.height
      el.style.height = "0px"
      const full = el.scrollHeight
      el.style.height = now
      el.style.overflowY = full > TALLEST ? "auto" : "hidden"
      const next = clamp(full, 22, TALLEST)
      if (next === goal) return
      goal = next
      const delay = first && leaving.current ? LEAVE : 0
      animate(height, next, reduce ? { duration: 0 } : { ...HEIGHT, delay })
    }
    fit(true)
    leaving.current = false
    let width = el.offsetWidth
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth === width) return
      width = el.offsetWidth
      fit()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [value, height, reduce])

  useEffect(
    () => () => {
      run.current?.abort()
      clearTimeout(closing.current)
    },
    [],
  )

  useMotionValueEvent(lift, "change", (l) => l > 0.85 && setGone(true))

  const spring = (s: object) => (reduce ? { duration: 0 } : s)

  const finish = (next: Status, label: string) => {
    run.current = null
    setStatus(next)
    setSaid(label)
    animate(morph, 0, spring(MORPH))
    clearTimeout(closing.current)
    closing.current = setTimeout(() => animate(line, 0, spring(LINE)), STAY)
  }

  /** The prompt drops back into the field, unless you already wrote something else. */
  const giveBack = (prompt: string) => {
    if (text.current.trim()) return
    setAway(false)
    write(prompt)
    animate(lift, 0, spring(FADE))
  }

  const submit = async () => {
    const prompt = text.current
    if (run.current || !prompt.trim()) return
    const me = new AbortController()
    run.current = me
    clearTimeout(closing.current)
    setStatus("thinking")
    setSaid(thinkingLabel)
    setSent(prompt)
    setAway(true)
    setGone(false)
    leaving.current = true
    write("")
    lift.jump(0)
    animate(lift, 1, { ...spring(FADE), onComplete: () => setGone(true) })
    animate(line, 1, spring(LINE))
    animate(morph, 1, spring(MORPH))
    try {
      const answer = await onSubmit?.(prompt.trim(), me.signal)
      if (run.current === me) finish("done", typeof answer === "string" ? answer : doneLabel)
    } catch {
      if (run.current !== me) return
      finish("error", errorLabel)
      giveBack(prompt)
    }
  }

  const press = () => {
    if (!run.current) return void submit()
    run.current.abort()
    finish("stopped", stoppedLabel)
    giveBack(sent)
  }

  const statusHeight = useTransform(line, (l) => Math.max(0, l) * STATUS)
  const statusOpacity = useTransform(line, (l) => clamp(l))
  const arrowScale = useTransform(morph, (m) => Math.max(0, 1 - clamp(m, 0, 1.2)))
  const arrowTurn = useTransform(morph, (m) => clamp(m, 0, 1.2) * 90)
  const stopScale = useTransform(morph, (m) => clamp(m, 0, 1.2))
  const liftY = useTransform(lift, (l) => -RISE * l)
  const liftOpacity = useTransform(lift, (l) => clamp(1 - l))

  const ready = busy || !!value.trim()
  const type = "text-[15px] leading-[22px] tracking-[-0.005em]"

  return (
    <div
      className={cn("w-[380px] max-w-full rounded-[28px] bg-muted py-3 pr-3 pl-5 text-foreground", className)}
      style={{ backgroundColor: surfaceColor }}
      onPointerDown={(e) => {
        // The whole box is the field.
        if ((e.target as Element).closest("button, textarea")) return
        e.preventDefault()
        field.current?.focus()
      }}
    >
      <motion.div aria-live="polite" className="overflow-hidden" style={{ height: statusHeight, opacity: statusOpacity }}>
        <div className="flex h-[30px] items-center gap-2 text-[13px] font-medium">
          <motion.span key={status} className="size-2 shrink-0" initial={reduce || busy ? false : { scale: 0.3 }} animate={{ scale: 1 }} transition={POP}>
            <motion.span
              className={cn("block size-2 rounded-full transition-colors duration-250", status === "stopped" ? "bg-muted-foreground" : status === "error" ? "bg-destructive" : "bg-foreground")}
              style={status === "done" ? { backgroundColor: doneColor } : undefined}
              animate={busy && !reduce ? { scale: [1, 0.55, 1], opacity: [1, 0.5, 1] } : { scale: 1, opacity: 1 }}
              transition={busy && !reduce ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : { duration: 0 }}
            />
          </motion.span>
          <span className="relative h-5 min-w-0 flex-1 overflow-hidden leading-5">
            <AnimatePresence initial={false}>
              <motion.span
                key={said}
                className="absolute inset-0 truncate"
                initial={reduce ? false : { y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={spring(FADE)}
              >
                {said === thinkingLabel ? (
                  <motion.span
                    className="inline-block bg-[linear-gradient(90deg,var(--muted-foreground)_20%,var(--foreground)_50%,var(--muted-foreground)_80%)] bg-[length:200%_100%] bg-clip-text text-transparent"
                    animate={reduce ? undefined : { backgroundPosition: ["0% 0%", "-200% 0%"] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                  >
                    {said}
                  </motion.span>
                ) : (
                  <span className="text-foreground/80">{said}</span>
                )}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>
      </motion.div>

      <div className="flex items-end gap-2.5">
        <div className="relative mb-[7px] min-w-0 flex-1 overflow-hidden">
          <motion.textarea
            ref={field}
            rows={1}
            aria-label={placeholder}
            placeholder={placeholder}
            value={value}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e: KeyboardEvent) => {
              // Enter also picks a word in Japanese, Chinese and Korean keyboards.
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              submit()
            }}
            className={cn("block w-full resize-none bg-transparent p-0 caret-foreground outline-none placeholder:text-muted-foreground", gone ? "placeholder:opacity-100 placeholder:transition-opacity placeholder:duration-300" : "placeholder:opacity-0", type)}
            style={away ? { height, y: 0, opacity: 1 } : { height, y: liftY, opacity: liftOpacity }}
          />
          {away && (
            <motion.span
              aria-hidden
              className={cn("pointer-events-none absolute inset-x-0 top-0 max-h-[88px] overflow-hidden break-words whitespace-pre-wrap", type)}
              style={{ y: liftY, opacity: liftOpacity }}
            >
              {sent}
            </motion.span>
          )}
        </div>
        <button
          type="button"
          aria-label={busy ? "Stop" : "Send"}
          aria-disabled={!ready}
          onClick={press}
          className={cn(
            "relative size-9 shrink-0 cursor-pointer rounded-full [transition:background-color_.2s,color_.2s,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.92] motion-reduce:active:scale-100",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
            ready ? "bg-foreground text-background" : "bg-foreground/[.14] text-muted-foreground",
          )}
          style={ready ? { backgroundColor: buttonColor, color: buttonIconColor } : undefined}
        >
          <motion.span aria-hidden className="absolute inset-0 grid place-items-center" style={{ scale: arrowScale, rotate: arrowTurn }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </motion.span>
          <motion.span aria-hidden className="absolute inset-0 grid place-items-center" style={{ scale: stopScale }}>
            <span className="size-[11px] rounded-[2.5px] bg-current" />
          </motion.span>
        </button>
      </div>
    </div>
  )
}
