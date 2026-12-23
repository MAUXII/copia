"use client"

// Rebuilt from Travel sticker suitcase rewards by Dominik Tyka (https://x.com/tyka_dominik/status/2127439471842918421).
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type SuitcaseSticker = {
  /** Unique name, used in `placed`. */
  id: string
  /** What the sticker shows, for people who can't see it. */
  label: string
  /** The printed picture, any node that fills its box. It is cut to the shape, inside a paper margin. */
  art: ReactNode
  /** Width and height, in px. */
  size?: number
  /** Outline of the paper. */
  shape?: "circle" | "square"
  /** Where it goes when it is pressed: its middle, in px from the top left of the 250 x 183 lid. */
  x: number
  y: number
  /** Tilt once stuck, in degrees. */
  rotate?: number
  /** Which side curls up, in degrees clockwise from the right. */
  curl?: number
  /** Points it earns. A chip with them floats off as it lands. */
  points?: number
}

export type StickerSuitcaseProps = {
  /** Every sticker there is to collect, in the order they lie on the pile. */
  stickers: SuitcaseSticker[]
  /** Which stickers are on the case, by id. Leave it out to let the component keep them. */
  placed?: string[]
  /** Which stickers are on the case at first. */
  defaultPlaced?: string[]
  /** Called when a sticker is stuck on or peeled off. */
  onPlacedChange?: (placed: string[]) => void
  /** Word after the count, such as "places". */
  noun?: string
  /** The leather. */
  leatherColor?: string
  /** Clasps and handle fittings. */
  metalColor?: string
  /** The grip of the handle. */
  gripColor?: string
  /** Paper of the stickers: the margin and the curled back. */
  paperColor?: string
  /** The coins on the points chip. */
  coinColor?: string
  /** Extra classes for the root element. */
  className?: string
}

// Measured on the clip (1140 px wide there) and drawn at 250 px.
const CASE = { x: 0, y: 6, w: 250, h: 248 }
const LID = 183 // height of the face that takes the stickers
const RIM = 203 // down to the seam
const PILE = { x: 326, y: 116 }
const WIDTH = 376
const HEIGHT = 264
const FALL = 0.27 // seconds from the pile to the leather
const CURL = 0.17 // share of a sticker that stays curled up
const SETTLE = { type: "spring", stiffness: 420, damping: 17 } as const
const PAPER = { type: "spring", stiffness: 260, damping: 11 } as const
const RETURN = { type: "spring", stiffness: 170, damping: 21 } as const
const JOLT = { stiffness: 520, damping: 15 }
const RATTLE = { stiffness: 700, damping: 11 }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const chance = (x: number, y: number, n: number) => {
  let h = Math.imul(x + 101, 374761393) + Math.imul(y + 57, 668265263) + Math.imul(n + 3, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/* ------------------------------------------------------------------ leather */

type Hide = { w: number; h: number; shade: Float32Array; crease: Float32Array }
let hide: Hide | null = null

/** Tans one piece of leather: rounded scales with a pressed crease between them, lit from the top left. */
function tan(): Hide {
  if (hide) return hide
  const k = 2
  const w = CASE.w * k
  const h = CASE.h * k
  const cell = 19 * k
  const height = new Float32Array(w * h)
  const crease = new Float32Array(w * h)
  // The middles of the scales, one per square of a jittered grid, with two squares to spare on each side.
  const across = Math.ceil(w / cell) + 5
  const down = Math.ceil(h / cell) + 5
  const seeds = new Float32Array(across * down * 4)
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const at = (j * across + i) * 4
      seeds[at] = (i - 2 + 0.08 + chance(i, j, 1) * 0.84) * cell
      seeds[at + 1] = (j - 2 + 0.08 + chance(i, j, 2) * 0.84) * cell
      seeds[at + 2] = 0.86 + chance(i, j, 3) * 0.28
      seeds[at + 3] = chance(i, j, 4)
    }
  const waveX = Float32Array.from({ length: w }, (_, x) => Math.sin(x * 0.05 + 2) * 5)
  const waveY = Float32Array.from({ length: h }, (_, y) => Math.sin(y * 0.045) * 5)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // A slow wobble keeps the creases from being straight lines.
      const px = x + waveY[y] + Math.sin(y * 0.021 + x * 0.034) * 6
      const py = y + waveX[x] + Math.sin(x * 0.019 - y * 0.03) * 6
      const gx = Math.floor(px / cell) + 2
      const gy = Math.floor(py / cell) + 2
      let first = 1e9
      let second = 1e9
      let id = 0
      for (let j = Math.max(0, gy - 1); j < gy + 2 && j < down; j++)
        for (let i = Math.max(0, gx - 1); i < gx + 2 && i < across; i++) {
          const at = (j * across + i) * 4
          const dx = px - seeds[at]
          const dy = py - seeds[at + 1]
          const d = Math.sqrt(dx * dx + dy * dy) * seeds[at + 2]
          if (d < first) {
            second = first
            first = d
            id = seeds[at + 3]
          } else if (d < second) second = d
        }
      const edge = (second - first) / k // px to the nearest crease, roughly doubled
      const n = y * w + x
      height[n] = (1 - Math.exp(-edge / 3.4)) * 3.2 + id * 0.5 + (chance(x >> 1, y >> 1, 5) - 0.5) * 0.16
      crease[n] = edge > 4 ? 0 : Math.exp(-((edge / 1.15) ** 2))
    }
  const shade = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const n = y * w + x
      const dx = height[y * w + Math.min(w - 1, x + 1)] - height[y * w + Math.max(0, x - 1)]
      const dy = height[Math.min(h - 1, y + 1) * w + x] - height[Math.max(0, y - 1) * w + x]
      shade[n] = 0.82 + clamp(height[n] / 3.4, 0, 1) * 0.14 - (dx + dy) * 0.2
    }
  return (hide = { w, h, shade, crease })
}

