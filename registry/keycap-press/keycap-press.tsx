"use client"

// Rebuilt from the preview of Keycap by DesignBookmark (https://designbookmark.com/motion/keycap-press). No source code was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { Check, CornerDownLeft } from "lucide-react"
import { cn } from "@/lib/utils"

export type KeycapPressProps = {
  /** The message, one word per press. Keep it short: it stays on one line. */
  words?: string[]
  /** Label on the key once every word is typed. */
  sendLabel?: string
  /** Label on the key once the message is sent. */
  sentLabel?: string
  /**
   * Called by the last press with the whole message. Return a promise and the key stays
   * down until it settles; `false` or a rejection lets it back up, ready to try again.
   */
  onSend?: (message: string) => void | boolean | Promise<void | boolean>
  /** Called when a press on the sent key erases the message and starts over. */
  onReset?: () => void
  /** Colour of the key. Its rim, front and sides are shades of it. Defaults to a light key in light and a grey one in dark. */
  keyColor?: string
  /** Colour of the label on the key. Defaults to near black in light and white in dark. */
  inkColor?: string
  /** Colour of the key once sent. */
  sentColor?: string
  /** Colour of the label once sent. */
  sentInkColor?: string
  className?: string
}

// Fitted to the preview: down in about 50 ms, up with one clear overshoot.
const DOWN = { type: "spring", stiffness: 2400, damping: 62 } as const
const UP = { type: "spring", stiffness: 485, damping: 13 } as const
const LETTER = { type: "spring", stiffness: 520, damping: 20 } as const
const LABEL_IN = { type: "spring", stiffness: 420, damping: 32, filter: { duration: 0.16 } } as const
const LABEL_OUT = { type: "spring", stiffness: 680, damping: 42, filter: { duration: 0.12 } } as const

const BOTTOM_OUT = 21 // how far the face travels
const LATCH = 6 // the sent key rests this much lower
const TYPE = 0.045 // seconds per letter
const ERASE = 0.026

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect
const shade = (toward: string, amount: number) => `color-mix(in srgb, var(--cap), ${toward} ${amount}%)`
const TURN = "background-color .14s linear, fill .14s linear, color .14s linear"

/** One letter: a ghost until the caret reaches it, then it hops up into place. */
function Letter({ char, index, head, still }: { char: string; index: number; head: MotionValue<number>; still: boolean }) {
  const y = useMotionValue(0)
  const opacity = useMotionValue(head.get() > index ? 1 : 0.32)
  useMotionValueEvent(head, "change", (now) => {
    const lit = now > index
    if (lit === opacity.get() > 0.5) return
    opacity.set(lit ? 1 : 0.32)
    if (!lit || still) return y.jump(0)
    y.jump(8)
    animate(y, 0, LETTER)
  })
  return (
    <motion.span className="inline-block whitespace-pre" style={{ y, opacity }}>
      {char}
    </motion.span>
  )
}

/**
 * A send button that is one big mechanical key. Every press types the next word of the
 * message above it; the last one sends it, and the key latches down in green.
 */
