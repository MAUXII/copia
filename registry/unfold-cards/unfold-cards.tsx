"use client"

// Rebuilt from effect 074 of Made With GSAP (https://madewithgsap.com/effects/effect074).

import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type UnfoldCard = {
  /** Name read by screen readers. */
  label: string
  /** The face. */
  front: ReactNode
  /** The flap seen while the card hangs under the next one. */
  back?: ReactNode
}

export type UnfoldCardsProps = {
  cards: UnfoldCard[]
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** Opens the next card by itself every so many ms. 0 waits for the reader. */
  interval?: number
  /** Time one card takes to fall (ms). */
  duration?: number
  /** Strength of the perspective: how far the eye is, in card heights. */
  distance?: number
  /** Width divided by height. */
  ratio?: number
  /** Shade that falls on a card as it turns from the light. */
  shadeColor?: string
  className?: string
}

const wrap = (v: number, n: number) => ((v % n) + n) % n

/** Slow, a fast fall, and a long soft landing. */
const ease = (t: number) => (t < 0.42 ? 0.5 * (t / 0.42) ** 3.4 : 1 - 0.5 * ((1 - t) / 0.58) ** 3.4)

/** A pack of cards that unfold one after another: the front one falls on its hinge and hangs there while the next shows. */
export function UnfoldCards({ cards, index, defaultIndex = 0, onIndexChange, interval = 0, duration = 1000, distance = 2.6, ratio = 0.72, shadeColor = "#000000", className }: UnfoldCardsProps) {
  const n = cards.length
  const [own, setOwn] = useState(defaultIndex)
  const current = wrap(index ?? own, n)
  const pack = useRef<HTMLDivElement>(null)
  // `at` counts cards without wrapping, so the pack can turn for ever in both directions.
  const motion = useRef({ at: defaultIndex, goal: defaultIndex, frame: 0, held: false, moved: false, y: 0, from: 0, tall: 1, speed: 0, time: 0 })
  const [paused, setPaused] = useState(false)

  const paint = useCallback(() => {
    const { at } = motion.current
    pack.current?.querySelectorAll<HTMLElement>("[data-card]").forEach((card, i) => {
      // 0 is the front card, 1 hangs open below, -1 waits behind, and 2 is folded away behind all.
      let turn = wrap(at - i, n)
      if (turn > n - 1) turn -= n
      const shown = turn > -1 && turn < 2
      card.style.visibility = shown ? "visible" : "hidden"
      if (!shown) return
      const angle = Math.max(0, turn) * 180
      card.style.transform = `translateZ(${turn < 0 ? turn * 2 : turn > 1 ? (1 - turn) * 6 : 0}px) rotateX(${-angle}deg)`
      card.style.setProperty("--shade", String(Math.abs(Math.sin((angle * Math.PI) / 180)) * 0.42))
      // The next card starts in the shade of the one in front.
      card.style.setProperty("--dim", String(turn < 0 ? Math.min(0.5, -turn * 0.5) : 0))
    })
  }, [n])

  const go = useCallback((goal: number, ms: number) => {
    const m = motion.current
    cancelAnimationFrame(m.frame)
    m.goal = goal
    const from = m.at
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let start = 0
    // A card let go halfway is already falling, so it skips the slow start.
    const late = Math.abs(goal - from) < 0.98
    const step = (now: number) => {
      start ||= now
      const t = calm ? 1 : Math.min(1, (now - start) / ms)
      m.at = from + (goal - from) * (late ? 1 - (1 - t) ** 3 : ease(t))
      paint()
      if (t < 1) m.frame = requestAnimationFrame(step)
    }
    m.frame = requestAnimationFrame(step)
  }, [paint])

  const show = (goal: number) => {
    const next = wrap(goal, n)
    motion.current.goal = goal
    if (next === current) return go(goal, duration * 0.6)
    if (index === undefined) setOwn(next)
    onIndexChange?.(next)
  }

  // A new index falls by the nearest way round.
  useEffect(() => {
    const m = motion.current
    let goal = m.goal
    if (wrap(goal, n) !== current) {
      const ahead = wrap(current - goal, n)
      goal += ahead <= n / 2 ? ahead : ahead - n
    }
    if (goal !== m.at) go(goal, duration * (Math.abs(goal - m.at) < 0.98 ? 0.6 : 1))
    else paint()
  }, [current, n, duration, go, paint])

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), [])

  const showRef = useRef(show)
  useEffect(() => {
    showRef.current = show
  })
  useEffect(() => {
    if (!interval || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => document.hidden || showRef.current(motion.current.goal + 1), Math.max(interval, duration))
    return () => clearInterval(timer)
  }, [interval, paused, duration])

  const down = (event: PointerEvent) => {
    if (event.button) return
    const m = motion.current
    event.currentTarget.setPointerCapture(event.pointerId)
    cancelAnimationFrame(m.frame)
    Object.assign(m, { held: true, moved: false, y: event.clientY, from: m.at, tall: event.currentTarget.clientHeight, speed: 0, time: event.timeStamp })
    setPaused(true)
  }

  const drag = (event: PointerEvent) => {
    const m = motion.current
    if (!m.held) return
    const by = event.clientY - m.y
    if (Math.abs(by) > 4) m.moved = true
    if (!m.moved) return
    const before = m.at
    m.at = m.from + Math.max(-1, Math.min(1, by / (m.tall * 1.25)))
    m.speed = (m.at - before) / Math.max(1, event.timeStamp - m.time)
    m.time = event.timeStamp
    paint()
  }

  const drop = () => {
    const m = motion.current
    if (!m.held) return
    m.held = false
    // A press opens the next card; a pull lands where it was heading.
    show(m.moved ? Math.round(m.at + Math.max(-0.45, Math.min(0.45, m.speed * 160))) : Math.round(m.from) + 1)
  }

  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowRight: 1, Enter: 1, " ": 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!by) return
    event.preventDefault()
    setPaused(true)
    show(motion.current.goal + by)
  }

  return (
    <div className={cn("grid size-full place-items-center overflow-clip [container-type:size]", className)}>
      <div
        ref={pack}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${cards[current].label}, ${current + 1} of ${n}`}
        tabIndex={0}
        onKeyDown={keys}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={drop}
        onPointerCancel={drop}
        className="relative cursor-grab touch-pan-x rounded-[3%] outline-none select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring"
        style={{ height: `min(60cqh, ${72 / ratio}cqw)`, aspectRatio: ratio, perspective: `calc(min(60cqh, ${72 / ratio}cqw) * ${distance})` }}
      >
        <span role="status" className="sr-only">
          {cards[current].label}
        </span>
        {/* One shared space, so the cards sort by depth. */}
        <div className="absolute inset-0 [transform-style:preserve-3d]">
        {cards.map((card, i) => (
          <div
            key={i}
            data-card=""
            aria-hidden={i !== current}
            className="pointer-events-none absolute inset-0 [transform-origin:50%_calc(100%+1.5px)] [transform-style:preserve-3d]"
            style={{ visibility: i === defaultIndex ? "visible" : "hidden" }}
          >
            {[card.front, card.back].map((face, side) => (
              <div key={side} className="absolute inset-0 overflow-hidden rounded-[3%] [backface-visibility:hidden]" style={{ transform: side ? "rotateX(180deg)" : undefined }}>
                <div className="absolute inset-0 *:size-full">{face ?? card.front}</div>
                <div className="absolute inset-0" style={{ background: shadeColor, opacity: "max(var(--shade, 0), var(--dim, 0))" }} />
              </div>
            ))}
          </div>
        ))}
        </div>
      </div>
    </div>
  )
}