function rgb(color: string): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1] ?? "a5672f"
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

function Leather({ color, height, offset = 0 }: { color: string; height: number; offset?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext("2d")
    if (!g) return
    const { w, h, shade, crease } = tan()
    const [r, gr, b] = rgb(color)
    const image = g.createImageData(w, h)
    for (let n = 0; n < shade.length; n++) {
      const s = shade[n]
      const c = crease[n] * 0.5
      const p = n * 4
      // The bottom of a crease is worn pale.
      image.data[p] = r * s * (1 - c) + Math.min(255, r * 1.18 + 42) * c
      image.data[p + 1] = gr * s * (1 - c) + Math.min(255, gr * 1.18 + 36) * c
      image.data[p + 2] = b * s * (1 - c) + Math.min(255, b * 1.18 + 26) * c
      image.data[p + 3] = 255
    }
    g.putImageData(image, 0, -offset * 2)
  }, [color, offset])
  return <canvas ref={ref} aria-hidden width={CASE.w * 2} height={height * 2} className="absolute inset-0 size-full" style={{ backgroundColor: color }} />
}

/* ------------------------------------------------------------------- metal */

const metal = (white: number, black = 0) => `color-mix(in oklab, color-mix(in oklab, var(--metal) ${100 - white}%, white), black ${black}%)`

function Clasp({ x, rattle }: { x: number; rattle: MotionValue<number> }) {
  const id = useId()
  const rotateX = useTransform(rattle, (v) => clamp(v, -8, 34))
  const stop = (offset: number, color: string) => <stop offset={offset} style={{ stopColor: color }} />
  return (
    <div aria-hidden className="absolute" style={{ left: x, top: 187, width: 26, height: 48, perspective: 120 }}>
      <svg viewBox="0 0 26 48" className="absolute inset-0 size-full overflow-visible [filter:drop-shadow(0_1.5px_1.2px_rgb(0_0_0/0.55))]">
        <defs>
          <linearGradient id={`${id}p`} x1="0" x2="1">
            {stop(0, metal(20, 38))}
            {stop(0.14, metal(70))}
            {stop(0.5, metal(26))}
            {stop(0.86, metal(56))}
            {stop(1, metal(0, 42))}
          </linearGradient>
        </defs>
        <rect width="26" height="48" rx="2.2" fill={`url(#${id}p)`} />
        <rect x="0.4" y="0.4" width="25.2" height="47.2" rx="2" style={{ fill: "none", stroke: metal(80), strokeWidth: 0.7, opacity: 0.7 }} />
        <rect x="3.4" y="5.5" width="19.2" height="39" rx="1" style={{ fill: metal(0, 58) }} />
        <circle cx="4" cy="3" r="0.9" style={{ fill: metal(0, 60) }} />
        <circle cx="22" cy="3" r="0.9" style={{ fill: metal(0, 60) }} />
      </svg>
      {/* The lever hangs from its top edge and rattles. */}
      <motion.svg viewBox="0 0 26 48" className="absolute inset-0 size-full" style={{ rotateX, originY: 0.14 }}>
        <defs>
          <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
            {stop(0, metal(78))}
            {stop(0.1, metal(30, 6))}
            {stop(0.2, metal(66))}
            {stop(0.27, metal(0, 34))}
            {stop(0.36, metal(10, 20))}
            {stop(0.72, metal(58))}
            {stop(0.94, metal(82))}
            {stop(1, metal(0, 30))}
          </linearGradient>
          <linearGradient id={`${id}s`} x1="0" x2="1">
            <stop offset="0" stopOpacity="0.4" />
            <stop offset="0.2" stopOpacity="0" />
            <stop offset="0.8" stopOpacity="0" />
            <stop offset="1" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect x="4" y="6.5" width="18" height="37" rx="1.2" fill={`url(#${id}l)`} />
        <rect x="4" y="6.5" width="18" height="37" rx="1.2" fill={`url(#${id}s)`} />
        <path d="M4.5 15.4h17" style={{ stroke: metal(0, 62), strokeWidth: 1 }} />
        <path d="M4.5 16.4h17" style={{ stroke: metal(90), strokeWidth: 0.6 }} />
      </motion.svg>
    </div>
  )
}

