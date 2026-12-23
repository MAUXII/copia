"use client"

// Based on AI Tool Approval by Kokonut UI (https://kokonutui.com/docs/ai/ai-tool-approval), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

/** The states the AI SDK gives a tool part, so `part.state` can be passed straight through. */
export type ToolCallState =
  | "approval-requested"
  | "approval-responded"
  | "output-available"
  | "output-denied"
  | "output-error"

export type AiToolApprovalProps = {
  /** What the agent wants to do, in one sentence. */
  title: string
  /** The command, path or address it will use. Stays on the card in every state. */
  command: string
  /** Where the call is. Leave out to let the card keep the answer itself. */
  state?: ToolCallState
  /** Output so far. The last line shows under the command; press the card to read them all. */
  output?: string[]
  /** Called with the answer. `always` is true when "Don't ask again" was ticked. */
  onRespond?: (approved: boolean, always: boolean) => void
  /** The call cannot be undone: Allow has to be held for 900 ms. */
  destructive?: boolean
  /** Why the agent wants this, under the title. */
  reason?: string
  /** More fields of the call, listed under the command. */
  details?: Record<string, string | number | boolean>
  /** Adds a "Don't ask again" tick box. Never shown on destructive calls. */
  allowAlways?: boolean
  /** Shows the whole output as soon as there is some. */
  defaultOpen?: boolean
  /** Sign before the command. */
  prompt?: string
  /** Text of the button that allows the call. Defaults to "Allow", or "Hold to allow" when destructive. */
  allowLabel?: string
  /** Text of the button that refuses the call. */
  denyLabel?: string
  /** Colour of the finished tick. Defaults to emerald, one shade per theme. */
  successColor?: string
  /** Colour of a destructive Allow and of a failed call. Defaults to red, one shade per theme. */
  dangerColor?: string
  className?: string
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const // reference
const HOLD_MS = 900 // reference
const STILL = { duration: 0 } as const
const CLOSE = { type: "spring", stiffness: 300, damping: 26 } as const // the card
const ACROSS = { type: "spring", stiffness: 380, damping: 31 } as const // the pill, along the bottom
const RISE = { type: "spring", stiffness: 260, damping: 22 } as const // then up, to the front of the command
const SHRINK = { type: "spring", stiffness: 420, damping: 34 } as const // the pill, into a disc
const POP = { type: "spring", stiffness: 520, damping: 16 } as const
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const

const WIDTH = 340
const PAD = 20
const GAP = 14
const INSET = 18 // padding inside the command's box
const PROMPT = 20
const DISC = 44 // height of the pills, so a pill only has to get narrower
const BAR = 72 // height of the closed card
const BAR_PAD = 14
const TEXT_X = BAR_PAD + DISC + 12
const LINE = 22
const MAX_LINES = 6

const WORDS: Record<ToolCallState, string> = {
  "approval-requested": "Waiting for you",
  "approval-responded": "Running",
  "output-available": "Done",
  "output-denied": "Denied",
  "output-error": "Failed",
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"
const PILL = cn(
  "absolute h-11 cursor-pointer touch-manipulation overflow-hidden rounded-full text-[15px] font-semibold tracking-[-0.01em] select-none",
  "[transition:background-color_.3s,color_.3s,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100",
  FOCUS,
)

/**
 * One tool call that needs a yes. Answer it, and the pill you pressed shrinks to a disc,
 * travels to the command and becomes its status, while the card closes around the two.
 */
export function AiToolApproval({
  title,
  command,
  state: stateProp,
  output = [],
  onRespond,
  destructive = false,
  reason,
  details,
  allowAlways = false,
  defaultOpen = false,
  prompt = "$",
  allowLabel = destructive ? "Hold to allow" : "Allow",
  denyLabel = "Deny",
  successColor,
  dangerColor,
  className,
}: AiToolApprovalProps) {
  const reduce = useReducedMotion() ?? false
  const [own, setOwn] = useState<ToolCallState>("approval-requested")
  const state = stateProp ?? own
  const asking = state === "approval-requested"
  const denied = state === "output-denied"
  const done = state === "output-available"
  const failed = state === "output-error"
  const hasOutput = output.length > 0 && !denied && !asking

  const [wantsOpen, setWantsOpen] = useState(defaultOpen)
  const open = wantsOpen && hasOutput
  const [always, setAlways] = useState(false)
  const [holding, setHolding] = useState(false)

  // Whether the card is closing right now, which is when things wait for each other.
  const [last, setLast] = useState({ asking, answered: false })
  if (last.asking !== asking) {
    setLast({ asking, answered: !asking })
    if (asking) setWantsOpen(defaultOpen)
  }

  const titleId = useId()
  const outputId = useId()
  const root = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const allow = useRef<HTMLButtonElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const log = useRef<HTMLPreElement>(null)
  const refocus = useRef(false)
  const wasAsking = useRef(asking)

  const [size, setSize] = useState({ w: WIDTH, head: 24, body: LINE, text: 150, ready: false })
  useLayoutEffect(() => {
    const measure = () => {
      if (!root.current || !head.current || !body.current || !ruler.current) return
      const next = {
        w: root.current.offsetWidth,
        head: head.current.offsetHeight,
        body: body.current.offsetHeight,
        text: ruler.current.offsetWidth,
      }
      setSize((s) => (s.w === next.w && s.head === next.head && s.body === next.body && s.text === next.text ? s : { ...s, ...next }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const el of [root.current, head.current, body.current, ruler.current]) if (el) observer.observe(el)
    // The first measurement is applied in place; only later changes spring.
    const frame = requestAnimationFrame(() => setSize((s) => ({ ...s, ready: true })))
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  const { w } = size
  const remember = allowAlways && !destructive
  const boxY = PAD + size.head + GAP
  const boxH = size.body + INSET * 2
  const pillsY = boxY + boxH + GAP + (remember ? 34 : 0)
  const pillW = (w - PAD * 2 - 8) / 2
  const barW = Math.min(w, TEXT_X + Math.max(size.text, 128) + 48)
  const logH = Math.min(output.length, MAX_LINES) * LINE + 24

  const card = asking
    ? { width: w, height: pillsY + DISC + PAD }
    : open
      ? { width: w, height: BAR + logH + BAR_PAD }
      : { width: barW, height: BAR }
  // The command's box empties and drops out of sight, then comes back up around the output.
  const box = asking
    ? { x: PAD, y: boxY, width: w - PAD * 2, height: boxH, opacity: 1 }
    : { x: BAR_PAD, y: open ? BAR : BAR + 16, width: (open ? w : barW) - BAR_PAD * 2, height: logH, opacity: open ? 1 : 0 }
  const text = asking
    ? { x: PAD + INSET + PROMPT, y: boxY + INSET, width: w - (PAD + INSET) * 2 - PROMPT, height: size.body }
    : { x: TEXT_X, y: 15, width: (open ? w : barW) - TEXT_X - 40, height: LINE }

  const still = reduce || !size.ready
  const spring = (kind: object, delay = 0) => (still ? STILL : { ...kind, delay: last.answered ? delay : 0 })

  // The disc lands or finishes, and knocks the command a little.
  const knock = useMotionValue(0)
  const pop = useMotionValue(1)
  useEffect(() => {
    if (reduce || !(done || failed)) return
    const runs = [
      animate(knock, 0, { type: "spring", stiffness: 420, damping: 15, velocity: 150 }),
      animate(pop, 1, { ...POP, velocity: 5 }),
    ]
    return () => runs.forEach((run) => run.stop())
  }, [done, failed, reduce, knock, pop])

  // The pressed pill stops being a button, so focus moves on to what replaces it.
  useEffect(() => {
    if (wasAsking.current === asking) return
    wasAsking.current = asking
    if (asking ? document.activeElement === toggle.current : refocus.current)
      (asking ? allow : toggle).current?.focus({ preventScroll: true })
    refocus.current = false
  }, [asking])

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [output.length, open])

  const respond = (approved: boolean) => {
    if (!asking) return
    refocus.current = root.current?.contains(document.activeElement) ?? false
    setOwn(approved ? "approval-responded" : "output-denied")
    onRespond?.(approved, approved && remember && always)
  }

  // Allow for destructive calls: the fill wipes across while held and runs back when let go early.
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(hold.current), [])
  const startHold = () => {
    clearTimeout(hold.current)
    setHolding(true)
    hold.current = setTimeout(() => {
      setHolding(false)
      respond(true)
    }, HOLD_MS)
  }
  const stopHold = () => {
    clearTimeout(hold.current)
    setHolding(false)
  }
  const isPress = (e: KeyboardEvent) => e.key === " " || e.key === "Enter"
  const press = destructive
    ? {
        "aria-label": `${allowLabel}. Press and hold to confirm`,
        onBlur: stopHold,
        onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
        onKeyDown: (e: KeyboardEvent) => {
          if (!isPress(e)) return
          e.preventDefault()
          if (!e.repeat) startHold()
        },
        onKeyUp: (e: KeyboardEvent) => isPress(e) && stopHold(),
        onPointerDown: (e: { button: number }) => e.button === 0 && startHold(),
        onPointerUp: stopHold,
        onPointerLeave: stopHold,
        onPointerCancel: stopHold,
      }
    : { onClick: () => respond(true) }

  // left and top, because the pressed scale would shrink a transform's distance too.
  const disc = { left: BAR_PAD, top: BAR_PAD, width: DISC, opacity: 1 }
  const pill = (side: 0 | 1, chosen: boolean) =>
    asking || !chosen
      ? { left: PAD + side * (pillW + 8), top: pillsY, width: pillW, opacity: asking ? 1 : 0 }
      : disc
  // Along the bottom first and then up, so it comes in beside the command and not across it. Back the same way.
  const pillMove = {
    left: still ? STILL : { ...ACROSS, delay: asking ? 0.06 : 0 },
    top: still ? STILL : asking ? ACROSS : { ...RISE, delay: 0.09 },
    width: spring(SHRINK),
    opacity: still ? STILL : { duration: 0.14 },
  }
  // The box already ends with the last line, so the open card says the state instead.
  const status = output.length && !denied && !open ? output[output.length - 1] : WORDS[state]

  return (
    <div
      ref={root}
      className={cn(
        "flex w-full max-w-[340px] text-foreground",
        "[--danger:var(--color-red-600)] [--success:var(--color-emerald-600)] dark:[--danger:var(--color-red-500)] dark:[--success:var(--color-emerald-400)]",
        className,
      )}
      style={{ ...(successColor && { "--success": successColor }), ...(dangerColor && { "--danger": dangerColor }) } as CSSProperties}
    >
      <motion.section
        aria-labelledby={titleId}
        initial={false}
        animate={card}
        transition={spring(CLOSE, 0.1)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && asking) respond(false)
        }}
        className="relative shrink-0 overflow-hidden rounded-[28px] bg-muted [transition:scale_.22s_cubic-bezier(.23,1,.32,1)] has-[[data-toggle]:not([aria-disabled=true]):active]:scale-[.98]"
      >
        {/* Lines leave from the top down and come back the same way. */}
        <motion.div
          ref={head}
          inert={!asking}
          initial={false}
          animate={{ y: asking ? 0 : -14, opacity: asking ? 1 : 0 }}
          transition={still ? STILL : { y: ROLL, opacity: { duration: asking ? 0.22 : 0.12, delay: asking ? 0.08 : 0 } }}
          className="absolute top-5 left-5"
          style={{ width: w - PAD * 2 }}
        >
          <h2 id={titleId} className="text-[17px] leading-6 font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {reason && <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{reason}</p>}
        </motion.div>

        <motion.div
          aria-hidden={!open}
          initial={false}
          animate={box}
          transition={{ ...spring(CLOSE, 0.1), opacity: still ? STILL : { duration: 0.2 } }}
          className="absolute top-0 left-0 overflow-hidden rounded-[18px] bg-foreground/[.06]"
        >
          <AnimatePresence initial={false}>
            {open && (
              <motion.pre
                ref={log}
                id={outputId}
                tabIndex={output.length > MAX_LINES ? 0 : undefined}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={still ? STILL : { duration: 0.24, ease: EASE_OUT }}
                className="absolute inset-0 overflow-auto px-4 py-3 font-mono text-[13px] text-muted-foreground"
                style={{ lineHeight: `${LINE}px` }}
              >
                {output.map((line, i) => (
                  <motion.span
                    key={i}
                    className="block"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={still ? STILL : { ...ROLL, delay: Math.min(i, MAX_LINES) * 0.045 }}
                  >
                    {line || " "}
                  </motion.span>
                ))}
              </motion.pre>
            )}
          </AnimatePresence>
        </motion.div>

        {/* The command: the one thing that is there from start to end. */}
        <motion.div
          initial={false}
          animate={text}
          transition={spring(CLOSE, 0.1)}
          className="absolute top-0 left-0 font-mono text-[15px] tracking-[-0.02em]"
          style={{ lineHeight: `${LINE}px` }}
        >
          <motion.span
            aria-hidden
            initial={false}
            animate={{ opacity: asking ? 1 : 0, scale: asking ? 1 : 0.4 }}
            transition={still ? STILL : { duration: 0.16 }}
            className="absolute text-muted-foreground select-none"
            style={{ left: -PROMPT }}
          >
            {prompt}
          </motion.span>
          <motion.div className="size-full overflow-hidden" style={{ x: knock }}>
            <div ref={body} className={cn(!asking && "truncate")}>
              <span
                className={cn("relative transition-colors duration-300", asking && "inline-block max-w-full align-top [overflow-wrap:anywhere]", denied && "text-muted-foreground")}
              >
                {command}
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ scaleX: denied ? 1 : 0 }}
                  transition={spring({ duration: 0.32, ease: EASE_OUT }, 0.26)}
                  className="absolute top-[11px] left-0 h-[1.5px] w-full origin-left bg-current"
                />
              </span>
              {details && (
                <dl
                  className={cn("mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 text-[13px] transition-opacity duration-150", !asking && "opacity-0")}
                >
                  {Object.entries(details).map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className="font-sans text-muted-foreground">{key}</dt>
                      <dd className="truncate">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </motion.div>
          <span ref={ruler} aria-hidden className="invisible absolute top-0 left-0 whitespace-nowrap">
            {command}
          </span>
        </motion.div>

        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: asking ? 0 : 1, y: asking ? 14 : 0 }}
          transition={{ y: spring(ROLL, 0.16), opacity: still ? STILL : { duration: asking ? 0.08 : 0.2, delay: asking ? 0 : 0.16 } }}
          className="absolute top-[38px] right-11 h-[18px]"
          style={{ left: TEXT_X }}
        >
          <Roll id={`${asking ? "" : status}`} still={still}>
            {asking ? "" : status}
          </Roll>
        </motion.div>

        {remember && (
          <Remember
            checked={always}
            onChange={setAlways}
            hidden={!asking}
            top={boxY + boxH + GAP}
          />
        )}

        {/* Covers the closed card: opens and shuts the output. */}
        <button
          ref={toggle}
          type="button"
          data-toggle
          inert={asking}
          aria-label={`${command}, ${WORDS[state]}`}
          aria-disabled={!hasOutput}
          aria-expanded={hasOutput ? open : undefined}
          aria-controls={open ? outputId : undefined}
          onClick={() => hasOutput && setWantsOpen(!open)}
          className={cn(
            "absolute inset-x-0 top-0 rounded-[28px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground/80",
            hasOutput ? "cursor-pointer" : "cursor-default",
          )}
          style={{ height: BAR }}
        >
          <ChevronRight
            aria-hidden
            className={cn(
              "absolute top-7 right-[18px] size-4 text-muted-foreground transition-[rotate,opacity] duration-200 ease-[cubic-bezier(.23,1,.32,1)]",
              open && "rotate-90",
              !hasOutput && "opacity-0",
            )}
          />
        </button>

        <motion.button
          type="button"
          data-answer="deny"
          inert={!asking}
          initial={false}
          animate={pill(0, denied)}
          transition={pillMove}
          onClick={() => respond(false)}
          className={cn(PILL, "bg-foreground/[.09] text-foreground")}
        >
          <PillText shown={asking} still={still}>
            {denyLabel}
          </PillText>
          <Mark shown={denied} still={still} d="M16.5 16.5l11 11m0-11-11 11" />
        </motion.button>

        <motion.button
          ref={allow}
          type="button"
          data-answer="allow"
          inert={!asking}
          initial={false}
          animate={pill(1, !denied)}
          transition={pillMove}
          {...press}
          className={cn(PILL, destructive ? "touch-none bg-(--danger)/15 text-(--danger)" : "bg-foreground text-background")}
          style={{
            scale: asking ? undefined : pop,
            ...(done && { backgroundColor: "var(--success)", color: "var(--background)" }),
            ...(failed && { backgroundColor: "var(--danger)", color: "#fff" }),
          }}
        >
          <PillText shown={asking} still={still}>
            {allowLabel}
          </PillText>
          {destructive && (
            <span
              aria-hidden
              className="absolute inset-0 bg-(--danger) text-white"
              style={{
                clipPath: holding || !asking ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
                opacity: done ? 0 : 1,
                transition: `clip-path ${holding ? `${HOLD_MS}ms linear` : `200ms cubic-bezier(${EASE_OUT})`}, opacity .3s`,
              }}
            >
              <PillText shown={asking} still={still}>
                {allowLabel}
              </PillText>
              <Spinner shown={state === "approval-responded"} />
            </span>
          )}
          {!destructive && <Spinner shown={state === "approval-responded"} />}
          <Mark shown={done} still={still} d="M15 22.6l4.8 4.8L29.4 17" />
          <Mark shown={failed} still={still} d="M16.5 16.5l11 11m0-11-11 11" />
        </motion.button>
      </motion.section>
      <output className="sr-only">{asking ? "" : `${command}: ${WORDS[state]}`}</output>
    </div>
  )
}

function PillText({ shown, still, children }: { shown: boolean; still: boolean; children: ReactNode }) {
  return (
    <motion.span
      initial={false}
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : -14 }}
      transition={still ? STILL : shown ? { ...ROLL, delay: 0.12 } : { duration: 0.12 }}
      className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
    >
      {children}
    </motion.span>
  )
}

