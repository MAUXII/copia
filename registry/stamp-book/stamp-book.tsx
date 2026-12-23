"use client"

// Rebuilt from Stamp book component by Adi (https://x.com/AdityaSur11/status/2126322654156050800).
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type BookStamp = {
  /** What the stamp shows, for people who can't see it. */
  label: string
  /** The printed picture. It fills the paper inside the perforated margin. */
  art: ReactNode
  /** Size of the stamp in px. Defaults to 142 by 182. */
  width?: number
  height?: number
  /** Colour of the paper. */
  paper?: string
}

export type StampBookProps = {
  /** The stamps, from the back of the book to the front. Two or three look best. */
  stamps: BookStamp[]
  /** Name printed on the cover. */
  title?: string
  /** Small line under the name. */
  subtitle?: string
  /** Colour of the first cover. */
  coverColor?: string
  /** Colours of the other covers, one dot each. An empty list hides the dots. */
  altColors?: string[]
  /** Which cover is on, 0 being `coverColor`. */
  cover?: number
  /** Which cover is on at first, when `cover` is not set. */
  defaultCover?: number
  /** Called when a colour dot is picked. */
  onCoverChange?: (index: number) => void
  /** Whether the book is open. */
  open?: boolean
  /** Whether the book starts open, when `open` is not set. */
  defaultOpen?: boolean
  /** Called when the book opens or closes. */
  onOpenChange?: (open: boolean) => void
  /** Lets the stamps peek out, as pointing at the book does. */
  peek?: boolean
  /** How frosted the cover is: blur of what lies behind it, in px. */
  frost?: number
  /** Extra classes for the root element. */
  className?: string
}

// The book, measured on the clip (291 x 339 px there) and drawn at 0.66 of it.
const W = 192
const H = 224
const RADIUS = 15
const PERSPECTIVE = 1465
/** Cover angle, in degrees: at rest, while pointed at, and open. */
const ANGLE = { rest: 23, peek: 36, open: 64 }
/** How far the middle of the book moves so the open spread stays centred. */
const GAP = 11
const FIRST_LEFT = 95
/** Hand travel, in px, that takes the cover from closed to open. */
const PULL = 130

const COVER = { stiffness: 130, damping: 21, mass: 1 }
const spring = (behind: number) => ({ stiffness: 120 - behind * 14, damping: 20 - behind * 0.8, mass: 1 })
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Paper with a row of half-round bites along every side. */
function perforated(w: number, h: number, bite = 2.1, pitch = 7.4) {
  const side = (length: number, along: (d: number) => string, sweepTo: (d: number) => string) => {
    const n = Math.round(length / pitch)
    const step = length / n
    let d = ""
    for (let i = 0; i < n; i++) {
      const middle = (i + 0.5) * step
      d += `L${along(middle - bite)}A${bite} ${bite} 0 0 0 ${sweepTo(middle + bite)}`
    }
    return d
  }
  const f = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`
  const top = (d: number) => f(d, 0)
  const right = (d: number) => f(w, d)
  const bottom = (d: number) => f(w - d, h)
  const left = (d: number) => f(0, h - d)
  return `M0 0${side(w, top, top)}L${f(w, 0)}${side(h, right, right)}L${f(w, h)}${side(w, bottom, bottom)}L${f(0, h)}${side(h, left, left)}Z`
}

/** Dark ink on light covers, light ink on dark ones. */
function inkFor(color: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1]
  if (!hex) return "#16130c"
  const [r, g, b] = [0, 2, 4].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#16130c" : "#ffffff"
}

function Stamp({ stamp, place, order, target, hover, reduce, ghost = false }: {
  stamp: BookStamp
  /** Middle of the stamp when the book is open, from the book's left edge. */
  place: { x: number; y: number }
  /** 0 is the front stamp. */
  order: number
  target: MotionValue<number>
  hover: MotionValue<number>
  reduce: boolean
  /** The copy seen through the cover. */
  ghost?: boolean
}) {
  const { width = 142, height = 182, paper = "#f3ead2" } = stamp
  const path = useMemo(() => perforated(width, height), [width, height])
  const gloss = useId()
  const openSpring = useSpring(target, spring(order))
  const peekSpring = useSpring(hover, spring(order))
  const o = reduce ? target : openSpring
  const p = reduce ? hover : peekSpring

  // Tucked in, the front stamp leans 14 degrees and the ones behind stand almost straight.
  const lean = order === 0 ? 14 : 3
  const at = (rest: number, peeking: number, open: number) => () => mix(mix(rest, peeking, p.get()), open, o.get())
  const x = useTransform(at(100, order === 0 ? 174 : 170 - order * 12, place.x))
  const y = useTransform(at(order === 0 ? 120 : 117, order === 0 ? 126 : 88 - order * 4, place.y))
  const rotate = useTransform(at(lean, order === 0 ? 14 : 4, 0))

  return (
    <motion.div role={ghost ? undefined : "img"} aria-label={ghost ? undefined : stamp.label} className="pointer-events-none absolute top-0 left-0" style={{ x, y, rotate, width, height, marginLeft: -width / 2, marginTop: -height / 2 }}>
      <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full overflow-visible [filter:drop-shadow(0_1px_1px_rgb(0_0_0/0.25))_drop-shadow(0_5px_9px_rgb(0_0_0/0.16))]">
        <defs>
          <linearGradient id={gloss} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.07" />
          </linearGradient>
        </defs>
        <path d={path} fill={paper} />
        <path d={path} fill={`url(#${gloss})`} />
      </svg>
      <div className="absolute inset-[8px] overflow-hidden [&>svg]:block [&>svg]:size-full">{stamp.art}</div>
    </motion.div>
  )
}

