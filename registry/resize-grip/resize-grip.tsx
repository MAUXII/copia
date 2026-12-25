"use client"

// Rebuilt from the resize handle by Aditya Sur (https://x.com/AdityaSur11/status/2127757107567133163). Only the video was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, motion, useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ResizeGripSize = { width: number; height: number }

export type ResizeGripProps = {
  /** What sits in the box: a text field, a picture, a panel. */
  children?: ReactNode
  /** Which ways the corner can go. */
  axis?: "both" | "y" | "x"
  /** Width at the start, in px. Without one the box is as wide as its parent. */
  defaultWidth?: number
  /** Height at the start, in px. */
  defaultHeight?: number
  /** Smallest width, in px. */
  minWidth?: number
  /** Smallest height, in px. */
  minHeight?: number
  /** Largest width, in px. It never goes past the parent. */
  maxWidth?: number
  /** Largest height, in px. */
  maxHeight?: number
  /** The height settles on whole steps of this many px, such as a line of text. */
  step?: number
  /** Words beside the corner while you drag, such as "6 lines". */
  readout?: (size: ResizeGripSize) => string
  /** Called when the box has a new size. */
  onResize?: (size: ResizeGripSize) => void
  /** Width of one dot, in px. */
  dot?: number
  /** How far the drop trails behind a fast hand. */
  stretch?: number
  /** Dots and drop. Follows the text colour when left out. */
  color?: string
  /** Accessible name of the corner. */
  label?: string
  className?: string
}

type Spring = { v: number; vel: number }
const spring = (v: number): Spring => ({ v, vel: 0 })
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Past the limit the box gives a little, less and less. */
const rubber = (over: number) => Math.sign(over) * 46 * (1 - 1 / (Math.abs(over) / 90 + 1))

/** Where the three dots rest, in dot widths from the middle of the corner. */
const REST = [[-0.86, 0.86], [0.86, 0.86], [0.86, -0.86]]
const CLOSE = [[-0.36, 0.26], [0.32, 0.3], [0.2, -0.42]]
/** The first dot is quick and the last one lazy, which makes the drop stretch. */
const PULL = [[620, 36], [1500, 58], [330, 25]]

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A box you can resize by three dots in its corner. They melt into one drop while you hold it, it
 * stretches behind your hand, and past the limit it is pulled out like taffy and snaps back.
 */
