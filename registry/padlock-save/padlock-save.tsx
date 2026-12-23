"use client"

// Rebuilt from Padlock Save by DesignBookmark (https://designbookmark.com/motion/padlock-save).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type PadlockSaveLabels = { idle: string; saving: string; saved: string; failed: string }

export type PadlockSaveProps = {
  /**
   * Does the saving. The shackle trembles until the promise settles: it locks when it resolves, and
   * misses the latch and rattles when it rejects or resolves to false.
   */
  onSave?: () => unknown
  /** The words for each state. Pass the ones you want to change. */
  labels?: Partial<PadlockSaveLabels>
  /** Colour of the pill. Defaults to a grey for each theme. */
  color?: string
  /** Label and padlock. Defaults to the theme's foreground. */
  textColor?: string
  /** Label of a failed save. */
  errorColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
type Preset = readonly [number, number]
const spring = (x: number, [k, c]: Preset): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: Preset) => {
  s.k = k
  s.c = c
}

// Springs from the reference: "stiffness damping".
const SOFT = [260, 24] as const // shackle rising, width of the label
const POP = [520, 16] as const // body and lock size
const FADE = [420, 32] as const // label coming in
const LEAVE_Y = [680, 42] as const // label going out
const LEAVE_O = [680, 52] as const
const DROP = [1300, 30] as const // shackle falling
const MISS = [520, 14] as const // and springing back up
const SWING = [420, 5] as const // rattle, degrees
const SHAKE = [700, 12] as const // pill, px
const OPEN = -4 // shackle lift
const LINE = 20
const MIN_SAVING = 500 // ms, so a quick save still shows

const WORDS: PadlockSaveLabels = { idle: "Save", saving: "Saving", saved: "Saved", failed: "Couldn't save" }

type Phase = keyof PadlockSaveLabels
type Roll = { id: number; phase: Phase }
type RollSprings = { y: Spring; o: Spring; dead: boolean }

/**
 * A Save button with an open padlock. While it saves the shackle trembles, then it drops and
 * clicks shut. If the save fails the shackle misses the latch and the whole lock rattles.
 */
