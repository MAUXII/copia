"use client"

// Rebuilt from a send button with undo by Dharmeesh Rathod (https://x.com/Dharmeesh_dev/status/2119495164653932555). Only the video was used.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type SendUndoPhase = "draft" | "sent" | "delivered"

export type SendUndoProps = {
  /** The message. Leave it out and the field keeps its own. */
  value?: string
  /** The first message when you do not control it. */
  defaultValue?: string
  /** Called while somebody types, and when the field is emptied after sending. */
  onValueChange?: (value: string) => void
  /** Time to change your mind. */
  seconds?: number
  /** Called when the time is over. Do the real sending here. */
  onDeliver?: (message: string) => void
  /** Called when a message is taken back in time. */
  onUndo?: (message: string) => void
  /** Called with draft, sent and delivered. */
  onPhaseChange?: (phase: SendUndoPhase) => void
  /** The clock waits while the pointer rests on Undo. */
  holdOnHover?: boolean
  /** Words in the empty field. */
  placeholder?: string
  /** All the other words. */
  labels?: Partial<typeof WORDS>
  /** The button. The text colour of the theme when left out. */
  color?: string
  /** What is written on it. */
  inkColor?: string
  /** The word Undo. A light blue on a dark button and a deep one on a light button when left out. */
  undoColor?: string
  /** The button when the message is delivered. */
  doneColor?: string
  /** The message once it is sent. */
  bubbleColor?: string
  /** The words of a sent message. */
  bubbleTextColor?: string
  className?: string
}

const WORDS = { idle: "Press send", empty: "Write something first", sent: "Sent", undo: "Undo", left: (n: number) => `${n} second${n === 1 ? "" : "s"} to change your mind`, held: "Take your time", delivered: "Delivered" }
const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const
const RING = 2 * Math.PI * 9

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A round send button that stretches into a pill with a clock and Undo. The message lifts off the page and
 * comes back when you change your mind in time.
 */