function Handle({ swing }: { swing: MotionValue<number> }) {
  const id = useId()
  const rotateX = useTransform(swing, (v) => clamp(v, -6, 46))
  const stop = (offset: number, color: string) => <stop offset={offset} style={{ stopColor: color }} />
  const barrel = (key: string, x: number) => <rect key={key} x={x} y="0.5" width="21" height="13" rx="1.8" fill={`url(#${id}b)`} />
  return (
    <div aria-hidden className="absolute" style={{ left: 71, top: 208, width: 108, height: 36, perspective: 160 }}>
      <motion.svg viewBox="0 0 108 36" className="absolute inset-0 size-full overflow-visible [filter:drop-shadow(0_2.5px_1.5px_rgb(0_0_0/0.5))]" style={{ rotateX, originY: 0.18 }}>
        <defs>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
            {stop(0, metal(20, 26))}
            {stop(0.24, metal(92))}
            {stop(0.52, metal(30))}
            {stop(0.86, metal(0, 46))}
            {stop(1, metal(20, 20))}
          </linearGradient>
          <linearGradient id={`${id}a`} x1="0" x2="1">
            {stop(0, metal(10, 34))}
            {stop(0.34, metal(90))}
            {stop(0.7, metal(24, 8))}
            {stop(1, metal(0, 46))}
          </linearGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            {stop(0, "color-mix(in oklab, var(--grip) 58%, white)")}
            {stop(0.3, "color-mix(in oklab, var(--grip) 82%, white)")}
            {stop(0.56, "var(--grip)")}
            {stop(1, "color-mix(in oklab, var(--grip) 62%, black)")}
          </linearGradient>
        </defs>
        <path d="M19 2h7.5v22c0 2.5 1 4 2.5 5v4.5c-6-.5-10-4-10-10Z" fill={`url(#${id}a)`} />
        <path d="M89 2h-7.5v22c0 2.5-1 4-2.5 5v4.5c6-.5 10-4 10-10Z" fill={`url(#${id}a)`} />
        <rect x="27" y="18.5" width="54" height="15.5" rx="3" fill={`url(#${id}g)`} />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={28.2 + i * 10.5} y="18" width="9.6" height="9.4" rx="3.2" fill={`url(#${id}g)`} style={{ stroke: "color-mix(in oklab, var(--grip) 45%, black)", strokeWidth: 0.5 }} />
        ))}
      </motion.svg>
      <svg viewBox="0 0 108 36" className="absolute inset-0 size-full overflow-visible [filter:drop-shadow(0_1px_0.8px_rgb(0_0_0/0.5))]">{[barrel("l", 0.5), barrel("r", 86.5)]}</svg>
    </div>
  )
}

/* ----------------------------------------------------------------- sticker */