export function PadlockSave({ onSave, labels, color, textColor, errorColor = "#ff5a5f", className }: PadlockSaveProps) {
  const reduce = useReducedMotion()
  const words = { ...WORDS, ...labels }
  const [phase, setPhase] = useState<Phase>("idle")
  // The label now, plus the ones still rolling out.
  const [rolls, setRolls] = useState<Roll[]>([{ id: 0, phase: "idle" }])

  const button = useRef<HTMLButtonElement>(null)
  const lock = useRef<SVGSVGElement>(null)
  const shackle = useRef<SVGPathElement>(null)
  const body = useRef<SVGPathElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const spans = useRef(new Map<number, HTMLSpanElement>())
  const springs = useRef(new Map<number, RollSprings>([[0, { y: spring(0, FADE), o: spring(1, FADE), dead: false }]]))
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const s = useRef({
    shackle: spring(OPEN, SOFT),
    body: spring(1, POP),
    swing: spring(0, SWING),
    shake: spring(0, SHAKE),
    lock: spring(1, POP),
    /** Null until the first change: the label keeps its natural width, whatever font loads. */
    width: null as Spring | null,
    busy: false,
    queued: false,
    trembling: false,
    tremble: 0,
    alive: true,
    next: 1,
  })

  useEffect(() => {
    const all = timers.current
    const state = s.current
    state.alive = true
    return () => {
      state.alive = false
      all.forEach(clearTimeout)
      all.clear()
    }
  }, [])

  const after = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, ms)
    timers.current.add(id)
  }

  const show = (to: Phase) => {
    springs.current.forEach((r) => {
      if (r.dead) return
      tune(r.y, LEAVE_Y)
      tune(r.o, LEAVE_O)
      r.y.to = -LINE
      r.o.to = 0
      r.dead = true
    })
    const id = s.current.next++
    const roll = { y: spring(LINE, FADE), o: spring(0, FADE), dead: false }
    roll.y.to = 0
    roll.o.to = 1
    springs.current.set(id, roll)
    s.current.width ??= spring(label.current?.offsetWidth ?? 0, SOFT)
    setRolls((list) => [...list, { id, phase: to }])
    setPhase(to)
  }

  // The pill follows the width of the newest label.
  useLayoutEffect(() => {
    const newest = spans.current.get(rolls[rolls.length - 1].id)
    if (s.current.width && newest) s.current.width.to = newest.offsetWidth
  }, [rolls])

  const latest = useRef({ onSave, reduce })
  useEffect(() => {
    latest.current = { onSave, reduce }
  })

  const settle = () => {
    const m = s.current
    m.busy = false
    if (!m.queued) return
    m.queued = false
    after(150, save)
  }
  const save = () => {
    const m = s.current
    // A press in the middle of it all waits its turn.
    if (m.busy) {
      m.queued = true
      return
    }
    m.busy = m.trembling = true
    m.tremble = 0
    m.lock.to = 1.14
    show("saving")
    const work = (async () => latest.current.onSave?.())().then(
      (result) => result !== false,
      () => false,
    )
    after(MIN_SAVING, () => {
      void work.then((ok) => {
        if (!m.alive) return
        m.trembling = false
        tune(m.shackle, DROP)
        m.shackle.to = ok ? 0 : -0.6
        after(70, ok ? click : jam)
      })
    })
  }
  const click = () => {
    const m = s.current
    m.body.x = 1.16
    m.body.v = 0
    m.lock.to = 1
    if (!latest.current.reduce) {
      button.current?.animate([{ scale: "1" }, { scale: ".97" }, { scale: "1" }], { duration: 260, easing: "cubic-bezier(.23,1,.32,1)" })
    }
    show("saved")
    after(1700, () => {
      tune(m.shackle, SOFT)
      m.shackle.to = OPEN
      show("idle")
      after(350, settle)
    })
  }
  const jam = () => {
    const m = s.current
    tune(m.shackle, MISS)
    m.shackle.to = OPEN
    m.swing.v = 260
    m.shake.v = 160
    m.lock.to = 1
    after(160, () => (m.swing.v -= 220))
    show("failed")
    after(1900, () => {
      show("idle")
      settle()
    })
  }

  useAnimationFrame((_, delta) => {
    const m = s.current
    const frame = Math.min(delta / 1000, 1 / 30)
    const dt = frame / 4
    const step = (q: Spring) => {
      if (reduce) {
        q.x = q.to
        q.v = 0
        return
      }
      q.v += (q.k * (q.to - q.x) - q.c * q.v) * dt
      q.x += q.v * dt
    }
    m.tremble += frame
    for (let i = 0; i < 4; i++) {
      for (const q of [m.shackle, m.body, m.swing, m.shake, m.lock]) step(q)
      if (m.width) step(m.width)
      springs.current.forEach((r) => {
        step(r.y)
        step(r.o)
      })
    }

    const tremble = m.trembling && !reduce ? Math.sin(m.tremble * 70) * 0.35 * Math.min(1, m.tremble * 4) : 0
    if (shackle.current) shackle.current.style.transform = `translateY(${(m.shackle.x + tremble).toFixed(2)}px)`
    if (body.current) body.current.style.transform = `scale(${m.body.x.toFixed(4)})`
    if (lock.current) lock.current.style.transform = `rotate(${m.swing.x.toFixed(2)}deg) scale(${m.lock.x.toFixed(4)})`
    if (button.current) button.current.style.transform = `translateX(${m.shake.x.toFixed(2)}px)`
    if (label.current && m.width) label.current.style.width = `${m.width.x.toFixed(2)}px`

    let gone = false
    springs.current.forEach((r, id) => {
      if (r.dead && r.o.x < 0.02) {
        springs.current.delete(id)
        gone = true
        return
      }
      const el = spans.current.get(id)
      if (!el) return
      const v = Math.max(0, Math.min(1, r.o.x))
      el.style.transform = `translateY(${r.y.x.toFixed(2)}px)`
      el.style.opacity = v.toFixed(3)
      el.style.filter = v > 0.98 ? "" : `blur(${((1 - v) * 2).toFixed(2)}px)`
    })
    if (gone) setRolls((list) => list.filter((r) => springs.current.has(r.id)))
  })

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={save}
        aria-label={phase === "failed" ? `${words.failed}. ${words.idle}` : words[phase]}
        aria-busy={phase === "saving" || undefined}
        className={cn(
          "relative flex h-14 cursor-pointer touch-manipulation items-center justify-center gap-2.5 rounded-full bg-[var(--pill)] pr-[26px] pl-[22px] text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap text-foreground select-none [--pill:#e6e5e2] dark:[--pill:#2c2c2c]",
          "[transition:scale_.22s_cubic-bezier(.23,1,.32,1)] [-webkit-tap-highlight-color:transparent] active:scale-[.97] active:duration-[.12s] motion-reduce:transition-none",
          "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-current",
          className,
        )}
        style={{ "--pill": color, color: textColor } as CSSProperties}
      >
        <svg ref={lock} viewBox="0 0 24 24" aria-hidden className="size-[26px] flex-none overflow-visible will-change-transform" style={{ transformOrigin: "50% 30%" }}>
          <path
            ref={shackle}
            d="M8.5 15V8a3.5 3.5 0 0 1 7 0v2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            className="will-change-transform"
            style={{ transform: `translateY(${OPEN}px)` }}
          />
          <path
            ref={body}
            fillRule="evenodd"
            fill="currentColor"
            d="M7.5 10.5h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18v-5a2.5 2.5 0 0 1 2.5-2.5zM12 14.1a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 1 0 0-2.8z"
            className="will-change-transform"
            style={{ transformOrigin: "12px 15.5px" }}
          />
        </svg>
        <span ref={label} aria-hidden className="relative block h-5 overflow-hidden leading-5 will-change-[width]">
          <span className="invisible">{words.idle}</span>
          {rolls.map((r) => (
            <span
              key={r.id}
              ref={(el) => {
                if (el) spans.current.set(r.id, el)
                else spans.current.delete(r.id)
              }}
              className="absolute top-0 left-0 will-change-[transform,opacity]"
              style={{ color: r.phase === "failed" ? errorColor : undefined, opacity: r.id ? 0 : undefined }}
            >
              {words[r.phase]}
            </span>
          ))}
        </span>
      </button>
      <span role="status" className="sr-only">
        {phase === "saved" ? words.saved : phase === "failed" ? words.failed : ""}
      </span>
    </>
  )
}
