"use client"

// Rebuilt from Sand Timeout by DesignBookmark (https://designbookmark.com/motion/sand-timeout).
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"

export type SandTimeoutProps = {
  /** The question that crumbles. It shrinks to fit one line, so keep it short. */
  text?: string
  /** Seconds until the session ends. */
  duration?: number
  /** Hold the clock and the sand, for example while an upload runs. */
  paused?: boolean
  /** Called when the button is pressed. `expired` is true when the time had already run out. */
  onStay?: (expired: boolean) => void
  /** Called once when the time runs out, also in a background tab. */
  onTimeout?: () => void
  /** Accessible name of the button while the clock runs. */
  stayLabel?: string
  /** Accessible name of the button after the time ran out. */
  expiredLabel?: string
  /** Letters and sand. Defaults to the theme's foreground. */
  color?: string
  /** Card behind them. Defaults to the theme's muted surface. */
  surfaceColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** hx, hy: its place in the letter. x, y: its cell in the pile. px, py: where it is while it climbs home. */
type Grain = {
  hx: number
  hy: number
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  state: "home" | "sand" | "climb"
  shade: number
  order: number
  /** Second its climb starts. */
  at: number
  fall: number
  rest: number
}

type World = {
  width: number
  height: number
  dpr: number
  cols: number
  rows: number
  /** 1 where a grain of sand is. */
  grid: Uint8Array
  /** In the order they fall. */
  grains: Grain[]
  /** The whole text, and the same text with the fallen grains cut out. */
  whole: HTMLCanvasElement
  left: HTMLCanvasElement
  fontSize: number
  text: string
  color: string
}

const CELL = 2 // px, size of a grain
const HEIGHT = 128
const TICK = 1 / 120 // seconds between two steps of the sand
const CLIMB = [170, 22] as const // each grain's spring home
const SHADES = [1, 0.78, 0.56]
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

const canvas = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height })
const font = (size: number, family: string) => `600 ${size}px ${family}`

function drawText(w: World, family: string) {
  const g = w.whole.getContext("2d", { willReadFrequently: true })!
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, w.whole.width, w.whole.height)
  g.setTransform(w.dpr, 0, 0, w.dpr, 0, 0)
  g.font = font(w.fontSize, family)
  g.letterSpacing = "-0.5px"
  g.fillStyle = w.color
  g.fillText(w.text, 0, Math.round(w.fontSize * 0.92) + 2)
  return g
}

/** Copy one grain's cell of the text back in, or cut it out. */
function patch(w: World, q: Grain, show: boolean) {
  const s = CELL * w.dpr
  const g = w.left.getContext("2d")!
  g.clearRect(q.hx * s, q.hy * s, s, s)
  if (show) g.drawImage(w.whole, q.hx * s, q.hy * s, s, s, q.hx * s, q.hy * s, s, s)
}

function repaint(w: World, family: string) {
  drawText(w, family)
  const g = w.left.getContext("2d")!
  g.clearRect(0, 0, w.left.width, w.left.height)
  g.drawImage(w.whole, 0, 0)
  for (const q of w.grains) if (q.state !== "home") patch(w, q, false)
}

/** Draw the text and cut it into grains. */
function build(el: HTMLCanvasElement, text: string): World | null {
  const width = el.clientWidth
  const height = el.clientHeight
  if (!width) return null
  const { color, fontFamily } = getComputedStyle(el)
  const dpr = clamp(Math.round(devicePixelRatio || 1), 1, 2)
  el.width = width * dpr
  el.height = height * dpr
  const cols = Math.floor(width / CELL)
  const rows = Math.floor(height / CELL)
  const w: World = {
    width,
    height,
    dpr,
    cols,
    rows,
    grid: new Uint8Array(cols * rows),
    grains: [],
    whole: canvas(el.width, el.height),
    left: canvas(el.width, el.height),
    fontSize: 44,
    text,
    color,
  }
  const measure = w.whole.getContext("2d", { willReadFrequently: true })!
  measure.font = font(w.fontSize, fontFamily)
  while (measure.measureText(text).width > width - 4 && w.fontSize > 14) measure.font = font(--w.fontSize, fontFamily)
  const { data } = drawText(w, fontFamily).getImageData(0, 0, el.width, el.height)
  const s = CELL * dpr
  const inked = (cx: number, cy: number) => {
    for (let y = cy * s; y < cy * s + s; y++)
      for (let x = cx * s; x < cx * s + s; x++) if (data[(y * el.width + x) * 4 + 3] > 24) return true
    return false
  }
  // The top crumbles first, but loosely, so the letters break up instead of being sliced.
  const keyed: { q: Grain; key: number }[] = []
  for (let hy = 0; hy < rows; hy++)
    for (let hx = 0; hx < cols; hx++) {
      if (!inked(hx, hy)) continue
      const shade = Math.random() < 0.55 ? 0 : Math.random() < 0.75 ? 1 : 2
      keyed.push({
        q: { hx, hy, x: hx, y: hy, px: 0, py: 0, vx: 0, vy: 0, state: "home", shade, order: 0, at: 0, fall: 0, rest: 0 },
        key: hy + Math.random() * 17,
      })
    }
  w.grains = keyed.sort((a, b) => a.key - b.key).map(({ q }, order) => Object.assign(q, { order }))
  repaint(w, fontFamily)
  return w
}

