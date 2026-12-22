"use client"

// Rebuilt from Word Roll by DesignBookmark (https://designbookmark.com/motion/word-roll).
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type WordRollHandle = {
  /** Rolls up to the next word. */
  next: () => void
  /** Rolls back down to the word before. */
  previous: () => void
}

export type WordRollProps = {
  /** Fixed start of the line. */
  lead: string
  /** Words that take turns at the end of the line. */
  words: string[]
  /** Time between turns in ms. 0 turns only on a press. */
  interval?: number
  /** Called with the index of the word that rolls in. */
  onWordChange?: (index: number) => void
  /** Colour of the fixed part. Defaults to the theme's muted text. */
  leadColor?: string
  /** Colour of the rolling word. Defaults to the theme's foreground. */
  wordColor?: string
  /** Gives you `next()` and `previous()`. */
  ref?: Ref<WordRollHandle>
  className?: string
}

// Springs from the reference: "stiffness damping".
const LETTER = { type: "spring", stiffness: 420, damping: 26 } as const
const WIDTH = { type: "spring", stiffness: 320, damping: 30 } as const
const NOW = { duration: 0 } as const
const OUT_STEP = 22 // ms between letters leaving
const IN_DELAY = 60
const IN_STEP = 28
const GONE = 1000 // an old word is removed after this
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/** `from` and `to` are places: 1 below the line, 0 on it, -1 above. */
type Live = { id: number; index: number; from: number; to: number }

/**
 * A line whose last word rolls to the next one, letter by letter, while the space it
 * sits in springs to the new width. Press it to turn now; the arrow keys roll both ways.
 */
export function WordRoll({
  lead,
  words,
  interval = 2400,
  onWordChange,
  leadColor,
  wordColor,
  ref,
  className,
}: WordRollProps) {
  const reduce = useReducedMotion()
  const [live, setLive] = useState<Live[]>([{ id: 0, index: 0, from: 0, to: 0 }])
  const top = live[live.length - 1]
  const word = words[top.index % words.length] ?? ""
  const sizer = useRef<HTMLSpanElement>(null)
  const width = useMotionValue<number | string>("auto")

  const turn = useCallback(
    (dir: 1 | -1) => {
      if (words.length < 2) return
      const index = (top.index + dir + words.length) % words.length
      setLive((all) => [
        ...all.map((w) => (w.to === 0 ? { ...w, to: -dir } : w)),
        { id: all[all.length - 1].id + 1, index, from: dir, to: 0 },
      ])
      onWordChange?.(index)
    },
    [top.index, words.length, onWordChange],
  )
  useImperativeHandle(ref, () => ({ next: () => turn(1), previous: () => turn(-1) }), [turn])

  useEffect(() => {
    if (!interval || reduce) return
    const timer = setTimeout(() => turn(1), interval)
    return () => clearTimeout(timer)
  }, [interval, reduce, turn, top.id])

  // The sizer always holds the current word, so a late font is measured again too.
  useEffect(() => {
    const el = sizer.current
    if (!el) return
    const fit = () => {
      if (width.get() === "auto" || reduce) width.jump(el.offsetWidth)
      else animate(width, el.offsetWidth, WIDTH)
    }
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [width, reduce])

  const drop = useCallback((id: number) => setLive((all) => all.filter((w) => w.id !== id)), [])

  return (
    <button
      type="button"
      aria-label={`${lead} ${word}`}
      onClick={() => turn(1)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
        e.preventDefault()
        turn(e.key === "ArrowUp" ? 1 : -1)
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-[.26em] rounded-[.2em] text-[min(44px,8.4vw)] font-semibold tracking-[-0.035em] whitespace-nowrap select-none",
        "[transition:scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100",
        "focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-foreground/80",
        className,
      )}
      // Inline, so a text size in className cannot drop it: both halves share this line height.
      style={{ lineHeight: 1.25 }}
    >
      <span className={cn(!leadColor && "text-muted-foreground")} style={{ color: leadColor }}>
        {lead}
      </span>
      <motion.span
        className={cn("relative block h-[1.25em] text-left [clip-path:inset(0_-.5em)]", !wordColor && "text-foreground")}
        style={{ width, color: wordColor }}
      >
        <span ref={sizer} className="invisible flex w-max">
          {[...word].map((char, i) => (
            <span key={i} className="inline-block whitespace-pre">
              {char}
            </span>
          ))}
        </span>
        {live.map((w) => (
          <Word key={w.id} {...w} text={words[w.index % words.length] ?? ""} reduce={!!reduce} onGone={drop} />
        ))}
      </motion.span>
    </button>
  )
}

type WordProps = Live & { text: string; reduce: boolean; onGone: (id: number) => void }

function Word({ id, text, from, to, reduce, onGone }: WordProps) {
  useEffect(() => {
    if (to === 0) return
    const timer = setTimeout(() => onGone(id), reduce ? 0 : GONE)
    return () => clearTimeout(timer)
  }, [id, to, reduce, onGone])
  return (
    <span className="absolute top-0 left-0 flex">
      {[...text].map((char, i) => (
        <Letter key={i} char={char} from={from} to={to} reduce={reduce} delay={to ? i * OUT_STEP : IN_DELAY + i * IN_STEP} />
      ))}
    </span>
  )
}

type LetterProps = { char: string; from: number; to: number; delay: number; reduce: boolean }

function Letter({ char, from, to, delay, reduce }: LetterProps) {
  const place = useMotionValue(from)
  useEffect(() => {
    if (place.get() === to) return
    const timer = setTimeout(() => animate(place, to, reduce ? NOW : LETTER), reduce ? 0 : delay)
    return () => clearTimeout(timer)
  }, [place, to, delay, reduce])
  const y = useTransform(place, (p) => `${p * 105}%`)
  const opacity = useTransform(place, (p) => clamp(1 - Math.abs(p) * 0.9))
  return (
    <motion.span className="inline-block whitespace-pre" style={{ y, opacity }}>
      {char}
    </motion.span>
  )
}
