"use client"

// Rebuilt from Read Along by DesignBookmark (https://designbookmark.com/motion/read-along).
import { useReducedMotion } from "motion/react"
import { type CSSProperties, type KeyboardEvent, type MouseEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ReadAlongProps = {
  /** The sentence to read. */
  text: string
  /** Reads by itself. When false, the pill stays on the word you press. */
  playing?: boolean
  /** Starts again after the last word. When false, the pill rests on it. */
  loop?: boolean
  /** 1 is the normal pace, 2 is twice as fast. Also the pace of the voice. */
  speed?: number
  /** Reads aloud with the browser's own voice from the word you press, and the pill follows the voice. */
  speak?: boolean
  /** Called with the index of the word being read, or -1 between two readings. */
  onWordChange?: (index: number) => void
  /** Accessible name of the control that moves through the words, read out before the sentence. */
  label?: string
  /** The pill. Defaults to the theme's foreground. */
  pillColor?: string
  /** The word on the pill. Defaults to the theme's background. */
  pillTextColor?: string
  /** Words already read. Defaults to the theme's foreground. */
  readColor?: string
  /** Words still to come. Defaults to half of the foreground. */
  upcomingColor?: string
  /** Extra classes for the text: set its size and width here, the pill follows. */
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (k: number, c: number): Spring => ({ x: 0, v: 0, to: 0, k, c })
const atRest = (s: Spring) => Math.abs(s.x - s.to) < 0.005 && Math.abs(s.v) < 0.05

/** The edge in front of the move is quick, the one behind lags: that is the stretch. */
const LEAD = [520, 40] as const
const TRAIL = [210, 26] as const
/** How far the pill reaches past each side of a word, in em. */
const PAD = 0.16
/** Height of the pill, in em. */
const HEIGHT = 1.3
/** Seconds before the first word, on the last word and between two readings. */
const START = 1
const LAST = 1.8
const REST = 1.1
/** Seconds the pill stays on a word: long words take longer. */
const dwell = (word: string) => 0.2 + word.length * 0.035

/**
 * A sentence read word by word. A pill slides behind the word being read and stretches on the way,
 * closing at the end of a line to open again on the next. Press a word to read from there.
 */
export function ReadAlong({
  text,
  playing = true,
  loop = true,
  speed = 1,
  speak = false,
  onWordChange,
  label = "Reading position",
  pillColor,
  pillTextColor,
  readColor,
  upcomingColor,
  className,
}: ReadAlongProps) {
  const reduce = useReducedMotion()
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text])
  const [index, setIndex] = useState(-1)
  const at = Math.min(index, words.length - 1)
  const [paused, setPaused] = useState(false)
  /** Counts presses, so pressing the word being read gives it its full time again. */
  const [presses, setPresses] = useState(0)
  /** True once the voice reports its words; until then the clock leads. */
  const [voiced, setVoiced] = useState(false)

  const root = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const spans = useRef<(HTMLSpanElement | null)[]>([])
  const springs = useRef({ l: spring(...LEAD), r: spring(...LEAD), y: spring(600, 48), o: spring(300, 30) })
  const line = useRef<number | null>(null)
  const frame = useRef(0)
  const started = useRef(false)
  const voice = useRef<SpeechSynthesisUtterance | null>(null)

  const paint = useCallback(() => {
    const el = pill.current
    if (!el) return
    const { l, r, y, o } = springs.current
    el.style.transform = `translate(${l.x}px, ${y.x}px)`
    el.style.width = `${Math.max(0, r.x - l.x)}px`
    el.style.opacity = `${Math.max(0, Math.min(1, o.x))}`
  }, [])

  const wake = useCallback(() => {
    if (frame.current) return
    let last = performance.now()
    const tick = (time: number) => {
      const all = Object.values(springs.current)
      const dt = Math.max(0, Math.min((time - last) / 1000, 1 / 30)) / 4
      last = time
      for (let n = 0; n < 4; n++) {
        for (const s of all) {
          s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
          s.x += s.v * dt
        }
      }
      const done = all.every(atRest)
      if (done) for (const s of all) Object.assign(s, { x: s.to, v: 0 })
      paint()
      frame.current = done ? 0 : requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }, [paint])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  /** Sends the pill to a word, or puts it there at once. */
  const aim = useCallback(
    (i: number, jump: boolean) => {
      const { l, r, y, o } = springs.current
      const word = spans.current[i]
      if (!word || !root.current) {
        o.to = 0
        line.current = null
      } else {
        const em = parseFloat(getComputedStyle(root.current).fontSize)
        const left = word.offsetLeft - PAD * em
        const right = word.offsetLeft + word.offsetWidth + PAD * em
        const top = word.offsetTop + (word.offsetHeight - HEIGHT * em) / 2
        const forward = left >= l.to
        if (line.current === null || Math.abs(top - line.current) > 2 || o.x < 0.05) {
          // A new line: open from the word's left edge instead of sliding across the text.
          l.x = r.x = left
          y.x = top
        }
        line.current = top
        ;[l.k, l.c] = forward ? TRAIL : LEAD
        ;[r.k, r.c] = forward ? LEAD : TRAIL
        l.to = left
        r.to = right
        y.to = top
        o.to = 1
      }
      if (jump) {
        for (const s of Object.values(springs.current)) Object.assign(s, { x: s.to, v: 0 })
        paint()
      } else wake()
    },
    [paint, wake],
  )

  const current = useRef(at)
  useLayoutEffect(() => {
    current.current = at
    aim(at, Boolean(reduce))
  }, [at, aim, reduce])

  // The words move when the text wraps differently or a font loads.
  useEffect(() => {
    const el = root.current
    if (!el) return
    let known = ""
    const observer = new ResizeObserver(() => {
      const size = `${el.offsetWidth} ${el.offsetHeight}`
      if (known && known !== size) aim(current.current, true)
      known = size
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [aim])

  const report = useRef(onWordChange)
  useEffect(() => {
    report.current = onWordChange
  })
  const told = useRef(-1)
  useEffect(() => {
    if (told.current === at) return
    told.current = at
    report.current?.(at)
  }, [at])

  // The clock: each word holds the pill for a time set by its length.
  const running = playing && !paused && !voiced && words.length > 0
  useEffect(() => {
    if (!running) return
    const last = at === words.length - 1
    // While a voice reads, its end is the end: the clock never starts over under it.
    if (last && (!loop || voice.current)) return
    let wait = at < 0 ? (started.current ? REST : START) : last ? LAST : dwell(words[at])
    // Between two readings, the pill goes away first and the pause comes after it.
    if (at >= 0) started.current = true
    wait /= Math.max(0.1, speed)
    const timer = setTimeout(() => setIndex(last ? -1 : at + 1), wait * 1000)
    return () => clearTimeout(timer)
  }, [running, at, words, loop, speed, presses])

  const hush = useCallback(() => {
    if (!voice.current) return
    voice.current = null
    speechSynthesis.cancel()
    setVoiced(false)
  }, [])
  // The voice stops with the component, with the text and when `speak` is turned off.
  useEffect(() => hush, [hush, speak, text])

  const readFrom = (i: number) => {
    setIndex(i)
    setPresses((n) => n + 1)
    setPaused(false)
    hush()
    if (!speak || !playing || !("speechSynthesis" in window)) return
    const said = new SpeechSynthesisUtterance(words.slice(i).join(" "))
    // Where each word starts in what is said, to turn the voice's place into a word.
    const starts: number[] = []
    let length = 0
    for (const word of words.slice(i)) {
      starts.push(length)
      length += word.length + 1
    }
    said.rate = Math.max(0.1, Math.min(10, speed))
    said.lang = document.documentElement.lang
    said.onboundary = (event) => {
      if (voice.current !== said || (event.name && event.name !== "word")) return
      setVoiced(true)
      setIndex(i + starts.filter((s) => s <= event.charIndex).length - 1)
    }
    said.onend = said.onerror = () => {
      if (voice.current !== said) return
      voice.current = null
      setVoiced(false)
      setPaused(true)
    }
    voice.current = said
    speechSynthesis.speak(said)
  }

  const toggle = () => {
    if (voice.current) {
      // Stops the voice; reading on starts it again at the same word.
      hush()
      setPaused(true)
    } else if (speak && paused) readFrom(at === words.length - 1 ? 0 : Math.max(0, at))
    else setPaused(!paused)
  }

  const onClick = (event: MouseEvent) => {
    const i = spans.current.findIndex((el) => el === event.target)
    if (i >= 0) readFrom(i)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const end = words.length - 1
    const to = {
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      Home: 0,
      End: end,
    }[event.key]
    if (event.key === " " || event.key === "Enter") toggle()
    else if (to !== undefined) readFrom(Math.max(0, Math.min(end, to)))
    else return
    event.preventDefault()
  }

  const style = {
    "--pill": pillColor,
    "--on-pill": pillTextColor,
    "--read": readColor,
    "--upcoming": upcomingColor,
  } as CSSProperties

  return (
    <div
      ref={root}
      style={style}
      className={cn(
        "relative isolate w-full max-w-[420px] rounded-lg text-[30px] leading-[1.45] font-semibold tracking-[-0.03em] outline-offset-8 outline-ring select-none focus-visible:outline-2",
        className,
      )}
      role="slider"
      tabIndex={0}
      aria-label={`${label}: ${text}`}
      aria-valuemin={0}
      aria-valuemax={words.length}
      aria-valuenow={at + 1}
      aria-valuetext={at < 0 ? "Not started" : words[at]}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span
        ref={pill}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 h-[1.3em] w-0 rounded-[.34em] bg-[var(--pill,var(--foreground))] opacity-0 will-change-[transform,width,opacity]"
      />
      {words.map((word, i) => (
        <span key={i}>
          <span
            ref={(el) => {
              spans.current[i] = el
            }}
            className={cn(
              "relative z-10 cursor-pointer transition-colors duration-[180ms]",
              i === at
                ? "text-[var(--on-pill,var(--background))]"
                : i < at
                  ? "text-[var(--read,var(--foreground))]"
                  : "text-[var(--upcoming,color-mix(in_srgb,var(--foreground)_50%,transparent))]",
            )}
          >
            {word}
          </span>
          {i < words.length - 1 && " "}
        </span>
      ))}
    </div>
  )
}