export function ResizeGrip({
  children,
  axis = "both",
  defaultWidth,
  defaultHeight = 160,
  minWidth = 180,
  minHeight = 80,
  maxWidth = 1200,
  maxHeight = 480,
  step = 1,
  readout,
  onResize,
  dot = 7,
  stretch = 1,
  color,
  label = "Resize",
  className,
}: ResizeGripProps) {
  const reduce = useStill()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [held, setHeld] = useState(false)
  const [words, setWords] = useState("")
  const s = useRef({
    w: spring(0),
    h: spring(defaultHeight),
    /** Where the box is heading, and how far the hand is past the limit. */
    to: { width: 0, height: defaultHeight },
    over: { x: 0, y: 0 },
    wide: defaultWidth === undefined,
    held: false,
    hover: false,
    melt: spring(0),
    glow: spring(0),
    dots: REST.map(() => ({ x: spring(0), y: spring(0) })),
    start: { width: 0, height: 0 },
    /** The hand, and where in the corner it took hold. */
    hand: { x: 0, y: 0, dx: 0, dy: 0 },
    pointer: -1,
    ready: false,
    awake: true,
  }).current
  const [canX, canY] = [axis !== "y", axis !== "x"]

  const limits = useCallback(() => {
    const room = box.current?.parentElement?.clientWidth ?? maxWidth
    const top = Math.min(maxWidth, room)
    return { minWidth: Math.min(minWidth, top), maxWidth: top, minHeight, maxHeight: Math.max(minHeight, maxHeight) }
  }, [minWidth, maxWidth, minHeight, maxHeight])

  /** Heads for a size. `free` keeps the exact one, otherwise it lands on a whole step. */
  const aim = useCallback(
    (width: number, height: number, free = false) => {
      const l = limits()
      const snap = (v: number) => (step > 1 ? minHeight + Math.round((v - minHeight) / step) * step : v)
      s.to.width = canX ? clamp(width, l.minWidth, l.maxWidth) : s.to.width
      s.to.height = canY ? clamp(free ? height : snap(height), l.minHeight, l.maxHeight) : s.to.height
      s.over = { x: canX && free ? width - s.to.width : 0, y: canY && free ? height - s.to.height : 0 }
      s.awake = true
      if (readout) setWords(readout({ width: Math.round(s.to.width), height: Math.round(s.to.height) }))
    },
    [limits, step, minHeight, canX, canY, readout, s],
  )

  useLayoutEffect(() => {
    const parent = box.current?.parentElement
    if (!parent) return
    const fit = () => {
      const l = limits()
      if (s.wide || !s.ready) s.to.width = clamp(defaultWidth ?? l.maxWidth, l.minWidth, l.maxWidth)
      s.to.width = Math.min(s.to.width, l.maxWidth)
      s.to.height = clamp(s.to.height, l.minHeight, l.maxHeight)
      // A window that changes size takes the box along at once.
      if (!s.held) s.w = spring(s.to.width)
      s.awake = true
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(parent)
    return () => watch.disconnect()
  }, [limits, defaultWidth, s])

  // A new starting size, for example from a wider screen, counts until someone has dragged.
  const touched = useRef(false)
  useEffect(() => {
    if (touched.current) return
    s.to.height = defaultHeight
    s.awake = true
  }, [defaultHeight, s])
  useEffect(() => void (s.awake = true), [color, dot, stretch, s])

  const finish = (back = false) => {
    if (!s.held) return
    s.held = false
    s.pointer = -1
    setHeld(false)
    if (back) aim(s.start.width, s.start.height)
    else aim(s.w.v, s.h.v)
    onResize?.({ width: Math.round(s.to.width), height: Math.round(s.to.height) })
  }

  const grab = (e: PointerEvent<HTMLElement>) => {
    if (e.button || s.held) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // A made-up pointer cannot be captured. Its moves still arrive here.
    }
    touched.current = true
    s.held = true
    s.pointer = e.pointerId
    s.wide = false
    s.start = { width: s.w.v, height: s.h.v }
    const at = box.current?.getBoundingClientRect()
    s.hand = { x: e.clientX, y: e.clientY, dx: e.clientX - (at?.right ?? 0), dy: e.clientY - (at?.bottom ?? 0) }
    setHeld(true)
    aim(s.w.v, s.h.v, true)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && s.held) {
      e.stopPropagation()
      return finish(true)
    }
    const jump = (e.shiftKey ? 4 : 1) * Math.max(step, 16)
    const by = { ArrowDown: [0, jump], ArrowUp: [0, -jump], ArrowRight: [jump, 0], ArrowLeft: [-jump, 0] }[e.key]
    if (!by || s.held) return
    e.preventDefault()
    touched.current = true
    if (by[0]) s.wide = false
    aim(s.to.width + by[0], s.to.height + by[1])
    // The drop shows where the box goes, with the keyboard too.
    s.melt.vel += 9
    onResize?.({ width: Math.round(s.to.width), height: Math.round(s.to.height) })
  }

  useAnimationFrame((_, delta) => {
    const [el, cv] = [box.current, canvas.current]
    const c = cv?.getContext("2d")
    if (!s.awake || !el || !cv || !c) return
    const dt = Math.min(delta, 34) / 1000
    let busy = s.held
    if (s.held) {
      // Measured from the real corner every frame, so it stays under the hand in a centred box too.
      const at = el.getBoundingClientRect()
      const zoom = at.width / el.offsetWidth || 1
      aim(s.w.v + (s.hand.x - s.hand.dx - at.right) / zoom, s.h.v + (s.hand.y - s.hand.dy - at.bottom) / zoom, true)
    }
    const move = (p: Spring, to: number, k: number, damp: number) => {
      if (reduce || !s.ready) return void Object.assign(p, { v: to, vel: 0 })
      for (let i = 0; i < 6; i++) {
        p.vel += ((to - p.v) * k - p.vel * damp) * (dt / 6)
        p.v += p.vel * (dt / 6)
      }
      if (Math.abs(to - p.v) > 0.03 || Math.abs(p.vel) > 0.6) busy = true
      else Object.assign(p, { v: to, vel: 0 })
    }
    move(s.w, s.to.width + rubber(s.over.x), s.held ? 1700 : 300, s.held ? 78 : 23)
    move(s.h, s.to.height + rubber(s.over.y), s.held ? 1700 : 300, s.held ? 78 : 23)
    move(s.melt, s.held ? 1 : s.hover ? 0.3 : 0, 420, 27)
    move(s.glow, s.held ? 1 : s.hover ? 0.45 : 0, 300, 34)
    el.style.width = `${s.w.v}px`
    el.style.height = `${s.h.v}px`

    // Everything about the dots is kept in the page's own space, so a moving corner leaves them behind.
    const far = Math.hypot(s.over.x, s.over.y) || 1
    const tug = s.held ? Math.min(far * 0.42, dot * 5.5) : 0
    const m = clamp(s.melt.v, 0, 1.25)
    s.dots.forEach((d, i) => {
      const [rx, ry] = [0, 1].map((n) => (REST[i][n] + (CLOSE[i][n] - REST[i][n]) * m) * dot)
      // Past the limit one dot stays home, one goes with the hand, and one hangs between them.
      const share = [0.5, 1, 0][i] * tug
      const [k, damp] = PULL[i]
      const soft = 1 / Math.max(0.25, stretch)
      const [gx, gy] = [s.w.v + rx + (s.over.x / far) * share, s.h.v + ry + (s.over.y / far) * share]
      if (!s.held && m < 0.35 && !busy) {
        d.x = spring(gx)
        d.y = spring(gy)
      } else {
        move(d.x, gx, k * soft, damp * Math.sqrt(soft))
        move(d.y, gy, k * soft, damp * Math.sqrt(soft))
      }
    })
    s.ready = true

    const size = dot * 18
    const dpr = Math.min(3, devicePixelRatio || 1)
    const px = Math.round(size * dpr)
    if (cv.width !== px) Object.assign(cv, { width: px, height: px })
    const at = s.dots.map((d) => [(d.x.v - s.w.v + size / 2) * dpr, (d.y.v - s.h.v + size / 2) * dpr])
    const r = dot * dpr * (0.5 + 0.17 * clamp(m, 0, 1))
    const k = dot * dpr * (0.12 + 1.5 * clamp(m, 0, 1))
    // Two threads hold the drop together when its dots are pulled apart. The longer, the thinner.
    const [home, away, mid] = [at[2], at[1], at[0]]
    const threads = [[home, mid], [mid, away]].map(([a, b]) => {
      const [vx, vy] = [b[0] - a[0], b[1] - a[1]]
      const length = Math.hypot(vx, vy) || 1
      return { a, vx, vy, l2: length * length, r: r * clamp(m * 1.6 - 0.8, 0, 1) * Math.max(0.2, 1.05 - length / (dot * dpr * 5)) }
    })
    const tone = getComputedStyle(cv).color
    c.globalCompositeOperation = "copy"
    c.fillStyle = tone
    c.fillRect(0, 0, 1, 1)
    const [red, green, blue] = c.getImageData(0, 0, 1, 1).data
    const pad = r + k
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(...at.map((p) => p[0])) - pad)), Math.min(px, Math.ceil(Math.max(...at.map((p) => p[0])) + pad))]
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(...at.map((p) => p[1])) - pad)), Math.min(px, Math.ceil(Math.max(...at.map((p) => p[1])) + pad))]
    c.clearRect(0, 0, px, px)
    if (x1 > x0 && y1 > y0) {
      const image = c.createImageData(x1 - x0, y1 - y0)
      const strong = 255 * (0.34 + 0.52 * clamp(s.glow.v, 0, 1))
      for (let y = y0, q = 0; y < y1; y++)
        for (let x = x0; x < x1; x++, q += 4) {
          let d = 1e9
          for (const [ax, ay] of at) {
            const e = Math.hypot(x + 0.5 - ax, y + 0.5 - ay) - r
            const near = Math.max(k - Math.abs(d - e), 0) / k
            d = Math.min(d, e) - (near * near * k) / 4
          }
          for (const w of threads) {
            if (w.r < 0.4) continue
            const u = clamp(((x + 0.5 - w.a[0]) * w.vx + (y + 0.5 - w.a[1]) * w.vy) / w.l2, 0, 1)
            const e = Math.hypot(x + 0.5 - w.a[0] - w.vx * u, y + 0.5 - w.a[1] - w.vy * u) - w.r
            const near = Math.max(k - Math.abs(d - e), 0) / k
            d = Math.min(d, e) - (near * near * k) / 4
          }
          image.data[q] = red
          image.data[q + 1] = green
          image.data[q + 2] = blue
          image.data[q + 3] = strong * clamp(0.5 - d, 0, 1)
        }
      c.putImageData(image, x0, y0)
    }
    s.awake = busy
  })

  const inset = dot * 2.9
  return (
    <div
      ref={box}
      onTransitionEnd={() => void (s.awake = true)}
      className={cn("relative max-w-none rounded-[1.4em] border border-foreground/20 bg-card text-foreground", className)}
      style={{ height: defaultHeight, width: defaultWidth ?? "100%" }}
    >
      {children}
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute max-w-none [transition:color_1ms]"
        style={{ width: dot * 18, height: dot * 18, right: inset - dot * 9, bottom: inset - dot * 9, color }}
      />
      <AnimatePresence>
        {held && words && (
          <motion.span
            initial={{ opacity: 0, scale: 0.8, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-none absolute rounded-full bg-foreground px-[.75em] py-[.45em] text-[.8em] leading-none font-medium whitespace-nowrap text-background tabular-nums"
            style={{ right: dot * 9, bottom: dot * 1.7 }}
          >
            {words}
          </motion.span>
        )}
      </AnimatePresence>
      <button
        type="button"
        aria-label={`${label}. Use the arrow keys`}
        onPointerDown={grab}
        onPointerMove={(e) => s.held && e.pointerId === s.pointer && Object.assign(s.hand, { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => e.pointerId === s.pointer && finish()}
        onPointerCancel={(e) => e.pointerId === s.pointer && finish()}
        onLostPointerCapture={(e) => e.pointerId === s.pointer && finish()}
        onPointerEnter={() => ((s.hover = true), (s.awake = true))}
        onPointerLeave={() => ((s.hover = false), (s.awake = true))}
        onKeyDown={onKeyDown}
        className={cn("absolute right-0 bottom-0 touch-none select-none rounded-[1.1em] outline-offset-[-.3em] outline-ring focus-visible:outline-2", axis === "both" ? "cursor-nwse-resize" : axis === "y" ? "cursor-ns-resize" : "cursor-ew-resize")}
        style={{ width: Math.max(40, dot * 6), height: Math.max(40, dot * 6) }}
      />
      <span role="status" className="sr-only">
        {!held && words}
      </span>
    </div>
  )
}