export function SendUndo({
  value,
  defaultValue = "",
  onValueChange,
  seconds = 5,
  onDeliver,
  onUndo,
  onPhaseChange,
  holdOnHover = true,
  placeholder = "Message",
  labels,
  color,
  inkColor,
  undoColor,
  doneColor = "#1e9e62",
  bubbleColor = "#0a84ff",
  bubbleTextColor = "#ffffff",
  className,
}: SendUndoProps) {
  const words = { ...WORDS, ...labels }
  const reduce = useStill()
  const [own, setOwn] = useState(defaultValue)
  const [phase, setPhase] = useState<SendUndoPhase>("draft")
  const [left, setLeft] = useState(seconds)
  const [held, setHeld] = useState(false)
  const [nudge, setNudge] = useState(0)
  const [count, setCount] = useState(0)
  const text = value ?? own
  const ring = useRef<SVGCircleElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const byKey = useRef(false)
  const hold = useRef(false)
  const live = useRef({ text, onDeliver, onPhaseChange, onValueChange })
  useEffect(() => {
    live.current = { text, onDeliver, onPhaseChange, onValueChange }
  })

  const go = useCallback((next: SendUndoPhase) => {
    setPhase(next)
    live.current.onPhaseChange?.(next)
  }, [])
  const write = useCallback((next: string) => {
    setOwn(next)
    live.current.onValueChange?.(next)
  }, [])

  useEffect(() => {
    if (phase !== "sent") return
    let frame = 0
    let last = 0
    let gone = 0
    const step = (now: number) => {
      if (last && !hold.current) gone += (now - last) / 1000
      last = now
      ring.current?.setAttribute("stroke-dashoffset", String(RING * Math.min(1, gone / seconds)))
      setLeft(Math.max(1, Math.ceil(seconds - gone)))
      if (gone >= seconds) {
        go("delivered")
        return live.current.onDeliver?.(live.current.text)
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [phase, seconds, go])
  useEffect(() => {
    if (phase !== "delivered") return
    const timer = setTimeout(() => {
      write("")
      setCount((n) => n + 1)
      go("draft")
    }, 1500)
    return () => clearTimeout(timer)
  }, [phase, go, write])
  // With the keyboard, the focus goes along with the change
  useEffect(() => {
    if (!byKey.current) return
    if (phase === "sent") undoButton.current?.focus()
    else button.current?.focus()
  }, [phase])

  const release = () => {
    hold.current = false
    setHeld(false)
  }
  const send = () => {
    if (phase !== "draft") return
    if (!text.trim()) return setNudge((n) => n + 1)
    release()
    setNudge(0)
    setLeft(seconds)
    go("sent")
  }
  const undo = () => {
    if (phase !== "sent") return
    release()
    go("draft")
    onUndo?.(text)
  }
  const keys = (e: KeyboardEvent) => {
    byKey.current = true
    if (phase === "sent" && (e.key === "Escape" || (e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey)))) {
      e.preventDefault()
      undo()
    }
  }

  const sent = phase === "sent"
  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0, filter: "blur(5px)" }, animate: { opacity: 1, filter: "blur(0px)", transition: { duration: 0.22, delay: 0.12 } }, exit: { opacity: 0, filter: "blur(5px)", transition: { duration: 0.12 } } }
  const caption = phase === "delivered" ? words.delivered : sent ? (held ? words.held : words.left(left)) : nudge && !text.trim() ? words.empty : words.idle
  const bubble = "whitespace-pre-wrap break-words px-[1.05em] py-[.7em] leading-[1.35] text-center"

  return (
    <div
      onKeyDownCapture={keys}
      onPointerDownCapture={() => (byKey.current = false)}
      className={cn("flex flex-col items-center text-[14px] text-foreground [--ink:var(--background)] [--pill:var(--foreground)] [--undo:#9cc4ff] dark:[--undo:#1f66e5]", className)}
      style={{ ...(color && { "--pill": color }), ...(inkColor && { "--ink": inkColor }), ...(undoColor && { "--undo": undoColor }), "--bubble": bubbleColor, "--bubble-ink": bubbleTextColor } as CSSProperties}
    >
      <div className="relative flex h-[6.6em] w-[21em] items-end justify-center">
        <AnimatePresence initial={false}>
          <motion.div
            key={count}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: "1.2em", scale: 0.92 }}
            animate={{ opacity: 1, y: phase === "draft" || reduce ? "0em" : "-1.5em", scale: 1, x: nudge && !text ? [0, -6, 6, -4, 4, 0] : 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: "-5em", scale: 0.9, transition: { duration: 0.35, ease: "easeIn" } }}
            transition={{ ...SPRING, stiffness: 340, damping: 21, x: { duration: 0.35 } }}
            className="absolute bottom-[1.5em] grid max-w-full min-w-[9em]"
          >
            <span aria-hidden className={cn("absolute inset-0 rounded-[1.35em] border border-dashed border-foreground/45 transition-opacity duration-200", phase !== "draft" && "opacity-0")} />
            <motion.span
              aria-hidden
              initial={false}
              animate={phase === "draft" ? { opacity: 0, scale: reduce ? 1 : 0.94 } : { opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 rounded-[1.35em] rounded-br-[.4em] bg-[var(--bubble)]"
            />
            {/* The unseen copy gives the size, the field lies on top of it */}
            <span aria-hidden className={cn(bubble, "invisible col-start-1 row-start-1 min-h-[2.75em]")}>
              {(text || placeholder) + "\u200b"}
            </span>
            <textarea
              value={text}
              aria-label="Message"
              readOnly={phase !== "draft"}
              rows={1}
              maxLength={90}
              placeholder={placeholder}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return
                e.preventDefault()
                send()
              }}
              className={cn(bubble, "relative col-start-1 row-start-1 size-full resize-none overflow-hidden rounded-[1.35em] bg-transparent transition-colors duration-200 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring", phase !== "draft" && "text-[var(--bubble-ink)]")}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <motion.div
        initial={false}
        animate={{ width: sent ? "19.6em" : "4.86em", backgroundColor: phase === "delivered" ? doneColor : "var(--pill)" }}
        transition={reduce ? { duration: 0 } : { width: SPRING, backgroundColor: { duration: phase === "delivered" ? 0.2 : 0.3 } }}
        className="relative h-[4.86em] overflow-clip rounded-full text-[var(--ink)] shadow-[0_1em_1.8em_-.7em_rgb(0_0_0/.4)]"
      >
        <AnimatePresence initial={false}>
          {sent ? (
            // It keeps its full width while the pill opens, so nothing in it moves
            <motion.div key="sent" {...swap} className="absolute top-0 left-1/2 flex h-full w-[19.6em] -translate-x-1/2 items-center pr-[.55em] pl-[1.55em]">
              <svg aria-hidden viewBox="0 0 22 22" className="mr-[.95em] size-[1.75em] -rotate-90" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <circle cx="11" cy="11" r="9" opacity=".2" />
                <circle ref={ring} cx="11" cy="11" r="9" strokeDasharray={RING} />
              </svg>
              <span className="text-[1.2em] font-medium">{words.sent}</span>
              <span aria-hidden className="ml-auto h-[1.9em] w-px bg-current opacity-20" />
              <button
                ref={undoButton}
                type="button"
                onClick={undo}
                onPointerEnter={(e) => {
                  if (!holdOnHover || e.pointerType === "touch") return
                  hold.current = true
                  setHeld(true)
                }}
                onPointerLeave={release}
                className="ml-[.9em] h-[3.75em] cursor-pointer rounded-full px-[1.35em] text-[var(--undo)] outline-[var(--undo)] transition-colors hover:bg-[color-mix(in_oklab,var(--ink)_11%,transparent)] focus-visible:outline-2"
              >
                <span className="text-[1.2em] font-medium">{words.undo}</span>
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="round"
              ref={button}
              type="button"
              {...swap}
              aria-label={phase === "draft" ? "Send" : words.delivered}
              onClick={send}
              whileTap={reduce ? undefined : { scale: 0.86 }}
              className="absolute inset-0 grid cursor-pointer place-items-center rounded-full outline-offset-[-.35em] outline-current focus-visible:outline-2"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-[1.75em]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                {phase === "delivered" ? (
                  <motion.path d="M5 12.8 9.6 17.2 19 7.4" stroke="#fff" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, delay: 0.2 }} />
                ) : (
                  <path d="M12 19.5V5M5.5 11.2 12 4.6l6.5 6.6" />
                )}
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>

      <div role="status" className="mt-[2.1em] h-[1.5em] text-[1.15em] leading-[1.5em] text-muted-foreground tabular-nums">
        {caption}
      </div>
    </div>
  )
}