/** Paper with one side folded back over itself. `lift` is how much of the width is folded. */
function Paper({ sticker, lift }: { sticker: SuitcaseSticker; lift: MotionValue<number> }) {
  const id = useId()
  const { size = 60, shape = "circle", curl = -140 } = sticker
  const keep = useRef<SVGRectElement>(null)
  const beyond = useRef<SVGRectElement>(null)
  const flaps = useRef<(SVGGElement | null)[]>([])
  const shine = useRef<SVGLinearGradientElement>(null)
  const margin = 100 * clamp(3.4 / size, 0.03, 0.08)
  const half = shape === "circle" ? 50 : 61 // the corner of the square, less its rounding
  const place = useCallback(
    (v: number) => {
      const fold = half - clamp(v, 0, 0.72) * 100
      keep.current?.setAttribute("x", `${fold - 200}`)
      beyond.current?.setAttribute("x", `${fold}`)
      for (const flap of flaps.current) flap?.setAttribute("transform", `rotate(${curl}) translate(${2 * fold}) scale(-1 1) rotate(${-curl})`)
      shine.current?.setAttribute("x1", `${fold}`)
      shine.current?.setAttribute("x2", `${half}`)
    },
    [curl, half],
  )
  useEffect(() => place(lift.get()), [lift, place])
  useMotionValueEvent(lift, "change", place)
  const outline = (inset: number) => (shape === "circle" ? <circle r={50 - inset} /> : <rect x={inset - 50} y={inset - 50} width={100 - inset * 2} height={100 - inset * 2} rx={14 - inset * 0.7} />)

  return (
    <svg aria-hidden viewBox="-50 -50 100 100" className="pointer-events-none absolute inset-0 size-full overflow-visible">
      <defs>
        <clipPath id={`${id}k`}>
          <rect ref={keep} y="-100" width="200" height="200" transform={`rotate(${curl})`} />
        </clipPath>
        <clipPath id={`${id}b`}>
          <rect ref={beyond} y="-100" width="200" height="200" transform={`rotate(${curl})`} />
        </clipPath>
        <clipPath id={`${id}a`}>{outline(margin)}</clipPath>
        <linearGradient ref={shine} id={`${id}s`} gradientUnits="userSpaceOnUse" gradientTransform={`rotate(${curl})`} y1="0" y2="0">
          <stop offset="0" stopOpacity="0.3" />
          <stop offset="0.16" stopOpacity="0.09" />
          <stop offset="0.34" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="0.6" stopColor="#7f97a8" stopOpacity="0.2" />
          <stop offset="1" stopColor="#5d7485" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.1" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {/* Its thin shadow on the leather: offset copies cost less than a blur on every sticker. */}
      <g clipPath={`url(#${id}k)`} opacity="0.17">
        <g transform="translate(0 1.4) scale(1.012)">{outline(0)}</g>
        <g transform="translate(0 2.8) scale(1.02)">{outline(0)}</g>
        <g transform="translate(0 4.4) scale(1.02)">{outline(0)}</g>
      </g>
      <g clipPath={`url(#${id}k)`}>
        <g style={{ fill: "var(--paper)" }}>{outline(0)}</g>
        <g clipPath={`url(#${id}a)`}>
          <foreignObject x="-50" y="-50" width="100" height="100">
            <div className="size-full [&>svg]:block [&>svg]:size-full">{sticker.art}</div>
          </foreignObject>
        </g>
        <g fill={`url(#${id}l)`}>{outline(0)}</g>
      </g>
      <g clipPath={`url(#${id}k)`}>
        {[1.2, 2.6, 4.2, 6].map((d, i) => (
          <g key={d} transform={`translate(${d * 0.35} ${d})`} opacity="0.11">
            <g ref={(el) => void (flaps.current[i] = el)}>
              <g clipPath={`url(#${id}b)`}>{outline(0)}</g>
            </g>
          </g>
        ))}
      </g>
      <g>
        <g ref={(el) => void (flaps.current[4] = el)}>
          <g clipPath={`url(#${id}b)`}>
            <g style={{ fill: "var(--paper)" }}>{outline(0)}</g>
            <g fill={`url(#${id}s)`}>{outline(0)}</g>
          </g>
        </g>
      </g>
    </svg>
  )
}

type Spot = { x: number; y: number; rotate: number }

