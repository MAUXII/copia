"use client"

// Rebuilt from Lens Paragraph by DesignBookmark (https://designbookmark.com/motion/lens-paragraph).
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LensParagraphProps = {
  /** The paragraph. Plain text; it stays real, selectable-by-assistive-tech text. */
  text: string
  /** How large the word in the middle of the lens gets. */
  magnification?: number
  /** Opacity of the words outside the lens while it is open. */
  dim?: number
  /** The lens reads along by itself while nobody is pointing. */
  autoRead?: boolean
  /** How fast it reads along, in lines per second. */
  speed?: number
  /** Index of the word to hold the lens on, for example the one being spoken. The pointer and the arrow keys still win. */
  word?: number | null
  /** Colour of the text. Defaults to the theme's foreground. */
  color?: string
  /** Accessible name of the reading area. */
  label?: string
  /** Extra classes for the root. Set the font size here: the lens scales with it. */
  className?: string
}

// Critically damped: the lens glides, it never snaps. [stiffness, damping]
const X = [46, 13.6] as const
const Y = [40, 12.6] as const
const OPEN = [36, 12] as const
// Lens radii in em (58 and 24 px on 15px text).
const RX = 58 / 15
const RY = 24 / 15
const EDGE = 16

type Spring = { x: number; v: number; t: number }
type Word = { el: HTMLElement; w: number; x: number; y: number; line: number; s: number; at: number }
type Line = { words: Word[]; y: number; x0: number; x1: number; left: number | null }

const spring = (): Spring => ({ x: 0, v: 0, t: 0 })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const step = (s: Spring, [k, c]: readonly [number, number], dt: number) => {
  s.v += (-k * (s.x - s.t) - c * s.v) * dt
  s.x += s.v * dt
}

/**
 * A paragraph read through a soft lens. The words under it swell and brighten, their
 * neighbours step aside on the line and the lines above and below part, then everything
 * closes again behind it.
 */
