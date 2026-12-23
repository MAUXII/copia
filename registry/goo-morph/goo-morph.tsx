"use client"

// Rebuilt from Goo Morph by DesignBookmark (https://designbookmark.com/motion/goo-morph).
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type GooMorphProps = {
  /** The words, in order. Each one melts into the next, and the last into the first. */
  words: string[]
  /** How long one melt takes, in ms. */
  meltDuration?: number
  /** How long a word rests before the next melt, in ms. */
  hold?: number
  /** Melts to this word and stays there, so tabs or a scroll position can drive it. Leave out to let it play. */
  index?: number
  /** Called with the word a melt is heading to. With `index` set, a press only calls this. */
  onIndexChange?: (index: number) => void
  /** Colour of the words. Defaults to the text around them. */
  color?: string
  className?: string
}

const ease = (x: number) => x * x * (3 - 2 * x)

/**
 * One word melts into the next. The old word blurs up while the new one sharpens, and a hard
 * alpha threshold over both turns the two blurs into one liquid shape. Press it to melt now, and
 * press again halfway to melt back.
 */
export function GooMorph({ words, meltDuration = 1050, hold = 1600, index, onIndexChange, color, className }: GooMorphProps) {
  const reduce = useReducedMotion()
  const id = `melt${useId().replace(/\W/g, "")}`
  const count = words.length
  const [first] = useState(() => (index !== undefined && index >= 0 && index < count ? index : 0))
  const [heading, setHeading] = useState(first)
  const root = useRef<HTMLButtonElement>(null)
  const layer = useRef<HTMLSpanElement>(null)
  const spans = useRef<(HTMLSpanElement | null)[]>([])
  const s = useRef({ from: first, to: first, t: 0, melting: false, rest: hold / 1000 })

  /** f: 0 gone, 1 sharp. The blur runs to nothing as a word arrives, the opacity comes up early. */
  const look = (i: number, f: number) => {
    const el = spans.current[i]
    if (!el) return
    el.style.filter = f >= 1 || reduce ? "none" : `blur(${Math.min(8 / f - 8, 100).toFixed(2)}px)`
    el.style.opacity = reduce ? String(f) : Math.pow(f, 0.4).toFixed(3)
  }
  const melt = (to: number) => {
    const m = s.current
    if (m.melting) {
      // Called back halfway: the same melt runs backwards from where it is.
      if (to !== m.from) return
      Object.assign(m, { from: m.to, to, t: 1 - m.t })
      setHeading(to)
      return
    }
    if (to === m.from || to < 0 || to >= count) return
    Object.assign(m, { to, t: 0, melting: true })
    // The threshold is on only while melting, so words at rest keep their smooth edges.
    if (layer.current && !reduce) layer.current.style.filter = `url(#${id})`
    setHeading(to)
  }

  // A shorter list can take the current word away.
  useLayoutEffect(() => {
    const m = s.current
    if (m.from < count && m.to < count) return
    Object.assign(m, { from: 0, to: 0, t: 0, melting: false })
    if (layer.current) layer.current.style.filter = "none"
    for (let i = 0; i < count; i++) look(i, i ? 0 : 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  const onChange = useRef(onIndexChange)
  useEffect(() => {
    onChange.current = onIndexChange
  })

  useAnimationFrame((_, delta) => {
    const m = s.current
    const dt = Math.min(delta / 1000, 1 / 30)
    if (m.melting && index !== undefined && index === m.from) melt(index)
    if (m.melting) {
      m.t += (dt * 1000) / Math.max(meltDuration, 1)
      const f = ease(Math.max(0, Math.min(1, m.t)))
      look(m.from, 1 - f)
      look(m.to, f)
      if (m.t < 1) return
      Object.assign(m, { from: m.to, melting: false, rest: hold / 1000 })
      if (layer.current) layer.current.style.filter = "none"
    } else if (index !== undefined) {
      melt(index)
    } else if (count > 1 && !root.current?.matches(":focus-visible") && (m.rest -= dt) <= 0) {
      const next = (m.from + 1) % count
      melt(next)
      onChange.current?.(next)
    }
  })

  const label = words[heading] ?? words[0]
  return (
    <button
      ref={root}
      type="button"
      aria-label={label}
      onClick={() => {
        const m = s.current
        if (count < 2) return
        const next = m.melting ? m.from : (m.from + 1) % count
        if (index === undefined) melt(next)
        onIndexChange?.(next)
      }}
      className={cn(
        "relative inline-block cursor-pointer touch-manipulation rounded-lg text-[min(64px,12vw)] leading-[1.2] font-semibold tracking-[-0.045em] select-none [-webkit-tap-highlight-color:transparent] [transition:scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] active:duration-[.12s] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current",
        className,
      )}
      style={{ color }}
    >
      {/* Every word sits in the same cell, so the box is as wide as the longest one. */}
      <span ref={layer} aria-hidden className="grid justify-items-center">
        {words.map((word, i) => (
          <span
            key={i}
            ref={(el) => {
              spans.current[i] = el
            }}
            className="[grid-area:1/1] whitespace-nowrap will-change-[filter,opacity]"
            style={{ opacity: i === first ? 1 : 0 }}
          >
            {word}
          </span>
        ))}
      </span>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={id} x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140" />
        </filter>
      </svg>
    </button>
  )
}