function Sticker({ sticker, spot, order, next, shiver, reduce, onLand, onPress, onDrop, scaleOf }: {
  sticker: SuitcaseSticker
  /** Where it is stuck, or null while it lies on the pile. */
  spot: Spot | null
  /** Place in the pile from the top, or place on the case from the bottom. */
  order: number
  /** Whether it is the one on top of the pile. */
  next: boolean
  /** Counts the slaps, so the others can flutter. */
  shiver: { count: number; by: string }
  reduce: boolean
  onLand: (sticker: SuitcaseSticker, spot: Spot) => void
  onPress: (sticker: SuitcaseSticker) => void
  onDrop: (sticker: SuitcaseSticker, x: number, y: number) => void
  scaleOf: () => number
}) {
  const { size = 60 } = sticker
  // On the pile: a loose heap, each one turned its own way.
  const deep = Math.min(order, 4)
  const home = {
    x: PILE.x + (next ? 0 : (chance(order, sticker.id.length, 6) - 0.5) * 22),
    y: PILE.y + (next ? 0 : (chance(order, sticker.id.length, 7) - 0.5) * 20 + deep * 2.4),
    rotate: next ? -5 : Math.round((chance(order, sticker.id.length, 8) - 0.5) * 70),
  }
  const target = spot ?? home
  const x = useMotionValue(target.x)
  const y = useMotionValue(target.y)
  const rotate = useMotionValue(target.rotate)
  const scale = useMotionValue(1)
  const lift = useMotionValue(spot ? CURL : 0.05)
  const high = useMotionValue(0) // how far off the surface it is, for the shadow
  const drop = useTransform(high, (v) => v * 13)
  const [air, setAir] = useState(false)
  const hand = useRef<{ id: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const run = useRef(0)
  const was = useRef({ stuck: !!spot, x: target.x, y: target.y })

  // Every change of place is a flight: down onto the leather, or back to the pile.
  // Runs after every render on purpose: a drop in the same place changes no value, and the first check ends it early.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const before = was.current
    const stuck = !!spot
    if (before.stuck === stuck && before.x === target.x && before.y === target.y && !dragged.current) return
    was.current = { stuck, x: target.x, y: target.y }
    const byHand = dragged.current
    dragged.current = false
    const turn = ++run.current
    if (reduce) {
      x.set(target.x)
      y.set(target.y)
      rotate.set(target.rotate)
      scale.set(1)
      high.set(0)
      lift.set(stuck ? CURL : 0.05)
      if (stuck && spot) onLand(sticker, spot)
      return
    }
    if (!spot) {
      setAir(before.stuck)
      // Peels off, then drops back on the heap.
      if (before.stuck) animate(lift, [lift.get(), 0.46, 0.05], { duration: 0.5, times: [0, 0.35, 1] })
      animate(high, before.stuck ? [high.get(), 1, 0] : 0, { duration: 0.5 })
      animate(scale, before.stuck ? [scale.get(), 1.14, 1] : 1, { duration: 0.5 })
      animate(rotate, target.rotate, RETURN)
      animate(x, target.x, RETURN)
      animate(y, target.y, { ...RETURN, onComplete: () => run.current === turn && setAir(false) })
      return
    }
    setAir(true)
    const time = byHand ? 0.13 : FALL
    animate(x, target.x, { duration: time, ease: [0.4, 0, 0.7, 0.75] })
    animate(y, target.y, { duration: time, ease: byHand ? "easeIn" : [0.2, -0.35, 0.75, 0.6] })
    animate(rotate, target.rotate, { duration: time, ease: "easeIn" })
    animate(high, byHand ? 0 : [high.get(), 1, 0], { duration: time, times: byHand ? undefined : [0, 0.45, 1] })
    animate(lift, byHand ? 0 : [lift.get(), 0.34, 0], { duration: time, times: byHand ? undefined : [0, 0.5, 1] })
    animate(scale, byHand ? 0.92 : [scale.get(), 1.42, 0.92], { duration: time, times: byHand ? undefined : [0, 0.5, 1], ease: "easeInOut" }).then(() => {
      if (run.current !== turn) return
      run.current++
      setAir(false)
      animate(scale, 1, { ...SETTLE, velocity: 2 })
      animate(lift, CURL, { ...PAPER, delay: 0.05 })
      onLand(sticker, spot)
    })
  })

  // A slap next door shakes the loose edges.
  const seen = useRef(shiver.count)
  useEffect(() => {
    if (seen.current === shiver.count) return
    seen.current = shiver.count
    if (spot && !reduce && shiver.by !== sticker.id) animate(lift, CURL, { ...PAPER, velocity: 1.5 + chance(order, shiver.count, 2) * 1.6 })
  })

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    const k = scaleOf()
    hand.current = { id: e.pointerId, x: x.get(), y: y.get(), sx: e.clientX / k, sy: e.clientY / k, moved: false }
    if (!reduce) animate(scale, 0.95, SETTLE)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // a scripted event has no pointer to capture
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const h = hand.current
    if (!h || h.id !== e.pointerId) return
    const k = scaleOf()
    const dx = e.clientX / k - h.sx
    const dy = e.clientY / k - h.sy
    if (!h.moved) {
      if (Math.hypot(dx, dy) < 4) return
      h.moved = true
      run.current++
      setAir(true)
      for (const v of [x, y, rotate, lift]) v.stop()
      if (!reduce) {
        animate(scale, 1.16, SETTLE)
        animate(high, 1, { duration: 0.18 })
        animate(lift, 0.27, PAPER)
      }
    }
    x.set(clamp(h.x + dx, 10, WIDTH - 10))
    y.set(clamp(h.y + dy, 0, HEIGHT))
  }
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const h = hand.current
    if (!h || h.id !== e.pointerId) return
    hand.current = null
    if (h.moved) {
      dragged.current = true
      onDrop(sticker, x.get(), y.get())
    } else if (!reduce) animate(scale, 1, SETTLE)
  }

  return (
    <motion.button
      type="button"
      aria-label={spot ? `Peel off ${sticker.label}` : `Stick on ${sticker.label}`}
      tabIndex={spot || next ? 0 : -1}
      aria-hidden={!spot && !next}
      className={cn("absolute top-0 left-0 cursor-grab touch-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-foreground active:cursor-grabbing", sticker.shape === "square" ? "rounded-[14%]" : "rounded-full")}
      style={{ x, y, rotate, scale, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, zIndex: air ? 60 : spot ? 20 + order : 10 - deep }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={(e) => {
        // A drag ends in a click too; only a press counts.
        if (dragged.current || air) return e.preventDefault()
        onPress(sticker)
      }}
    >
      <motion.span aria-hidden className="absolute inset-[4%] rounded-[inherit] shadow-[0_0_14px_3px_rgb(0_0_0/0.5)]" style={{ opacity: high, y: drop, backgroundColor: "rgb(0 0 0 / 0.3)" }} />
      <Paper sticker={sticker} lift={lift} />
    </motion.button>
  )
}

