"use client"

// Rebuilt from the standing calendar by Marcelo Design X (https://x.com/MarceloDesignX/status/2110741031285109012). Only the video was used.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type StandingCalendarDay = {
  /** ISO day, such as "2026-03-14". */
  date: string
  /** How much happened. Leave it out for a closed day. */
  value?: number
}
export type StandingCalendarStat = { label: string; value: string; note?: string; color?: string }
export type StandingCalendarView = "calendar" | "skyline" | "ranked"

export type StandingCalendarProps = {
  /** One entry per day, in order. */
  days: StandingCalendarDay[]
  /** What is counted, after the total: "guests seated". */
  unit?: string
  /** Flat, standing up, or standing up and sorted. Leave it out and the switch changes it. */
  view?: StandingCalendarView
  defaultView?: StandingCalendarView
  onViewChange?: (view: StandingCalendarView) => void
  /** Only this level stands, 0 (closed) to 4. Leave it out and the legend changes it. */
  level?: number | null
  onLevelChange?: (level: number | null) => void
  /** A row of figures under the total. */
  stats?: StandingCalendarStat[]
  /** Where the second, third and fourth level begin. */
  thresholds?: [number, number, number]
  /** Names of the closed days and the four levels. */
  levelLabels?: [string, string, string, string, string]
  /** Words on the switch. */
  viewLabels?: [string, string, string]
  /** Height of the tallest day, counted in squares. */
  height?: number
  /** How far the calendar turns when it stands up, in degrees. */
  turn?: number
  quietColor?: string
  steadyColor?: string
  busyColor?: string
  fullColor?: string
  className?: string
}