/** One step of falling sand: straight down, else down a side, else stay. Returns whether anything moved. */
function fall(w: World) {
  const free = (x: number, y: number) => x >= 0 && x < w.cols && y < w.rows && !w.grid[y * w.cols + x]
  let moved = false
  for (const q of w.grains.filter((q) => q.state === "sand").sort((a, b) => b.y - a.y)) {
    q.fall = Math.min(q.fall + 0.09, 3)
    q.rest += q.fall
    let steps = 1 + Math.floor(q.rest)
    q.rest %= 1
    while (steps--) {
      const side = Math.random() < 0.5 ? -1 : 1
      const x = [q.x, q.x + side, q.x - side].find((x) => free(x, q.y + 1))
      if (x === undefined) {
        q.fall = q.rest = 0
        break
      }
      w.grid[q.y * w.cols + q.x] = 0
      q.x = x
      q.y++
      w.grid[q.y * w.cols + q.x] = 1
      moved = true
    }
  }
  return moved
}

/**
 * A session timeout whose question crumbles into sand as the time runs out.
 * The button pours every grain back into its own place and starts the clock again.
 */
export function SandTimeout({
  text = "Still there?",
  duration = 15,
  paused = false,
  onStay,
  onTimeout,
  stayLabel = "Stay signed in",
  expiredLabel = "Sign in again",
  color,
  surfaceColor,
  className,
}: SandTimeoutProps) {
  const reduce = useReducedMotion()
  const [expired, setExpired] = useState(false)
  const view = useRef<HTMLCanvasElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const icon = useRef<SVGSVGElement>(null)
  const timeNew = useRef<HTMLSpanElement>(null)
  const timeOld = useRef<HTMLSpanElement>(null)

  const world = useRef<World | null>(null)
  const phase = useRef<"run" | "out" | "pour">("run")
  const released = useRef(0)
  const still = useRef(false) // everything fell and nothing moves any more
  const started = useRef(0) // performance.now() when the clock last started
  const held = useRef<number | null>(null) // when it was paused
  const alarm = useRef<ReturnType<typeof setTimeout>>(undefined)
  const time = useRef({ sand: 0, tick: 0, look: 0 }) // seconds of sand, and what is left of a step
  const shown = useRef("")
  const rollFrom = useRef(1) // 1: the new time rises, -1: it drops in
  const springs = useRef({
    press: spring(1, 600, 24),
    turn: spring(0, 46, 12), // the arrow turns for about as long as the sand climbs
    roll: spring(1, 420, 32),
  })
  const latest = useRef({ onTimeout, duration, paused })
  useLayoutEffect(() => {
    latest.current = { onTimeout, duration, paused }
  })

  const engine = useRef({
    elapsed: () => ((held.current ?? performance.now()) - started.current) / 1000,
    setTime(next: string, from: 1 | -1) {
      if (next === shown.current || !timeNew.current || !timeOld.current) return
      timeOld.current.textContent = shown.current
      timeNew.current.textContent = shown.current = next
      rollFrom.current = from
      const { roll } = springs.current
      roll.x = roll.v = 0
      roll.to = 1
    },
    /** The real deadline is a timer, so it also fires while the tab is in the background. */
    arm() {
      clearTimeout(alarm.current)
      if (phase.current !== "run" || held.current !== null) return
      alarm.current = setTimeout(
        () => {
          phase.current = "out"
          setExpired(true)
          this.setTime(clock(0), 1)
          latest.current.onTimeout?.()
        },
        Math.max(0, latest.current.duration - this.elapsed()) * 1000,
      )
    },
    start() {
      const now = performance.now()
      started.current = now
      held.current = latest.current.paused ? now : null
      released.current = 0
      phase.current = "run"
      still.current = false
      this.arm()
    },
    /** Every grain is home: the next round starts. */
    land() {
      const w = world.current
      if (w) {
        for (const q of w.grains) q.state = "home"
        w.grid.fill(0)
        const g = w.left.getContext("2d")!
        g.clearRect(0, 0, w.left.width, w.left.height)
        g.drawImage(w.whole, 0, 0)
      }
      this.start()
    },
  })

  // A new duration starts a new round.
  useEffect(() => {
    const e = engine.current
    e.setTime(clock(duration), -1)
    setExpired(false)
    e.land()
    return () => clearTimeout(alarm.current)
  }, [duration])

  useEffect(() => {
    const now = performance.now()
    if (paused) held.current ??= now
    else if (held.current !== null) {
      started.current += now - held.current
      held.current = null
    }
    engine.current.arm()
  }, [paused])

  // Cut the text again when it, its width or its font changes. The clock keeps going.
  useEffect(() => {
    const el = view.current
    if (!el) return
    let alive = true
    const rebuild = () => {
      if (!alive) return
      const next = build(el, text)
      if (!next) return
      world.current = next
      released.current = 0
      still.current = false
      if (phase.current === "pour") engine.current.start()
    }
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== world.current?.width || el.clientHeight !== world.current.height) rebuild()
    })
    ro.observe(el)
    rebuild()
    const { fontFamily } = getComputedStyle(el)
    if (!document.fonts.check(font(44, fontFamily))) document.fonts.load(font(44, fontFamily)).then(rebuild, () => {})
    // A climb cannot finish in a hidden tab, and the clock must not wait for it.
    const hidden = () => document.hidden && phase.current === "pour" && engine.current.land()
    document.addEventListener("visibilitychange", hidden)
    return () => {
      alive = false
      ro.disconnect()
      document.removeEventListener("visibilitychange", hidden)
    }
  }, [text])

  const pour = () => {
    const w = world.current
    if (phase.current === "pour" || !w) return
    const { press, turn } = springs.current
    if (press.x > 0.985) press.v -= 2.4 // a key press dips the button too
    turn.to -= 360
    clearTimeout(alarm.current)
    const wasOut = phase.current === "out"
    phase.current = "pour"
    still.current = false
    // Last to fall goes home first.
    const sand = w.grains.filter((q) => q.state === "sand").sort((a, b) => b.order - a.order)
    sand.forEach((q, i) => {
      q.state = "climb"
      q.px = q.x * CELL
      q.py = q.y * CELL
      q.vx = (Math.random() - 0.5) * 70
      q.vy = -(150 + Math.random() * 170)
      q.at = time.current.sand + (i / sand.length) * 0.5
    })
    w.grid.fill(0)
    setExpired(false)
    engine.current.setTime(clock(duration), -1)
    onStay?.(wasOut)
  }

  useAnimationFrame((_, delta) => {
    const w = world.current
    const el = view.current
    const e = engine.current
    if (!w || !el || !button.current || !icon.current || !timeNew.current || !timeOld.current) return
    const dt = Math.min(delta / 1000, 1 / 30)
    const s = springs.current
    for (const o of Object.values(s)) {
      if (reduce) {
        o.x = o.to
        o.v = 0
        continue
      }
      for (let i = 0; i < 4; i++) {
        o.v += ((o.k * (o.to - o.x) - o.c * o.v) * dt) / 4
        o.x += (o.v * dt) / 4
      }
    }
    button.current.style.transform = `scale(${s.press.x})`
    icon.current.style.transform = `rotate(${s.turn.x}deg)`
    const p = clamp(s.roll.x, 0, 1)
    const from = 9 * rollFrom.current
    const line = (el: HTMLElement, y: number, opacity: number) => {
      el.style.transform = `translateY(${y}px)`
      el.style.opacity = String(opacity)
      el.style.filter = opacity < 1 ? `blur(${(1 - opacity) * 1.5}px)` : ""
    }
    line(timeNew.current, (1 - p) * from, p)
    line(timeOld.current, -p * from, 1 - p)

    // A theme switch repaints the letters in place, so the sand keeps falling where it was.
    const t = time.current
    if ((t.look += dt) > 0.25) {
      t.look = 0
      const { color, fontFamily } = getComputedStyle(el)
      if (color !== w.color) {
        w.color = color
        repaint(w, fontFamily)
        still.current = false
      }
    }
    if (still.current) return
    const frozen = phase.current !== "pour" && held.current !== null
    if (!frozen) t.sand += dt

    // Let go of as many grains as the clock says.
    if (phase.current !== "pour") {
      const share = phase.current === "out" ? 1 : clamp(e.elapsed() / duration, 0, 1)
      const due = Math.floor(w.grains.length * share)
      const drop = () => {
        while (released.current < due) {
          const q = w.grains[released.current]
          if (w.grid[q.hy * w.cols + q.hx]) return // a falling grain is passing, wait
          Object.assign(q, { state: "sand", x: q.hx, y: q.hy, fall: 0, rest: 0 })
          if (!reduce) w.grid[q.hy * w.cols + q.hx] = 1
          patch(w, q, false)
          released.current++
        }
        // Edges too faint to be a grain go with the last one.
        if (released.current === w.grains.length) w.left.getContext("2d")!.clearRect(0, 0, w.left.width, w.left.height)
      }
      let moved = false
      if (reduce) drop()
      else if (!frozen)
        for (t.tick += dt; t.tick > TICK; t.tick -= TICK) {
          drop()
          moved = fall(w) || moved
        }
      if (phase.current === "run") e.setTime(clock(Math.max(0, Math.ceil(duration - e.elapsed()))), 1)
      else if (released.current === w.grains.length && !moved) still.current = true
    } else {
      let flying = reduce ? 0 : w.grains.length
      for (const q of w.grains) {
        if (q.state !== "climb") {
          flying--
          continue
        }
        if (t.sand < q.at) continue
        const x = q.hx * CELL - q.px
        const y = q.hy * CELL - q.py
        q.vx += (CLIMB[0] * x - CLIMB[1] * q.vx) * dt
        q.vy += (CLIMB[0] * y - CLIMB[1] * q.vy) * dt
        q.px += q.vx * dt
        q.py += q.vy * dt
        if (Math.abs(x) < 0.8 && Math.abs(y) < 0.8 && Math.hypot(q.vx, q.vy) < 45) {
          q.state = "home"
          patch(w, q, true)
        }
      }
      if (flying <= 0) e.land()
    }

    const g = el.getContext("2d")!
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.clearRect(0, 0, el.width, el.height)
    g.drawImage(w.left, 0, 0)
    if (reduce) return // the letters thin out in place, nothing falls
    g.setTransform(w.dpr, 0, 0, w.dpr, 0, 0)
    g.fillStyle = w.color
    SHADES.forEach((alpha, shade) => {
      g.globalAlpha = alpha
      for (const q of w.grains) {
        if (q.shade !== shade || q.state === "home") continue
        if (q.state === "sand") g.fillRect(q.x * CELL, q.y * CELL, CELL, CELL)
        else g.fillRect(q.px, q.py, CELL, CELL)
      }
    })
  })

  const press = (to: number) => () => {
    springs.current.press.to = to
  }

  return (
    <div className={cn("w-full max-w-[320px] rounded-[24px] bg-muted p-5 pb-4 text-foreground select-none", className)} style={{ backgroundColor: surfaceColor }}>
      <canvas ref={view} role="img" aria-label={text} className="block w-full font-semibold" style={{ height: HEIGHT, color }} />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span role="timer" className="relative h-5 w-12 shrink-0 text-sm leading-5 whitespace-nowrap text-muted-foreground tabular-nums">
          <span ref={timeNew} className="absolute top-0 left-0" />
          <span ref={timeOld} aria-hidden className="absolute top-0 left-0" />
        </span>
        <button
          ref={button}
          type="button"
          aria-label={expired ? expiredLabel : stayLabel}
          onClick={pour}
          onPointerDown={press(0.93)}
          onPointerUp={press(1)}
          onPointerLeave={press(1)}
          onPointerCancel={press(1)}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground/[.09] outline-offset-[3px] outline-foreground [-webkit-tap-highlight-color:transparent] focus-visible:outline-2"
        >
          <RotateCcw ref={icon} aria-hidden className="size-[18px]" />
        </button>
      </div>
      <span role="status" className="sr-only">
        {expired ? expiredLabel : ""}
      </span>
    </div>
  )
}