export function KeycapPress({
  words = ["Ship", "it", "today"],
  sendLabel = "Send",
  sentLabel = "Sent",
  onSend,
  onReset,
  keyColor,
  inkColor,
  sentColor = "#2cc16f",
  sentInkColor = "#06210f",
  className,
}: KeycapPressProps) {
  const reduce = !!useReducedMotion()
  const message = words.join(" ")
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<"typing" | "pending" | "sent">("typing")
  const at = Math.min(step, words.length)
  // Presses can come faster than renders, so the handlers read these.
  const now = useRef({ step: 0, phase: "typing" as typeof phase })
  const held = useRef(false)
  const typedOnDown = useRef(false)
  const lift = useRef<ReturnType<typeof setTimeout>>(undefined)
  const alive = useRef(true)

  // --- the key -------------------------------------------------------------------------
  const face = useMotionValue(0)
  const body = useTransform(face, (v) => 8 + (v > 0 ? v * 0.76 : v * 0.65)) // the sides follow the face, a little less
  const faceScale = useTransform(face, [0, BOTTOM_OUT], [1, 1.02])
  const front = useTransform(face, (v) => {
    const top = 100 + v
    const mid = Math.max(top + 4, 136)
    return `M22 ${top} L12.5 ${mid} C10 148 14 158 26 158 L226 158 C238 158 242 148 239.5 ${mid} L230 ${top} Z`
  })

  const settle = useCallback(() => {
    clearTimeout(lift.current)
    const { phase } = now.current
    const down = held.current || phase === "pending"
    const to = down ? BOTTOM_OUT : phase === "sent" ? LATCH : 0
    if (reduce) face.jump(phase === "sent" ? LATCH : 0)
    else animate(face, to, down ? DOWN : UP)
  }, [face, reduce])

  // --- the typed line ------------------------------------------------------------------
  const letters = [...message]
  const line = useRef<HTMLSpanElement>(null)
  const stops = useRef<number[]>([0])
  const head = useMotionValue(0) // how many letters the caret has passed
  const caret = useMotionValue(0)
  const placeCaret = useCallback(() => {
    const i = Math.min(Math.floor(head.get()), stops.current.length - 1)
    const from = stops.current[i]
    caret.set(from + ((stops.current[i + 1] ?? from) - from) * (head.get() - i))
  }, [caret, head])
  useMotionValueEvent(head, "change", placeCaret)

  useIsomorphicLayoutEffect(() => {
    const el = line.current
    if (!el) return
    const measure = () => {
      const spans = [...el.children] as HTMLElement[]
      stops.current = [0, ...spans.map((s) => s.offsetLeft + s.offsetWidth)]
      placeCaret()
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [message, placeCaret])

  useEffect(() => {
    const to = words.slice(0, at).join(" ").length
    const from = head.get()
    if (reduce) return head.set(to)
    const letters = Math.abs(to - from)
    const run = animate(head, to, { duration: letters * (to > from ? TYPE : ERASE), ease: to > from ? "linear" : "easeInOut" })
    return () => run.stop()
    // `message` stands for `words`, which is often a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, message, reduce, head])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(lift.current)
      face.stop()
    }
  }, [face])

  // --- presses -------------------------------------------------------------------------
  const go = (next: Partial<(typeof now)["current"]>) => {
    Object.assign(now.current, next)
    setStep(now.current.step)
    setPhase(now.current.phase)
  }

  const commit = async () => {
    const { step, phase } = now.current
    if (phase === "pending") return
    if (phase === "sent") {
      go({ step: 0, phase: "typing" })
      onReset?.()
      return
    }
    if (step < words.length) return go({ step: step + 1 })
    let result: ReturnType<NonNullable<typeof onSend>>
    try {
      result = onSend?.(message)
      if (result instanceof Promise) {
        go({ phase: "pending" })
        settle()
        result = await result
      }
    } catch {
      result = false
    }
    if (!alive.current) return
    go({ phase: result === false ? "typing" : "sent" })
    settle()
  }

  const release = () => {
    if (!held.current) return
    held.current = false
    settle()
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    held.current = true
    // A key types on the way down. Sending waits for the release, so that it can be called
    // off by sliding away, and so does touch, which may turn out to be a scroll.
    typedOnDown.current = event.pointerType === "mouse" && now.current.phase === "typing" && now.current.step < words.length
    settle()
    if (typedOnDown.current) commit()
  }

  const onClick = (event: MouseEvent) => {
    if (typedOnDown.current) {
      typedOnDown.current = false
      return
    }
    commit()
    if (event.detail === 0) {
      // Pressed by script or a screen reader: give it the full stroke.
      held.current = true
      settle()
      lift.current = setTimeout(release, 90)
    } else settle()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    if (event.repeat || held.current) return
    typedOnDown.current = false
    held.current = true
    settle()
    commit()
  }

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    release()
  }

  const sent = phase === "sent"
  const label = sent ? sentLabel : at < words.length ? words[at] : sendLabel
  const colors = {
    ...(keyColor && { "--key": keyColor }),
    ...(inkColor && { "--ink": inkColor }),
    "--cap": sent ? sentColor : "var(--key)",
    color: sent ? sentInkColor : "var(--ink)",
    transition: TURN,
  } as CSSProperties

  return (
    <div className={cn("inline-flex flex-col items-center gap-7 select-none", className)}>
      <p className="relative text-[22px] leading-7 font-semibold tracking-tight text-foreground">
        <span className="sr-only" role="status">
          {sent ? `${sentLabel}: ${message}` : words.slice(0, at).join(" ")}
        </span>
        <span ref={line} aria-hidden className="relative flex whitespace-pre">
          {letters.map((char, i) => (
            <Letter key={`${message}-${i}`} char={char} index={i} head={head} still={reduce} />
          ))}
        </span>
        {sent ? null : (
          <motion.span aria-hidden className="absolute -top-0.5 -bottom-0.5 left-0 w-0.5 rounded-full bg-foreground" style={{ x: caret }}>
            <motion.span
              key={at}
              className="absolute inset-0 bg-background"
              initial={{ opacity: 0 }}
              animate={reduce ? { opacity: 0 } : { opacity: [0, 0, 1, 1] }}
              transition={{ duration: 1.1, times: [0, 0.55, 0.56, 1], ease: "linear", repeat: Infinity, delay: 0.6 }}
            />
          </motion.span>
        )}
      </p>

      <button
        type="button"
        aria-label={sent ? `${sentLabel}. Start over` : at < words.length ? `Type ${words[at]}` : `${sendLabel}: ${message}`}
        aria-busy={phase === "pending" || undefined}
        onPointerDown={onPointerDown}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={release}
        style={colors}
        className="relative h-[164px] w-[252px] cursor-pointer touch-manipulation rounded-[24px] bg-foreground/[0.07] shadow-[inset_0_2px_5px_rgb(0_0_0/0.14)] [-webkit-tap-highlight-color:transparent] [--ink:#1b1b1d] [--key:#f1f1f2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring dark:shadow-[inset_0_2px_6px_rgb(0_0_0/0.6)] dark:[--ink:#ffffff] dark:[--key:#535353]"
      >
        {/* The sides: their foot stays in the socket while the top rides down with the face. */}
        <motion.span
          aria-hidden
          className="absolute right-1.5 bottom-1.5 left-1.5 [border-radius:34px_34px_18px_18px/50px_50px_22px_22px]"
          style={{ top: body, backgroundColor: shade("#000", 38), transition: TURN }}
        />
        <svg aria-hidden viewBox="0 0 252 164" className="absolute inset-0 size-full">
          <motion.path d={front} style={{ fill: shade("#000", 20), transition: TURN }} />
        </svg>
        <motion.span
          aria-hidden
          className="absolute top-[13px] left-[22px] h-[104px] w-[208px] rounded-[17px] shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(0_0_0/0.16)]"
          style={{ y: face, scaleX: faceScale, backgroundColor: shade("#fff", 9), transition: TURN }}
        >
          {/* The dish your finger sits in: shaded at the top, lit at the bottom. */}
          <span
            className="absolute inset-x-2 top-[7px] bottom-[9px] rounded-[12px] bg-linear-to-b from-black/[0.05] to-white/[0.05]"
            style={{ backgroundColor: "var(--cap)", transition: TURN }}
          />
          <span className="absolute top-[14px] left-[21px] h-8 w-40 overflow-hidden text-left text-[16px] leading-8 font-medium [mask-image:linear-gradient(transparent,#000_25%,#000_75%,transparent)]">
            <AnimatePresence initial={false}>
              <motion.span
                key={sent ? "sent" : at}
                className="absolute inset-0 flex items-center gap-1.5 whitespace-nowrap"
                initial={reduce ? { opacity: 0 } : { y: 24, opacity: 0.3, filter: "blur(2px)" }}
                animate={{ y: 0, opacity: 1, filter: "blur(0px)", transition: LABEL_IN }}
                exit={{ ...(reduce ? {} : { y: -24, filter: "blur(2px)" }), opacity: 0, transition: LABEL_OUT }}
              >
                {sent ? <Check className="size-4" strokeWidth={2.4} /> : null}
                {label}
              </motion.span>
            </AnimatePresence>
          </span>
          <CornerDownLeft className="absolute right-[21px] bottom-[21px] size-4 opacity-85" strokeWidth={2} />
        </motion.span>
      </button>
    </div>
  )
}