/**
 * A pocket book of stamps with a frosted cover. Point at it and the stamps
 * peek out; press it, or pull the cover aside, and they slide out in a row.
 */
export function StampBook({
  stamps,
  title = "",
  subtitle = "",
  coverColor = "#dfb94b",
  altColors = ["#d9259b", "#1d1d1d"],
  cover,
  defaultCover = 0,
  onCoverChange,
  open,
  defaultOpen = false,
  onOpenChange,
  peek = false,
  frost = 9,
  className,
}: StampBookProps) {
  const reduce = Boolean(useReducedMotion())
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const [ownCover, setOwnCover] = useState(defaultCover)
  const [hovered, setHovered] = useState(false)
  const isOpen = open ?? ownOpen
  const colors = [coverColor, ...altColors]
  const current = Math.min(cover ?? ownCover, colors.length - 1)
  const color = colors[current]
  const ink = inkFor(color)

  const target = useMotionValue(isOpen ? 1 : 0)
  const hover = useMotionValue(0)
  const coverOpen = useSpring(target, COVER)
  const coverPeek = useSpring(hover, COVER)
  const drag = useRef<{ id: number; x: number; from: number; k: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)

  const peeking = (peek || hovered) && !isOpen
  useEffect(() => hover.set(peeking ? 1 : 0), [hover, peeking])
  useEffect(() => target.set(isOpen ? 1 : 0), [target, isOpen])

  const setOpen = (next: boolean) => {
    // A pull that ends where it began changes no state, so send the cover home here.
    target.set(next ? 1 : 0)
    if (next === isOpen) return
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  // Where each stamp lands: in a row that starts just past the open cover.
  const places: { x: number; y: number }[] = []
  let left = FIRST_LEFT
  for (const { width = 142 } of stamps) {
    places.push({ x: left + width / 2, y: H / 2 })
    left += width + GAP
  }
  const spread = left - GAP

  const o = reduce ? target : coverOpen
  const p = reduce ? hover : coverPeek
  const angle = useTransform(() => -mix(mix(ANGLE.rest, ANGLE.peek, p.get()), ANGLE.open, o.get()))
  const unsquash = useTransform(() => 1 / Math.cos((angle.get() * Math.PI) / 180))
  const shift = useTransform(() => mix(mix(0, -24, p.get()), -(spread - W) / 2, o.get()))
  const shade = useTransform(() => 0.55 + 0.45 * Math.max(o.get(), p.get() * 0.5))

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || drag.current) return
    skipClick.current = false
    const box = e.currentTarget.offsetParent?.getBoundingClientRect()
    drag.current = { id: e.pointerId, x: e.clientX, from: target.get(), k: box ? box.height / H : 1, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dx = (e.clientX - d.x) / d.k
    if (!d.moved) {
      if (Math.abs(dx) < 5) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    // The cover is hinged on the left, so pulling left opens it.
    target.set(Math.min(1, Math.max(0, d.from - dx / PULL)))
  }
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    skipClick.current = e.type === "pointerup"
    // A third of the way is enough, in either direction.
    setOpen(d.from < 0.5 ? target.get() > 0.33 : target.get() > 0.67)
  }

  const pick = (index: number) => {
    setOwnCover(index)
    onCoverChange?.(index)
  }
  const onDotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (current + step + colors.length) % colors.length
    pick(next)
    e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus()
  }

  const paint = "transition-[background-color] duration-300 ease-out"

  return (
    <div className={cn("flex flex-col items-center gap-9", className)}>
      <motion.div
        className="relative"
        style={{ x: shift, width: W, height: H, perspective: PERSPECTIVE }}
        onPointerEnter={(e) => e.pointerType !== "touch" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && isOpen) setOpen(false)
        }}
      >
        <div
          className={cn("absolute inset-0 shadow-[0_1px_2px_rgb(0_0_0/0.12),0_10px_24px_-10px_rgb(0_0_0/0.3)]", paint)}
          style={{ borderRadius: RADIUS, backgroundColor: `color-mix(in oklab, ${color} 70%, white)`, filter: "saturate(1.35)" }}
        />
        {stamps.map((stamp, i) => (
          <Stamp key={i} stamp={stamp} place={places[i]} order={stamps.length - 1 - i} target={target} hover={hover} reduce={reduce} />
        ))}
        <motion.button
          type="button"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close the stamp book" : `Open the stamp book${title ? `, ${title}` : ""}`}
          className={cn("absolute inset-0 origin-left cursor-pointer touch-pan-y text-left select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", paint)}
          style={
            {
              rotateY: angle,
              borderRadius: RADIUS,
              color: ink,
              backgroundColor: color,
            } as CSSProperties
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={() => {
            if (skipClick.current) skipClick.current = false
            else setOpen(!isOpen)
          }}
        >
          {/* The shadow the cover drops on the pages, darker as it lifts. */}
          <motion.span aria-hidden className="absolute inset-0 shadow-[4px_1px_6px_rgb(0_0_0/0.3),9px_4px_18px_rgb(0_0_0/0.16)]" style={{ borderRadius: RADIUS, opacity: shade }} />
          {/* What shows through the frosted plastic: the stamps again, blurred. They sit in the
              cover's own plane, so the wrapper undoes its foreshortening to keep them over the real ones. */}
          <span aria-hidden className="absolute inset-0 overflow-hidden" style={{ borderRadius: RADIUS }}>
            <motion.span className="absolute inset-0 origin-left opacity-35" style={{ scaleX: unsquash, filter: `blur(${frost}px)` }}>
              {stamps.map((stamp, i) => (
                <Stamp key={i} ghost stamp={stamp} place={places[i]} order={stamps.length - 1 - i} target={target} hover={hover} reduce={reduce} />
              ))}
            </motion.span>
          </span>
          {/* Thickness: seen edge-on the plastic is deeper and warmer. Multiplied, so every colour keeps its own hue. */}
          <span aria-hidden className="absolute inset-0 mix-blend-multiply shadow-[inset_0_0_12px_rgb(244_160_92/0.9),inset_0_0_1px_0.5px_rgb(236_150_80)]" style={{ borderRadius: RADIUS }} />
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(100deg,rgb(255_255_255/0.02),rgb(255_255_255/0.14)_22%,rgb(255_255_255/0)_48%,rgb(0_0_0/0.05)_96%,rgb(255_255_255/0.22)_99%)]" style={{ borderRadius: RADIUS }} />
          <span className="absolute left-4 flex flex-col gap-1" style={{ top: 154 }}>
            <span className="text-[14px] leading-none font-medium tracking-tight">{title}</span>
            <span className="text-[8.5px] leading-none opacity-60">{subtitle}</span>
          </span>
          <span aria-hidden className="absolute inset-x-4 bottom-[13px] h-[7px] border-y border-white/25" />
        </motion.button>
      </motion.div>

      {altColors.length > 0 && (
        <div role="radiogroup" aria-label="Cover colour" className="flex gap-4" onKeyDown={onDotKey}>
          {colors.map((value, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === current}
              aria-label={`Cover ${i + 1}`}
              tabIndex={i === current ? 0 : -1}
              onClick={() => pick(i)}
              className="relative size-[18px] rounded-full transition-transform duration-150 after:absolute after:-inset-2 after:rounded-full after:content-[''] ring-1 ring-foreground/15 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              style={{ backgroundColor: value }}
            >
              <span aria-hidden className={cn("absolute -inset-[3px] rounded-full border border-foreground/70 transition-[opacity,scale] duration-200", i === current ? "scale-100 opacity-100" : "scale-75 opacity-0")} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