const VIEWS: StandingCalendarView[] = ["calendar", "skyline", "ranked"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const STAND = (28 * Math.PI) / 180 // how high the camera stays above the ground
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0)
/** Towards white above 0, towards black below. */
const shade = (c: number[], by: number) => `rgb(${c.map((v) => Math.round(by > 0 ? mix(v, 255, by) : v * (1 + by))).join(" ")})`
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`)

type Bar = { x: number; y: number; h: number; vx: number; vy: number; vh: number; tx: number; ty: number; th: number; wait: number; fade: number; dim: number }
type Label = { text: string; x: number; y: number }

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A year of days as a flat calendar that stands up into a skyline, and can sort itself from the biggest
 * day to the smallest. The legend is a filter: press a level and only those days stay standing.
 */
export function StandingCalendar({
  days,
  unit = "in total",
  view: viewProp,
  defaultView = "calendar",
  onViewChange,
  level: levelProp,
  onLevelChange,
  stats,
  thresholds = [80, 120, 170],
  levelLabels = ["Closed", "Quiet", "Steady", "Busy", "Full"],
  viewLabels = ["Calendar", "Skyline", "Ranked"],
  height = 9,
  turn = 26,
  quietColor = "#a9cdbd",
  steadyColor = "#5cb08c",
  busyColor = "#1c8a60",
  fullColor = "#d64f37",
  className,
}: StandingCalendarProps) {
  const reduce = useStill()
  const id = useId()
  const [ownView, setOwnView] = useState(defaultView)
  const [ownLevel, setOwnLevel] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const view = viewProp ?? ownView
  const level = levelProp !== undefined ? levelProp : ownLevel
  const canvas = useRef<HTMLCanvasElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const [t1, t2, t3] = thresholds

  const data = useMemo(() => {
    const shift = days.length ? (parse(days[0].date).getUTCDay() + 6) % 7 : 0
    const max = Math.max(1, ...days.map((d) => d.value ?? 0))
    const order = days.map((_, i) => i).sort((a, b) => (days[b].value ?? -1) - (days[a].value ?? -1) || a - b)
    const rank: number[] = []
    order.forEach((day, r) => (rank[day] = r))
    const levels = days.map(({ value: v }) => (v === undefined ? 0 : v < t1 ? 1 : v < t2 ? 2 : v < t3 ? 3 : 4))
    const months: { week: number; text: string }[] = []
    days.forEach((d, i) => {
      const date = parse(d.date)
      const week = Math.floor((i + shift) / 7)
      if ((i === 0 || date.getUTCDate() === 1) && (!months.length || week - months[months.length - 1].week > 1)) months.push({ week, text: MONTHS[date.getUTCMonth()] })
    })
    return { shift, max, rank, levels, months, weeks: Math.ceil((days.length + shift) / 7) }
  }, [days, t1, t2, t3])

  // The drawing loop reads this, so it never has to start over.
  const now = useRef({ view, level, active, data, height, turn, reduce, colors: [quietColor, steadyColor, busyColor, fullColor] })
  const world = useRef<{ bars: Bar[]; up: number; vUp: number; rows: number; quads: { i: number; at: number[][] }[]; wake: () => void; aim: () => void } | null>(null)
  useEffect(() => {
    const was = now.current
    now.current = { view, level, active, data, height, turn, reduce, colors: [quietColor, steadyColor, busyColor, fullColor] }
    if (was.view !== view || was.level !== level || was.data !== data || was.height !== height) world.current?.aim()
    world.current?.wake()
  })

  useEffect(() => {
    const el = canvas.current
    const c = el?.getContext("2d")
    if (!el || !c) return
    let frame = 0
    let last = 0
    let first = true
    const w = { bars: [] as Bar[], up: 0, vUp: 0, rows: 1, quads: [] as { i: number; at: number[][] }[], wake, aim }
    world.current = w

    /** Gives every day its place and height, a little later the further right it stands. */
    function aim() {
      const { view, level, data, height } = now.current
      const span = Math.ceil(data.weeks / w.rows)
      if (w.bars.length !== data.levels.length) w.bars = data.levels.map(() => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, tx: 0, ty: 0, th: 0, wait: 0, fade: 1, dim: 1 }))
      w.bars.forEach((b, i) => {
        const week = Math.floor((i + data.shift) / 7)
        const day = (i + data.shift) % 7
        const spot = view === "ranked" ? [Math.floor(data.rank[i] / 7), data.rank[i] % 7] : view === "skyline" ? [week, day] : [week % span, day + Math.floor(week / span) * 9]
        const out = level !== null && data.levels[i] !== level
        const share = (days[i]?.value ?? 0) / data.max
        ;[b.tx, b.ty] = spot
        b.th = view === "calendar" ? 0 : out || !data.levels[i] ? 0.04 : 0.35 + share ** 2.2 * (height - 0.35)
        b.dim = out ? 0.16 : 1
        b.wait = first || reduce ? 0 : view === "calendar" ? (week / data.weeks) * 0.12 : 0.1 + (spot[0] / data.weeks) * 0.4
        if (first) Object.assign(b, { x: b.tx, y: b.ty, h: b.th, fade: b.dim })
      })
      if (first) w.up = view === "calendar" ? 0 : 1
    }

    function draw(time: number) {
      frame = 0
      const s = now.current
      const dt = Math.min(0.034, last ? (time - last) / 1000 : 0.016)
      last = time
      const box = el!.getBoundingClientRect()
      const [W, H] = [el!.clientWidth, el!.clientHeight]
      const scale = Math.min(3, (window.devicePixelRatio || 1) * (W ? box.width / W : 1))
      if (!W || !H) return
      if (el!.width !== Math.round(W * scale) || el!.height !== Math.round(H * scale)) {
        el!.width = Math.round(W * scale)
        el!.height = Math.round(H * scale)
      }
      const rows = W < 520 ? 2 : 1
      if (first || rows !== w.rows) {
        w.rows = rows
        aim()
        first = false
      }

      let busy = false
      const spring = (at: number, v: number, to: number, k: number, d: number): [number, number] => {
        if (s.reduce) return [to, 0]
        const speed = v + ((to - at) * k - v * d) * dt
        const next = at + speed * dt
        if (Math.abs(to - next) < 0.002 && Math.abs(speed) < 0.01) return [to, 0]
        busy = true
        return [next, speed]
      }
      ;[w.up, w.vUp] = spring(w.up, w.vUp, s.view === "calendar" ? 0 : 1, 52, 13)
      for (const b of w.bars) {
        if (b.wait > 0) {
          b.wait -= dt
          busy = true
        } else {
          ;[b.x, b.vx] = spring(b.x, b.vx, b.tx, 74, 16)
          ;[b.y, b.vy] = spring(b.y, b.vy, b.ty, 74, 16)
          ;[b.h, b.vh] = spring(b.h, b.vh, b.th, 120, 15)
        }
        if (Math.abs(b.dim - b.fade) > 0.004) {
          b.fade = s.reduce ? b.dim : mix(b.fade, b.dim, 1 - Math.exp(-dt * 11))
          busy = true
        } else b.fade = b.dim
      }

      const up = clamp(w.up, 0, 1.04)
      const yaw = ((s.turn * Math.PI) / 180) * up
      const lift = mix(Math.PI / 2, STAND, up)
      const [cy, sy, se, ce] = [Math.cos(yaw), Math.sin(yaw), Math.sin(lift), Math.cos(lift)]
      const flat = (x: number, y: number, h = 0): [number, number] => [x * cy - y * sy, (x * sy + y * cy) * se - h * ce]
      const wide = mix(Math.ceil(s.data.weeks / w.rows), s.data.weeks, clamp(up))
      const deep = mix(7 + (w.rows - 1) * 9, 7, clamp(up))
      // Room for the words: above and left of the flat calendar, below the standing one
      const head = mix(1.5, 0, clamp(up * 1.4))
      const side = mix(2.4, 0.2, clamp(up * 1.4))
      const corners = [flat(-side, -head), flat(wide, -head), flat(-side, deep), flat(wide, deep), flat(0, 0, s.height * clamp(up)), flat(wide * 0.12, deep, s.height * clamp(up))]
      // The days themselves count too, while they are still on their way to a new place
      for (const b of w.bars) corners.push(flat(b.x, b.y), flat(b.x + 1, b.y), flat(b.x, b.y + 1), flat(b.x + 1, b.y + 1))
      const xs = corners.map((p) => p[0])
      const ys = corners.map((p) => p[1])
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      const edges = mix(8, 30, clamp(up)) // half a month name on both sides
      const style = getComputedStyle(el!)
      const letter = parseFloat(style.fontSize)
      const foot = letter * 1.5 * clamp(up)
      const u = Math.min((W - edges) / (x1 - x0), (H - 8 - foot) / (y1 - y0), 26)
      const ox = W / 2 - ((x0 + x1) / 2) * u
      const oy = (H - foot) / 2 - ((y0 + y1) / 2) * u
      const place = (x: number, y: number, h = 0): number[] => {
        const p = flat(x, y, h)
        return [ox + p[0] * u, oy + p[1] * u]
      }

      c!.setTransform(scale, 0, 0, scale, 0, 0)
      c!.clearRect(0, 0, W, H)
      const ink = style.color
      const face = (at: number[][], round: number) => {
        c!.beginPath()
        if (round < 0.4) at.forEach((p, i) => (i ? c!.lineTo(p[0], p[1]) : c!.moveTo(p[0], p[1])))
        else {
          c!.moveTo((at[3][0] + at[0][0]) / 2, (at[3][1] + at[0][1]) / 2)
          at.forEach((p, i) => c!.arcTo(p[0], p[1], (p[0] + at[(i + 1) % 4][0]) / 2, (p[1] + at[(i + 1) % 4][1]) / 2, round))
        }
        c!.closePath()
        c!.fill()
      }
      const gap = mix(0.1, 0.025, clamp(up))
      const round = 0.2 * u * (1 - clamp(up * 1.6))
      w.quads = []
      const order = w.bars.map((b, i) => ({ b, i, z: b.x * sy + b.y * cy })).sort((a, b) => a.z - b.z)
      const tones = s.colors.map((color) => [0.16, 0, -0.2].map((by) => shade(rgb(color), by)))
      const lit = s.colors.map((color) => [0.42, 0.24, 0.02].map((by) => shade(rgb(color), by)))
      for (const { b, i } of order) {
        const l = s.data.levels[i]
        const h = Math.max(0, b.h)
        const [ax, bx, ay, by] = [b.x + gap, b.x + 1 - gap, b.y + gap, b.y + 1 - gap]
        const top = [place(ax, ay, h), place(bx, ay, h), place(bx, by, h), place(ax, by, h)]
        const low = [place(bx, ay), place(bx, by), place(ax, by)]
        const tone = l ? (s.active === i ? lit : tones)[l - 1] : [ink, ink, ink]
        const alpha = l ? b.fade : (s.active === i ? 0.24 : 0.075) * (b.fade < 0.5 ? 0.6 : 1)
        c!.globalAlpha = alpha
        if (h * ce * u > 0.3) {
          c!.fillStyle = tone[1]
          face([top[3], top[2], low[1], low[2]], 0)
          c!.fillStyle = tone[2]
          face([top[2], top[1], low[0], low[1]], 0)
        }
        // The faces read best when only the flat calendar uses the plain colour
        c!.fillStyle = l && up < 0.5 && s.active !== i ? tones[l - 1][1] : tone[0]
        face(top, round)
        w.quads.push({ i, at: [top[0], top[1], low[0], low[1], low[2], top[3]] })
      }

      c!.fillStyle = ink
      c!.textBaseline = "middle"
      const size = clamp(u * 0.9, letter * 0.8, letter * 0.95)
      c!.font = `500 ${size}px ${style.fontFamily}`
      const words = (labels: Label[], alpha: number, align: CanvasTextAlign) => {
        if (alpha <= 0) return
        c!.globalAlpha = alpha * 0.55
        c!.textAlign = align
        for (const l of labels) c!.fillText(l.text, l.x, l.y)
      }
      const lay = clamp(1 - up * 3.5)
      // The names under the skyline wait until the days stand above them
      const far = Math.max(0, ...w.bars.map((b) => Math.abs(b.tx - b.x)))
      const stand = clamp((up - 0.75) * 4) * clamp(1.4 - far * 0.4)
      const span = Math.ceil(s.data.weeks / w.rows)
      const above = s.data.months.map((m) => ({ text: m.text, at: place(m.week % span, Math.floor(m.week / span) * 9, 0) }))
      words(above.map((m) => ({ text: m.text, x: m.at[0] + 1, y: m.at[1] - size * 0.85 })), lay, "left")
      words([0, 2, 4].flatMap((d) => Array.from({ length: w.rows }, (_, r) => ({ text: WEEK[d], x: place(0, 0)[0] - 7, y: place(0, d + 0.5 + r * 9)[1] }))), lay, "right")
      const below = s.view === "ranked" ? Array.from({ length: Math.floor(s.data.levels.length / 100) + 1 }, (_, n) => ({ week: (n * 100) / 7, text: n ? `${n * 100}` : "1st" })) : s.data.months
      let edge = -99
      const front: Label[] = []
      for (const m of below) {
        const p = place(m.week + 0.5, 7)
        const half = c!.measureText(m.text).width / 2
        if (p[0] - half < edge + 5) continue
        edge = p[0] + half
        front.push({ text: m.text, x: p[0] - u * 0.25, y: p[1] + size * 1.05 })
      }
      words(front, stand, "center")
      c!.globalAlpha = 1

      const bubble = tip.current
      const held = s.active === null ? null : w.bars[s.active]
      if (bubble && held) {
        const p = place(held.x + 0.5, held.y + 0.5, Math.max(0, held.h))
        const half = bubble.offsetWidth / 2
        bubble.style.transform = `translate(${clamp(p[0], half, Math.max(half, W - half)) - half}px, ${Math.max(p[1] - bubble.offsetHeight - 10, -bubble.offsetHeight * 0.4)}px)`
      }
      if (busy) wake()
      else last = 0
    }
    function wake() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    const watch = new ResizeObserver(wake)
    watch.observe(el)
    el.addEventListener("transitionend", wake)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      el.removeEventListener("transitionend", wake)
      world.current = null
    }
  }, [days, reduce])

  const show = (next: StandingCalendarView) => {
    setOwnView(next)
    if (next !== view) onViewChange?.(next)
  }
  const pick = (next: number | null) => {
    setOwnLevel(next)
    onLevelChange?.(next)
  }
  const find = (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * e.currentTarget.clientWidth
    const y = ((e.clientY - box.top) / box.height) * e.currentTarget.clientHeight
    const quads = world.current?.quads ?? []
    for (let q = quads.length - 1; q >= 0; q--) {
      const { i, at } = quads[q]
      let inside = false
      for (let a = 0, b = at.length - 1; a < at.length; b = a++) if (at[a][1] > y !== at[b][1] > y && x < ((at[b][0] - at[a][0]) * (y - at[a][1])) / (at[b][1] - at[a][1]) + at[a][0]) inside = !inside
      if (inside) return setActive(i)
    }
    setActive(null)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return active !== null ? setActive(null) : pick(null)
    const by = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!by || !days.length) return
    e.preventDefault()
    if (view !== "ranked") return setActive(active === null ? 0 : clamp(active + by, 0, days.length - 1))
    const at = active === null ? 0 : clamp(data.rank[active] + by, 0, days.length - 1)
    setActive(data.rank.indexOf(at))
  }

  const within = days.filter((_, i) => level === null || data.levels[i] === level)
  const total = within.reduce((sum, d) => sum + (d.value ?? 0), 0)
  const day = active === null ? null : days[active]
  const text = (d: StandingCalendarDay) => {
    const date = parse(d.date)
    return `${WEEK[(date.getUTCDay() + 6) % 7]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`
  }
  const chips = [null, quietColor, steadyColor, busyColor, fullColor]
  const swap = (key: string, children: ReactNode) => (
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span key={key} initial={reduce ? false : { opacity: 0, y: "0.3em", filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.28, ease: "easeOut" }} className="inline-block">
        {children}
      </motion.span>
    </AnimatePresence>
  )
  return (
    <div className={cn("flex w-full flex-col text-[14px] leading-tight text-foreground", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="flex items-baseline gap-[.6em] whitespace-nowrap">
          <span className="text-[2.1em] font-semibold tracking-[-.035em] tabular-nums">{swap(`${level}`, total.toLocaleString("en-US"))}</span>
          <span className="text-muted-foreground">{level === null ? unit : `on ${within.length} ${levelLabels[level].toLowerCase()} days`}</span>
        </p>
        <div role="group" aria-label="View" className="flex rounded-full bg-muted p-[.25em]">
          {VIEWS.map((v, i) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === view}
              onClick={() => show(v)}
              className={cn("relative h-[2.3em] cursor-pointer touch-manipulation rounded-full px-[1.05em] font-medium outline-offset-2 outline-ring transition-colors focus-visible:outline-2", v === view ? "text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {v === view && <motion.span layoutId={`${id}thumb`} className="absolute inset-0 rounded-full bg-foreground" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{viewLabels[i]}</span>
            </button>
          ))}
        </div>
      </div>
      {!!stats?.length && (
        <dl className="mt-[1.2em] hidden grid-cols-2 border-y border-border min-[640px]:grid-cols-4 [@media(min-height:520px)]:grid">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("flex flex-col gap-[.25em] py-[.85em] pr-[1em]", i % 2 && "border-l border-border pl-[1.2em]", i % 4 === 2 && "min-[640px]:border-l min-[640px]:pl-[1.2em]", i > 1 && "max-[639px]:border-t max-[639px]:border-border")}>
              <dt className="text-[.86em] text-muted-foreground">{s.label}</dt>
              <dd className="text-[1.35em] font-semibold tracking-[-.02em] tabular-nums" style={{ color: s.color }}>
                {s.value}
              </dd>
              {s.note && <dd className="text-[.86em] text-muted-foreground">{s.note}</dd>}
            </div>
          ))}
        </dl>
      )}
      <div
        tabIndex={0}
        role="group"
        aria-label="Days. Use the arrow keys to walk through them"
        className="relative my-[.8em] min-h-[9em] flex-1 touch-manipulation rounded-lg outline-offset-4 outline-ring select-none focus-visible:outline-2"
        onPointerMove={find}
        onPointerDown={find}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full text-foreground [transition:color_1ms]" />
        <div ref={tip} className={cn("pointer-events-none absolute top-0 left-0 rounded-[.6em] bg-foreground px-[.75em] py-[.45em] text-[.92em] whitespace-nowrap text-background shadow-lg transition-opacity duration-150", !day && "opacity-0")}>
          {day && (
            <>
              <span className="font-semibold tabular-nums">{day.value ?? levelLabels[0]}</span>
              <span className="opacity-65">
                {" "}
                {text(day)}
                {view === "ranked" && day.value !== undefined && `, no. ${data.rank[active!] + 1}`}
              </span>
            </>
          )}
        </div>
        <span role="status" className="sr-only">
          {day && `${text(day)}: ${day.value ?? levelLabels[0]}`}
        </span>
      </div>
      <div role="group" aria-label="Show one level" className="flex flex-wrap gap-[.5em] max-[480px]:gap-[.3em]">
        {levelLabels.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={level === i}
            onClick={() => pick(level === i ? null : i)}
            className={cn(
              "flex h-[2.3em] cursor-pointer touch-manipulation items-center gap-[.5em] rounded-full border px-[.8em] text-[.92em] whitespace-nowrap max-[480px]:gap-[.4em] max-[480px]:px-[.45em] outline-offset-2 outline-ring transition-[opacity,border-color,background-color] focus-visible:outline-2",
              level === i ? "border-foreground bg-muted" : "border-border hover:bg-muted",
              level !== null && level !== i && "opacity-50 hover:opacity-100",
            )}
          >
            <span className={cn("size-[.7em] rounded-[.2em]", !i && "bg-foreground/15")} style={i ? { background: chips[i]! } : undefined} />
            {name}
            <span className="text-muted-foreground tabular-nums max-[640px]:hidden">{!i ? "" : i === 1 ? `under ${t1}` : i === 4 ? `${t3}+` : `${thresholds[i - 2]}–${thresholds[i - 1] - 1}`}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