export function LensParagraph({
  text,
  magnification = 1.9,
  dim = 0.42,
  autoRead = true,
  speed = 0.2,
  word = null,
  color,
  label = "Paragraph with a reading lens. Arrow keys move it word by word.",
  className,
}: LensParagraphProps) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const para = useRef<HTMLParagraphElement>(null)
  const layout = useRef({ words: [] as Word[], lines: [] as Line[], fs: 15, lh: 23, lo: 0, hi: 0 })
  const lens = useRef({
    x: spring(),
    y: spring(),
    open: spring(),
    dim: spring(),
    by: null as "pointer" | "keys" | null,
    focus: -1,
    path: 0,
    pause: 0, // seconds before it reads along again
    visible: true,
    dirty: true,
  })

  // The browser breaks the lines; every position is read once, at rest, so nothing feeds back.
  useEffect(() => {
    const box = root.current
    const p = para.current
    if (!box || !p) return
    const measure = () => {
      const els = [...p.children] as HTMLElement[]
      if (!els.length || !box.offsetWidth) return
      els.forEach((el) => (el.style.transform = "none"))
      const r = box.getBoundingClientRect()
      const k = box.offsetWidth / r.width || 1 // undo a CSS scale around us
      const lines: Line[] = []
      const words = els.map((el) => {
        const b = el.getBoundingClientRect()
        const w: Word = { el, w: b.width * k, x: (b.left - r.left) * k, y: (b.top - r.top + b.height / 2) * k, line: 0, s: 1, at: 0 }
        let line = lines[lines.length - 1]
        if (!line || Math.abs(line.y - w.y) > 2) lines.push((line = { words: [], y: w.y, x0: w.x, x1: 0, left: null }))
        line.words.push(w)
        line.x1 = w.x + w.w
        w.line = lines.length - 1
        return w
      })
      const fs = parseFloat(getComputedStyle(p).fontSize)
      layout.current = { words, lines, fs, lh: lines[1] ? lines[1].y - lines[0].y : fs * 1.55, lo: EDGE, hi: box.offsetWidth - EDGE }
      const l = lens.current
      if (l.open.x < 0.01) {
        l.x.x = l.x.t = lines[0].x0
        l.y.x = l.y.t = lines[0].y
      }
      l.dirty = true
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    ro.observe(p)
    const io = new IntersectionObserver(([e]) => (lens.current.visible = e.isIntersecting))
    io.observe(box)
    let live = true
    document.fonts?.ready.then(() => live && measure())
    return () => {
      live = false
      ro.disconnect()
      io.disconnect()
    }
  }, [text, className])

  useEffect(() => {
    lens.current.dirty = true
  }, [magnification, dim])

  const aim = (x: number, y: number) => {
    const l = lens.current
    l.x.t = x
    l.y.t = y
    l.open.t = l.dim.t = 1
  }

  useAnimationFrame((_, delta) => {
    const l = lens.current
    const { words, lines, fs, lh, lo, hi } = layout.current
    if (!lines.length || !l.visible) return
    const dt = Math.min(delta / 1000, 1 / 30)

    if (!l.by) {
      l.pause = Math.max(0, l.pause - dt)
      const held = word === null ? undefined : words[word]
      if (held) aim(held.x + held.w / 2, held.y)
      else if (autoRead && !reduce) {
        if (!l.pause) {
          // Across the line with an eased start and stop, then a soft drop to the next one while
          // the lens half closes, so the trip back to the left never reads as a jump.
          l.path += dt * speed
          const i = Math.floor(l.path) % lines.length
          const k = l.path % 1
          const e = Math.min(1, k / 0.8)
          const next = lines[(i + 1) % lines.length]
          if (k < 0.8) aim(lines[i].x0 + (lines[i].x1 - lines[i].x0) * e * e * (3 - 2 * e), lines[i].y)
          else {
            aim(next.x0, next.y)
            l.open.t = 0.25
          }
        }
      } else l.open.t = l.dim.t = 0
    }

    const springs = [
      [l.x, X],
      [l.y, Y],
      [l.open, OPEN],
      [l.dim, OPEN],
    ] as const
    const busy = springs.some(([s]) => Math.abs(s.x - s.t) > 0.002 || Math.abs(s.v) > 0.002)
    if (!busy && !l.dirty) return
    l.dirty = false
    for (const [s, k] of springs) {
      if (reduce) {
        s.x = s.t
        s.v = 0
      } else for (let i = 0; i < 4; i++) step(s, k, dt / 4)
    }

    const a = clamp(l.open.x, 0, 1.2)
    const mag = magnification - 1
    const sx = RX * fs
    const sy = RY * fs
    for (const w of words) {
      const dx = (w.x + w.w / 2 - l.x.x) / (sx + w.w * 0.35)
      const dy = (w.y - l.y.x) / sy
      w.s = 1 + mag * a * Math.exp(-(dx * dx + dy * dy))
    }

    // Lines part by how much their biggest word grew; the block stays centred.
    const heights = lines.map((line) => lh * (1 + (Math.max(...line.words.map((w) => w.s)) - 1) * 0.8))
    let y = (lines[0].y + lines[lines.length - 1].y - heights.reduce((s, h) => s + h, 0)) / 2
    lines.forEach((line, n) => {
      const cy = y + heights[n] / 2
      y += heights[n]
      // Rebuild the line from the scaled widths, then slide it so the spot under the lens stays there.
      const spot = clamp(l.x.x, line.x0, line.x1)
      let x = 0
      let mapped: number | null = null
      line.words.forEach((w, j) => {
        const next = line.words[j + 1]
        w.at = x
        if (mapped === null && spot <= w.x + w.w) mapped = x + Math.max(0, spot - w.x) * w.s
        x += w.w * w.s
        if (!next) return
        const space = next.x - w.x - w.w
        const gap = (space * (w.s + next.s)) / 2
        if (mapped === null && spot < next.x) mapped = x + ((spot - w.x - w.w) / space) * gap
        x += gap
      })
      // Held inside the edges; a line wider than them is centred.
      const to = x > hi - lo ? (lo + hi - x) / 2 : clamp(spot - (mapped ?? x), lo, hi - x)
      // Eased too, so a lens that crosses lines never makes one jump.
      line.left = line.left === null || reduce ? to : line.left + (to - line.left) * (1 - Math.pow(0.88, dt * 60))
      if (x <= hi - lo) line.left = clamp(line.left, lo, hi - x) // the easing may lag, the edges may not
      if (Math.abs(to - line.left) > 0.05) l.dirty = true
      for (const w of line.words) {
        const lit = dim + (1 - dim) * Math.min(1, ((w.s - 1) / (mag || 1)) * 1.6)
        w.el.style.transform = `translate(${(line.left + w.at - w.x).toFixed(2)}px,${(cy - w.y).toFixed(2)}px) scale(${w.s.toFixed(4)})`
        w.el.style.opacity = (1 + (lit - 1) * clamp(l.dim.x, 0, 1)).toFixed(3)
      }
    })
  })

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget
    const r = box.getBoundingClientRect()
    const k = box.offsetWidth / r.width || 1
    lens.current.by = "pointer"
    lens.current.focus = -1
    aim((e.clientX - r.left) * k, (e.clientY - r.top) * k)
  }

  const release = () => {
    const l = lens.current
    l.by = null
    l.focus = -1
    l.pause = 1.2
    l.open.t = 0
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const l = lens.current
    const { words, lines } = layout.current
    if (e.key === "Escape") return release()
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key) || !words.length) return
    e.preventDefault()
    const nearest = (list: Word[], x: number) =>
      list.reduce((a, b) => (Math.abs(b.x + b.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? b : a))
    if (l.focus < 0) {
      // Pick up where the lens is, or start at the first word.
      const line = lines.reduce((a, b) => (Math.abs(b.y - l.y.x) < Math.abs(a.y - l.y.x) ? b : a))
      l.focus = l.open.x > 0.3 ? words.indexOf(nearest(line.words, l.x.x)) : 0
    } else if (e.key === "ArrowRight") l.focus = Math.min(words.length - 1, l.focus + 1)
    else if (e.key === "ArrowLeft") l.focus = Math.max(0, l.focus - 1)
    else {
      const w = words[l.focus]
      const line = lines[clamp(w.line + (e.key === "ArrowDown" ? 1 : -1), 0, lines.length - 1)]
      l.focus = words.indexOf(nearest(line.words, w.x + w.w / 2))
    }
    const w = words[l.focus]
    l.by = "keys"
    aim(w.x + w.w / 2, w.y)
  }

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      tabIndex={0}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={onKeyDown}
      onBlur={() => lens.current.by === "keys" && release()}
      className={cn(
        "w-full cursor-default touch-pan-y rounded-[28px] py-[1em] text-[15px] leading-[1.55] tracking-[-0.005em] text-foreground select-none",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground/40",
        className,
      )}
      style={{ color } as CSSProperties}
    >
      <p ref={para} className="mx-auto w-[64%] max-w-[20em]">
        {text
          .split(/\s+/)
          .filter(Boolean)
          .flatMap((w, i) => [
            <span key={i} className="inline-block origin-left">
              {w}
            </span>,
            " ",
          ])}
      </p>
    </div>
  )
}
