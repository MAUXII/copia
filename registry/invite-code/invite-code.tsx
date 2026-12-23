"use client"

// Rebuilt from an invite code that rerolls by Moiz Arshi (https://x.com/MoizArshi29/status/2125111499048071528).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type InviteCodeProps = {
  /** The code to show. When it changes, the characters reroll into the new one. */
  code: string
  /**
   * Called by the reroll button. Return the next code, or a promise of it: the characters keep
   * tumbling until it arrives. Without it there is no reroll button.
   */
  onReroll?: () => string | Promise<string>
  /** Called with a code once it has been drawn. */
  onCodeChange?: (code: string) => void
  /** Does the copying. Defaults to the clipboard; throw or reject and nothing is confirmed. */
  onCopy?: (code: string) => void | Promise<void>
  /** Shown beside the tick after copying. */
  copiedLabel?: string
  /** How long the confirmation stays, in ms. */
  copiedFor?: number
  /** Characters the reroll tumbles through. No 0, O, 1 or I, which are easy to misread. */
  alphabet?: string
  /** Colour of the pill. Defaults to the theme's muted surface. */
  color?: string
  /** The code and the icons. Defaults to the theme's foreground. */
  textColor?: string
  /** Classes for the pill. */
  className?: string
}

// Timing read from the clip, frame by frame.
const TICK = 50 // ms between two tumbling faces
const TUMBLE = 250 // ms before the first character settles
const SETTLE = 62 // ms between two characters settling
const LAND = { duration: 0.16, ease: [0.23, 1, 0.32, 1] } as const
const WIDEN = { type: "spring", stiffness: 520, damping: 36 } as const
const SWEEP = 0.34 // seconds for the highlight to cross the code

const isMark = (char: string) => !/[\p{L}\p{N}]/u.test(char)

/**
 * An invite code in a pill. Reroll and the characters tumble, then land one by one from the left.
 * Copy and a highlight sweeps the code, a ripple runs through it and the pill widens to say so.
 */