/* -------------------------------------------------------------------- case */

type Chip = { key: number; x: number; y: number; points: number }

/**
 * A leather suitcase that collects travel stickers. Press the pile, press the leather or drop one
 * by hand: it slaps on, the case jolts and the clasps rattle. Press a stuck one to peel it off.
 */
export function StickerSuitcase({
  stickers,
  placed: controlled,
  defaultPlaced = [],
  onPlacedChange,
  noun = "",
  leatherColor = "#a5672f",
  metalColor = "#c4c6c8",
  gripColor = "#33393d",
  paperColor = "#f6f6f6",
  coinColor = "#f2a51d",
  className,
}: StickerSuitcaseProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultPlaced)
  const placed = controlled ?? own
  const [spots, setSpots] = useState<Record<string, Spot>>({})
  const [shiver, setShiver] = useState({ count: 0, by: "" })
  const [chips, setChips] = useState<Chip[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const count = useRef(0)

  const sink = useSpring(0, JOLT)
  const lean = useSpring(0, JOLT)
  const lid = useSpring(0, { stiffness: 640, damping: 16 })
  const left = useSpring(0, RATTLE)
  const right = useSpring(0, { ...RATTLE, stiffness: 610 })
  const swing = useSpring(0, { stiffness: 210, damping: 7.5 })

  const spotOf = (s: SuitcaseSticker): Spot => spots[s.id] ?? { x: CASE.x + s.x, y: CASE.y + s.y, rotate: s.rotate ?? 0 }
  const pile = stickers.filter((s) => !placed.includes(s.id))

  const change = (next: string[]) => {
    if (controlled === undefined) setOwn(next)
    onPlacedChange?.(next)
  }
  const land = (sticker: SuitcaseSticker, spot: Spot) => {
    const aside = (spot.x - CASE.x) / CASE.w - 0.5
    const force = 0.75 + (sticker.size ?? 60) / 240
    if (!reduce) {
      setTimeout(() => {
        sink.set(0)
        lean.set(0)
        lid.set(0)
      }, 46)
      sink.set(9 * force)
      lean.set(aside * 9 * force)
      lid.set(4.5 * force)
      // Metal answers a moment later, the near side harder.
      kick(left, 26 * (1 - aside), 40)
      kick(right, 26 * (1 + aside), 62)
      kick(swing, 34 * force, 30)
    }
    setShiver((s) => ({ count: s.count + 1, by: sticker.id }))
    const key = ++count.current
    if (sticker.points) setChips((list) => [...list.slice(-3), { key, x: spot.x + (sticker.size ?? 60) * 0.3, y: spot.y - (sticker.size ?? 60) * 0.3, points: sticker.points! }])
  }

  const pressed = (sticker: SuitcaseSticker) => change(placed.includes(sticker.id) ? placed.filter((id) => id !== sticker.id) : [...placed, sticker.id])
  const stickAt = (sticker: SuitcaseSticker, x: number, y: number) => {
    const r = (sticker.size ?? 60) / 2
    const spot = {
      x: clamp(x, CASE.x + r * 0.9 + 5, CASE.x + CASE.w - r * 0.9 - 5),
      y: clamp(y, CASE.y + r * 0.9 + 5, CASE.y + LID - r * 0.9 - 5),
      rotate: sticker.rotate ?? 0,
    }
    setSpots((s) => ({ ...s, [sticker.id]: spot }))
    change([...placed.filter((id) => id !== sticker.id), sticker.id])
  }
  const dropped = (sticker: SuitcaseSticker, x: number, y: number) => {
    const over = x > CASE.x - 12 && x < CASE.x + CASE.w + 12 && y > CASE.y - 12 && y < CASE.y + CASE.h + 6
    if (over) return stickAt(sticker, x, y)
    setSpots((s) => Object.fromEntries(Object.entries(s).filter(([id]) => id !== sticker.id)))
    if (placed.includes(sticker.id)) change(placed.filter((id) => id !== sticker.id))
  }
  const scaleOf = () => (rootRef.current ? rootRef.current.getBoundingClientRect().width / rootRef.current.offsetWidth || 1 : 1)
  const pressLeather = (e: MouseEvent<HTMLDivElement>) => {
    const root = rootRef.current
    if (!root || !pile[0]) return
    const box = root.getBoundingClientRect()
    const k = scaleOf()
    stickAt(pile[0], (e.clientX - box.left) / k, (e.clientY - box.top) / k)
  }

  return (
    <div
      ref={rootRef}
      className={cn("relative select-none", className)}
      style={{ width: WIDTH, height: HEIGHT, "--metal": metalColor, "--grip": gripColor, "--paper": paperColor } as CSSProperties}
    >
      <motion.div className="absolute" style={{ left: CASE.x, top: CASE.y, width: CASE.w, height: CASE.h, y: sink, rotate: lean, originY: 1 }}>
        <div aria-hidden className="absolute inset-x-3 -bottom-1.5 h-10 rounded-[50%] bg-black/45 blur-[10px] dark:bg-black/80" />
        <div className="absolute inset-0 cursor-pointer" onClick={pressLeather}>
          {/* The box below the seam. */}
          <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[42px] bg-black">
            <Leather color={leatherColor} height={CASE.h} />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(30_8_0/0.35)_76%,rgb(40_12_0/0.36)_88%,rgb(24_6_0/0.72))] shadow-[inset_0_-3px_3px_-1px_rgb(255_200_150/0.32),inset_5px_0_7px_-2px_rgb(0_0_0/0.65),inset_-5px_0_7px_-2px_rgb(0_0_0/0.65),inset_0_-10px_12px_-4px_rgb(0_0_0/0.45)]" />
          </div>
          {/* The side of the lid, down to the seam. */}
          <div aria-hidden className="absolute inset-x-0 top-0 rounded-[42px] shadow-[0_1.5px_0_rgb(20_6_0),0_2.6px_0.5px_rgb(255_214_170/0.5)]" style={{ height: RIM }}>
            <div className="absolute inset-0 overflow-hidden rounded-[42px]">
              <Leather color={leatherColor} height={RIM} offset={CASE.h - RIM} />
              <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_80%,rgb(40_12_0/0.62)_91%,rgb(40_12_0/0.3)_96%,rgb(20_5_0/0.7))] shadow-[inset_5px_0_6px_-2px_rgb(0_0_0/0.6),inset_-5px_0_6px_-2px_rgb(0_0_0/0.6)]" />
            </div>
          </div>
          {/* The face that takes the stickers. */}
          <motion.div aria-hidden className="absolute inset-x-0 top-0 rounded-[42px] shadow-[0_3px_5px_rgb(20_6_0/0.55)]" style={{ height: LID, y: lid }}>
            <div className="absolute inset-0 overflow-hidden rounded-[42px]">
              <Leather color={leatherColor} height={LID} />
              {/* Light: a soft bloom, one hard-edged reflection, and the bevel all around. */}
              <div className="absolute inset-0 bg-[radial-gradient(90%_80%_at_22%_12%,rgb(255_236_214/0.34),transparent_62%),linear-gradient(to_bottom,transparent_55%,rgb(50_16_0/0.26))]" />
              <div className="absolute inset-0 bg-[linear-gradient(135deg,rgb(255_244_232/0.36),rgb(255_244_232/0.16))] [clip-path:polygon(0_0,72%_0,12%_100%,0_100%)]" />
              <div className="absolute inset-0 rounded-[42px] shadow-[inset_0_-1.6px_0.8px_rgb(255_232_206/0.9),inset_0_-5px_6px_-1px_rgb(255_226_196/0.5),inset_0_1px_0.6px_rgb(60_20_0/0.55),inset_0_4px_5px_-1px_rgb(255_236_214/0.4),inset_2px_0_2px_-1px_rgb(50_16_0/0.65),inset_-2px_0_2px_-1px_rgb(50_16_0/0.65)]" />
              <div className="absolute top-[24px] bottom-[34px] left-[5px] w-[6px] rounded-full bg-[linear-gradient(to_bottom,transparent,rgb(255_250_244/0.82)_22%,rgb(255_250_244/0.7)_72%,transparent)] blur-[1.4px]" />
              <div className="absolute top-[34px] right-[5px] bottom-[34px] w-[4px] rounded-full bg-[linear-gradient(to_bottom,transparent,rgb(255_240_224/0.55)_30%,rgb(255_240_224/0.5)_70%,transparent)] blur-[1.4px]" />
            </div>
          </motion.div>
          <Clasp x={41} rattle={left} />
          <Clasp x={183} rattle={right} />
          <Handle swing={swing} />
        </div>
      </motion.div>

      {/* Stickers ride with the case, so they share its jolt. */}
      <motion.div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto" style={{ y: useTransform(() => sink.get() * 0.9) }}>
        {stickers.map((s) => {
          const at = placed.indexOf(s.id)
          const order = at < 0 ? pile.indexOf(s) : at
          return <Sticker key={s.id} sticker={s} spot={at < 0 ? null : spotOf(s)} order={order} next={at < 0 && order === 0} shiver={shiver} reduce={reduce} onLand={land} onPress={pressed} onDrop={dropped} scaleOf={scaleOf} />
        })}
      </motion.div>

      <AnimatePresence>
        {chips.map((chip) => (
          <motion.div
            key={chip.key}
            aria-hidden
            className="pointer-events-none absolute z-70 flex items-center gap-1 rounded-full bg-white py-1 pr-2 pl-1.5 text-[12px] leading-none font-semibold tracking-tight text-neutral-800 tabular-nums shadow-[0_3px_10px_rgb(0_0_0/0.28)]"
            style={{ left: chip.x, top: chip.y }}
            initial={{ opacity: 0, scale: 0.4, y: 10, rotate: -10 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.06, 1, 0.9], y: reduce ? 0 : [10, -8, -20, -46], rotate: [-10, 4, -3, -6] }}
            transition={{ duration: 1.5, times: [0, 0.16, 0.6, 1], ease: "easeOut" }}
            onAnimationComplete={() => setChips((list) => list.filter((c) => c.key !== chip.key))}
          >
            <Coins color={coinColor} />+{chip.points}
          </motion.div>
        ))}
      </AnimatePresence>

      <div className="absolute text-center" style={{ left: PILE.x - 50, width: 100, top: 184 }} aria-live="polite">
        <div className="text-[22px] leading-none font-semibold tracking-[-0.04em] tabular-nums">
          {placed.length}
          <span className="text-muted-foreground/60">/{stickers.length}</span>
        </div>
        {noun && <div className="mt-1.5 text-[12px] leading-none text-muted-foreground">{noun}</div>}
      </div>
    </div>
  )
}

/** Throws a spring out and lets it ring. */
function kick(value: MotionValue<number>, to: number, after: number) {
  setTimeout(() => {
    value.set(to)
    setTimeout(() => value.set(0), 55)
  }, after)
}

function Coins({ color }: { color: string }) {
  const dark = `color-mix(in oklab, ${color} 78%, black)`
  const pale = `color-mix(in oklab, ${color} 45%, white)`
  return (
    <svg viewBox="0 0 16 16" className="size-[14px]">
      {[11, 7.5, 4].map((y) => (
        <g key={y}>
          <path d={`M2 ${y}v2c0 1.3 2.7 2.2 6 2.2s6-.9 6-2.2v-2Z`} style={{ fill: dark }} />
          <ellipse cx="8" cy={y} rx="6" ry="2.3" style={{ fill: y === 4 ? color : pale }} />
        </g>
      ))}
    </svg>
  )
}