/** The reference's spinner, sized for the disc. */
function Spinner({ shown }: { shown: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 44 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      className={cn(
        "absolute top-0 left-0 size-11 [transition:opacity_.16s,scale_.3s_cubic-bezier(.23,1,.32,1)] motion-safe:animate-spin",
        shown ? "delay-100" : "scale-50 opacity-0",
      )}
      style={{ animationDuration: "0.8s" }}
    >
      <circle cx="22" cy="22" r="9" opacity=".25" />
      <path d="M22 13a9 9 0 0 1 9 9" strokeLinecap="round" />
    </svg>
  )
}

/** A stroke that draws itself in the middle of the disc. */
function Mark({ shown, still, d }: { shown: boolean; still: boolean; d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" className="absolute top-0 left-0 size-11">
      <motion.path
        d={d}
        initial={false}
        animate={{ pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0 }}
        transition={still ? STILL : { pathLength: { duration: shown ? 0.3 : 0.15, ease: EASE_OUT, delay: shown ? 0.06 : 0 }, opacity: { duration: 0.08, delay: shown ? 0.06 : 0.07 } }}
      />
    </svg>
  )
}

/** One line of text: the old one leaves on top, the new one comes from below. */
function Roll({ id, still, children }: { id: string; still: boolean; children: ReactNode }) {
  return (
    <span className="relative block h-[18px] overflow-hidden text-[13px] leading-[18px] text-muted-foreground tabular-nums">
      <AnimatePresence initial={false}>
        <motion.span
          key={id}
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -18, opacity: 0 }}
          transition={still ? STILL : ROLL}
          className="absolute inset-0 truncate"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Remember({ checked, onChange, hidden, top }: { checked: boolean; onChange: (checked: boolean) => void; hidden: boolean; top: number }) {
  return (
    <label
      inert={hidden}
      className={cn("absolute left-5 flex h-5 cursor-pointer items-center gap-2 text-[13px] text-muted-foreground transition-opacity duration-150 select-none", hidden && "opacity-0")}
      style={{ top }}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "grid size-[18px] place-items-center rounded-md transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground/80",
          checked ? "bg-foreground" : "bg-foreground/[.12]",
        )}
      >
        <svg viewBox="0 0 12 12" fill="none" className="size-3 text-background">
          <path
            d="M2.5 6.2 5 8.5l4.5-5"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1}
            strokeDashoffset={checked ? 0 : 1}
            style={{ transition: `stroke-dashoffset ${checked ? 200 : 100}ms cubic-bezier(${EASE_OUT})` }}
          />
        </svg>
      </span>
      Don&apos;t ask again
    </label>
  )
}