export function InviteCode({
  code,
  onReroll,
  onCodeChange,
  onCopy,
  copiedLabel = "Copied",
  copiedFor = 1900,
  alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",
  color,
  textColor,
  className,
}: InviteCodeProps) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(code)
  // Tumbling faces with their greys; null once everything has landed.
  const [faces, setFaces] = useState<{ char: string; grey: number }[] | null>(null)
  const [landed, setLanded] = useState(0)
  const [draw, setDraw] = useState(0)
  const [turns, setTurns] = useState(0)
  const [copied, setCopied] = useState(0) // counts copies; 0 is none
  const [labelWidth, setLabelWidth] = useState(0)
  const [status, setStatus] = useState("")

  const row = useRef<HTMLSpanElement>(null)
  const labelBox = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const run = useRef(0)
  const current = useRef(code)

  const latest = useRef({ onCodeChange, alphabet, reduce })
  useEffect(() => {
    latest.current = { onCodeChange, alphabet, reduce }
  })

  /** Tumbles until `next` is known, then lands on it. A newer draw takes over from an older one. */
  const roll = useCallback(async (next: string | Promise<string>) => {
    const id = ++run.current
    const alive = () => run.current === id
    clearTimeout(timer.current)
    setCopied(0)
    setLanded(0)
    setDraw(id)
    setStatus("")
    const tumble = () => {
      const { alphabet } = latest.current
      setFaces(
        [...current.current].map((char) => ({
          char: isMark(char) ? char : alphabet[Math.floor(Math.random() * alphabet.length)],
          grey: 0.42 + Math.random() * 0.42,
        })),
      )
    }
    if (!latest.current.reduce) tumble()
    const ticking = latest.current.reduce ? undefined : setInterval(() => (alive() ? tumble() : clearInterval(ticking)), TICK)
    const start = performance.now()
    let result: string
    try {
      result = await next
    } catch {
      result = current.current // keep the code we had
    }
    if (!alive()) return clearInterval(ticking)
    const changed = result !== current.current
    current.current = result
    const finish = () => {
      clearInterval(ticking)
      setFaces(null)
      setStatus(`New code ${[...result].join(" ")}`)
      if (changed) latest.current.onCodeChange?.(result)
    }
    if (latest.current.reduce) {
      setShown(result)
      finish()
      return
    }
    let count = 0
    timer.current = setTimeout(
      function land() {
        if (!alive()) return
        setShown(result)
        setLanded((n) => {
          let to = n + 1
          while (to < result.length && isMark(result[to])) to++
          return to
        })
        count++
        if (count >= [...result].filter((c) => !isMark(c)).length) finish()
        else timer.current = setTimeout(land, SETTLE)
      },
      Math.max(0, TUMBLE - (performance.now() - start)),
    )
  }, [])

  // A code from outside rerolls too.
  useEffect(() => {
    if (code !== current.current) void roll(code)
  }, [code, roll])

  useEffect(
    () => () => {
      run.current++
      clearTimeout(timer.current)
    },
    [],
  )

  useLayoutEffect(() => {
    setLabelWidth(labelBox.current?.offsetWidth ?? 0)
  }, [copiedLabel])

  const copy = async () => {
    if (faces) return
    const id = run.current
    try {
      await (onCopy ? onCopy(shown) : navigator.clipboard.writeText(shown))
    } catch {
      setStatus("The code could not be copied")
      return
    }
    if (run.current !== id) return // rerolled in the meantime
    clearTimeout(timer.current)
    setCopied((n) => n + 1)
    setStatus(copiedLabel)
    timer.current = setTimeout(() => {
      setCopied(0)
      setStatus("")
    }, copiedFor)
    if (!reduce) {
      row.current?.querySelectorAll("[data-char]").forEach((char, i) => {
        animate(char, { y: [0, -4, 0] }, { duration: 0.28, delay: 0.06 + i * 0.034, ease: "easeInOut" })
      })
    }
  }

  const letters = [...shown]
  const icon =
    "relative grid h-[30px] cursor-pointer place-items-center rounded-[9px] outline-none transition-[background-color,scale] duration-150 hover:bg-current/[.08] focus-visible:ring-2 focus-visible:ring-ring active:scale-[.92] motion-reduce:transition-none"

  return (
    <div
      className={cn(
        "inline-flex h-[46px] items-center rounded-[15px] bg-muted pr-2 pl-[9px] text-foreground select-none",
        className,
      )}
      style={{ backgroundColor: color, color: textColor }}
    >
      <span ref={row} className="relative flex h-[26px] items-center px-2 text-[18px] leading-none font-medium">
        <AnimatePresence>
          {copied ? (
            <motion.span
              key={copied}
              aria-hidden
              className="absolute inset-y-0 left-0 rounded-[7px] bg-current/[.09]"
              initial={{ width: reduce ? "100%" : "0%", opacity: 1 }}
              animate={{ width: "100%", opacity: 0 }}
              transition={{
                width: { duration: SWEEP, delay: 0.06, ease: "linear" },
                opacity: { duration: 0.24, delay: SWEEP + 0.2 },
              }}
            />
          ) : null}
        </AnimatePresence>
        <span className="sr-only select-text">{shown}</span>
        {(landed ? letters : (faces ?? letters)).map((_, i) => {
          const face = i < landed ? undefined : faces?.[i]
          const settled = !face
          const char = face?.char ?? letters[i]
          return (
            <span
              key={i}
              aria-hidden
              data-char
              className={cn("relative flex justify-center", isMark(char) ? "w-[.56em]" : "w-[.82em]")}
            >
              {settled ? (
                <motion.span
                  // A new draw brings a new character, which drops in from just above.
                  key={draw}
                  className={isMark(char) ? "opacity-45" : undefined}
                  initial={draw && !reduce && !isMark(char) ? { y: "-.3em", opacity: 0.35, filter: "blur(2px)" } : false}
                  animate={isMark(char) ? undefined : { y: 0, opacity: 1, filter: "blur(0px)" }}
                  transition={LAND}
                >
                  {char}
                </motion.span>
              ) : (
                <span style={{ opacity: isMark(char) ? 0.45 : face.grey }}>{char}</span>
              )}
            </span>
          )
        })}
      </span>
      {onReroll ? (
        <button
          type="button"
          aria-label="New code"
          className={cn(icon, "ml-1.5 w-[30px]")}
          onClick={() => {
            setTurns((n) => n + 1)
            void roll(onReroll())
          }}
        >
          <motion.svg
            viewBox="0 0 16 16"
            aria-hidden
            className="size-[15px]"
            initial={false}
            animate={{ rotate: turns * 360 }}
            transition={reduce ? { duration: 0 } : { duration: 0.42, ease: [0.45, 0, 0.2, 1] }}
          >
            <path
              d="M12.9 9.4A5.1 5.1 0 1 1 12 5l1.2 1.4M13.4 3v3.5H9.9"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        </button>
      ) : null}
      <button type="button" aria-label="Copy code" onClick={copy} className={cn(icon, "ml-0.5 flex items-center px-[7.5px]")}>
        <motion.span
          aria-hidden
          className="overflow-hidden"
          initial={false}
          animate={{ width: copied ? labelWidth : 0, opacity: copied ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : { width: WIDEN, opacity: { duration: 0.16 } }}
        >
          <span ref={labelBox} className="block w-max pr-1.5 pl-1 text-[10.5px] leading-[15px] font-medium">
            {copiedLabel}
          </span>
        </motion.span>
        <svg viewBox="0 0 16 16" aria-hidden className="size-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <motion.path
            initial={false}
            animate={{ opacity: copied ? 0 : 1, scale: copied ? 0.6 : 1 }}
            transition={{ duration: reduce ? 0 : 0.14 }}
            d="M6.6 5.1h5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-5a1.5 1.5 0 0 1 1.5-1.5zM5.1 10.9h-.7a1.5 1.5 0 0 1-1.5-1.5v-5a1.5 1.5 0 0 1 1.5-1.5h5a1.5 1.5 0 0 1 1.5 1.5v.7"
          />
          <motion.path
            initial={false}
            animate={{ pathLength: copied ? 1 : 0, opacity: copied ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : 0.2, delay: copied && !reduce ? 0.1 : 0 }}
            d="M3.2 8.6 6.5 11.7 12.8 4.6"
          />
        </svg>
      </button>
      <span role="status" className="sr-only">
        {status}
      </span>
    </div>
  )
}
