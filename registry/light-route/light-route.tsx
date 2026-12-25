"use client"

// Rebuilt from a 3D ride summary by Kris Puckett (https://www.spottedinprod.com/kris-p). Only the video was used.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { Pause, Play } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type RouteMetric = {
  label: string
  unit?: string
  /** What was measured along the way, evenly spread from start to end. */
  values: number[]
  /** Light where the value is high. */
  color: string
  /** Light where the value is low. Leave it out for a darker `color`. */
  lowColor?: string
  /** Digits after the point. */
  digits?: number
}
export type RouteMoment = {
  /** Where it happened, from 0 at the start to 1 at the end. */
  at: number
  title: string
  detail?: string
  icon?: ReactNode
  color: string
}

export type LightRouteProps = {
  /** The way, as points across, along and up. Any units: it is fitted to the stage. */
  route: [x: number, y: number, height: number][]
  /** What the light can show. The first one is on show at the start. */
  metrics: RouteMetric[]
  /** Things that happened on the way. Each one appears when the light gets there. */
  moments?: RouteMoment[]
  /** Name for screen readers. */
  label?: string
  /** Called with the place on the way, 0 to 1. */
  onScrub?: (at: number) => void
  /** How high the hills are, 0 to 2. */
  climb?: number
  /** How far the light falls under the line, 0 to 2. */
  fall?: number
  /** Seconds to draw the whole way. */
  duration?: number
  /** Degrees it turns by itself each second. */
  spin?: number
  /** The line, and what is hottest. White on dark, the text colour on light by default. */
  lineColor?: string
  className?: string
}

const N = 240
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r, gr, b]
}

/** The value at a share of a list, between its two neighbours. */
function read(list: number[], at: number) {
  const x = clamp(at) * (list.length - 1)
  const i = Math.min(list.length - 2, Math.floor(x))
  return list.length < 2 ? (list[0] ?? 0) : lerp(list[i], list[i + 1], x - i)
}

/** A smooth line through all points, cut into equal steps and centred on zero. */
function trace(route: [number, number, number][]) {
  const at = (i: number) => route[clamp(i, 0, route.length - 1)]
  const fine: [number, number, number][] = []
  for (let i = 0; i < route.length - 1; i++)
    for (let k = 0; k < 24; k++) {
      const t = k / 24
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      fine.push([0, 1, 2].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)) as [number, number, number])
    }
  fine.push(route[route.length - 1])
  const way = [0]
  for (let i = 1; i < fine.length; i++) way.push(way[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
  const total = way[way.length - 1] || 1
  const range = (n: number) => [Math.min(...fine.map((p) => p[n])), Math.max(...fine.map((p) => p[n]))]
  const [[x0, x1], [y0, y1], [z0, z1]] = [range(0), range(1), range(2)]
  const size = Math.max(x1 - x0, y1 - y0) / 2 || 1
  let j = 0
  return Array.from({ length: N + 1 }, (_, i) => {
    const goal = (i / N) * total
    while (j < way.length - 2 && way[j + 1] < goal) j++
    const t = clamp((goal - way[j]) / (way[j + 1] - way[j] || 1))
    const p = [0, 1, 2].map((n) => lerp(fine[j][n], fine[j + 1][n], t))
    return [(p[0] - (x0 + x1) / 2) / size, (p[1] - (y0 + y1) / 2) / size, (p[2] - z0) / (z1 - z0 || 1)] as const
  })
}

/**
 * A ride as a ribbon of light in the dark. The line draws itself, light falls from it like a curtain and shows
 * what was measured, and the moments of the day hang above it. Drag to turn it, scrub to travel.
 */
export function LightRoute({
  route,
  metrics,
  moments = [],
  label = "Route",
  onScrub,
  climb = 1,
  fall = 1,
  duration = 3.2,
  spin = 3,
  lineColor,
  className,
}: LightRouteProps) {
  const still = useStill()
  const points = useMemo(() => trace(route), [route])
  const [metric, setMetric] = useState(0)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pills = useRef<(HTMLButtonElement | null)[]>([])
  const s = useRef({ at: 0, goal: 0, yaw: -0.5, pitch: 0.62, vy: 0, vp: 0, drag: null as null | { id: number; x: number; y: number; time: number }, tint: [] as number[][], lifts: [] as { x: number; y: number }[], seen: false, hold: false })
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ points, metric, metrics, moments, climb, fall, duration, spin, lineColor, still, playing, onScrub })
  useEffect(() => {
    latest.current = { points, metric, metrics, moments, climb, fall, duration, spin, lineColor, still, playing, onScrub }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const box = root.current!
    const g = el.getContext("2d")!
    const soft = document.createElement("canvas")
    const c = soft.getContext("2d")!
    let frame = 0
    let last = 0
    let [w, h, em, dpr] = [1, 1, 14, 1]
    let area = { x: 0, y: 0, w: 1, h: 1 }
    const draw = (now: number) => {
      const o = latest.current
      const m = s.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      if (o.playing) {
        m.goal = o.still ? 1 : Math.min(1, m.goal + dt / o.duration)
        if (m.goal >= 1) setPlaying(false)
      }
      const near = o.still ? 1 : 1 - Math.exp(-dt * 14)
      m.at = Math.abs(m.goal - m.at) < 0.0004 ? m.goal : lerp(m.at, m.goal, near)
      if (!m.drag) {
        m.yaw += (m.vy + (o.still || m.hold ? 0 : (o.spin * Math.PI) / 180)) * dt
        m.pitch = lerp(clamp(m.pitch + m.vp * dt, 0.16, 1.35), m.pitch, 0)
        const slow = Math.exp(-dt * 2.6)
        m.vy *= slow
        m.vp *= slow
      }
      const css = getComputedStyle(box)
      const ink = rgb(css.color)
      const night = ink[0] + ink[1] + ink[2] > 380
      const line = o.lineColor ? rgb(o.lineColor) : ink

      // Project. The stage looks down on the ride from a fair distance.
      const [sy, cy, sp, cp] = [Math.sin(m.yaw), Math.cos(m.yaw), Math.sin(m.pitch), Math.cos(m.pitch)]
      const size = Math.min(area.w * 0.45, area.h * 0.58)
      const place = (x: number, y: number, z: number): [number, number, number] => {
        const a = x * cy - y * sy
        const b = x * sy + y * cy
        const k = 4.4 / (4.4 + b * cp)
        return [area.x + area.w / 2 + a * size * k, area.y + area.h * 0.53 + (b * sp - (z - 0.28) * cp) * size * k, k]
      }
      const high = 0.62 * o.climb
      const deep = 0.62 * o.fall
      const end = m.at * N
      const top: [number, number, number][] = []
      const low: [number, number, number][] = []
      for (let i = 0; i <= Math.ceil(end); i++) {
        const p = o.points[Math.min(N, i)]
        const q = i > end ? o.points[Math.max(0, i - 1)] : p
        const t = i > end ? end - (i - 1) : 0
        const [x, y, z] = i > end ? [lerp(q[0], p[0], t), lerp(q[1], p[1], t), lerp(q[2], p[2], t)] : p
        top.push(place(x, y, z * high))
        low.push(place(x, y, z * high - deep))
      }

      // Curtains, small and additive. Scaling the picture up again is what makes them soft.
      const k = 0.3
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, soft.width, soft.height)
      c.setTransform(k, 0, 0, k, 0, 0)
      c.globalCompositeOperation = night ? "lighter" : "source-over"
      const chart = o.metrics[o.metric]
      const hot = chart ? rgb(chart.color) : line
      const cold = chart?.lowColor ? rgb(chart.lowColor) : hot.map((v) => v * (night ? 0.3 : 0.85))
      const [lo, hi] = chart ? [Math.min(...chart.values), Math.max(...chart.values)] : [0, 1]
      for (let i = 0; i < top.length - 1; i++) {
        const v = chart ? (read(chart.values, i / N) - lo) / (hi - lo || 1) : 0.5
        const goal = [0, 1, 2].map((n) => lerp(cold[n], hot[n], v)).concat(0.22 + 0.78 * v ** 1.4)
        const have = (m.tint[i] ??= goal.slice())
        for (let n = 0; n < 4; n++) have[n] = o.still ? goal[n] : lerp(have[n], goal[n], 1 - Math.exp(-dt * 7))
        const [a, b, d, e] = [top[i], top[i + 1], low[i + 1], low[i]]
        const fade = c.createLinearGradient(0, (a[1] + b[1]) / 2, 0, Math.max((d[1] + e[1]) / 2, (a[1] + b[1]) / 2 + 1))
        const paint = (alpha: number) => `rgb(${have[0]} ${have[1]} ${have[2]} / ${alpha})`
        const power = have[3] * (night ? 1 : 0.95) * clamp((a[2] - 0.62) * 1.6, 0.35, 1)
        fade.addColorStop(0, paint(power))
        fade.addColorStop(0.4, paint(power * 0.62))
        fade.addColorStop(1, paint(0))
        c.fillStyle = fade
        c.beginPath()
        c.moveTo(a[0], a[1])
        c.lineTo(b[0], b[1])
        c.lineTo(d[0], d[1])
        c.lineTo(e[0], e[1])
        c.fill()
      }
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, el.width, el.height)
      g.imageSmoothingQuality = "high"
      g.globalCompositeOperation = "source-over"
      g.filter = `blur(${2.2 * dpr}px)`
      g.drawImage(soft, 0, 0, el.width, el.height)
      g.filter = "none"
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.lineCap = g.lineJoin = "round"
      const [r1, g1, b1] = line
      const wire = () => {
        g.beginPath()
        top.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])))
        g.stroke()
      }
      for (const [wide, alpha] of [[1.05, 0.07], [0.62, 0.14], [0.36, 0.3], [0.19, 1]]) {
        g.lineWidth = em * wide
        g.strokeStyle = `rgb(${r1} ${g1} ${b1} / ${night ? alpha : alpha === 1 ? 1 : alpha * 0.4})`
        wire()
      }
      const head = top[top.length - 1]
      for (const [wide, alpha] of [[1.5, 0.12], [0.95, 0.25], [0.52, 1]]) {
        g.fillStyle = `rgb(${r1} ${g1} ${b1} / ${alpha})`
        g.beginPath()
        g.arc(head[0], head[1], em * wide, 0, 7)
        g.fill()
      }

      // The pills keep out of each other's way: whoever is lower stays, the next one goes above.
      const taken: { l: number; r: number; t: number; b: number }[] = []
      const order = o.moments.map((x, i) => ({ i, p: place(...((q) => [q[0], q[1], q[2] * high] as const)(o.points[Math.round(clamp(x.at) * N)])), on: m.at >= x.at - 0.002 })).sort((a, b) => b.p[1] - a.p[1])
      for (const { i, p, on } of order) {
        const pill = pills.current[i]
        if (!pill) continue
        const [pw, ph] = [pill.offsetWidth, pill.offsetHeight]
        const x = clamp(p[0], pw / 2 + 6, w - pw / 2 - 6)
        let y = p[1] - ph * 1.15
        if (on)
          for (let tries = 0; tries < 8; tries++) {
            const hit = taken.find((t) => x - pw / 2 < t.r + 4 && x + pw / 2 > t.l - 4 && y - ph / 2 < t.b + 4 && y + ph / 2 > t.t - 4)
            if (!hit) break
            y = hit.t - ph / 2 - 6
          }
        y = Math.max(y, area.y + ph / 2 + em * 0.3)
        if (on) taken.push({ l: x - pw / 2, r: x + pw / 2, t: y - ph / 2, b: y + ph / 2 })
        const was = (m.lifts[i] ??= { x, y })
        const ease = m.seen && !o.still ? 1 - Math.exp(-dt * 11) : 1
        was.x = lerp(was.x, x, ease)
        was.y = lerp(was.y, y, ease)
        pill.style.transform = `translate(${was.x - pw / 2}px,${was.y - ph / 2}px)`
        pill.dataset.on = `${on}`
        if (on) {
          const [r, gr, b] = rgb(o.moments[i].color)
          const stem = g.createLinearGradient(was.x, was.y, p[0], p[1])
          stem.addColorStop(0, `rgb(${r} ${gr} ${b} / .1)`)
          stem.addColorStop(1, `rgb(${r} ${gr} ${b} / .95)`)
          g.strokeStyle = stem
          g.lineWidth = Math.max(1, em * 0.09)
          g.beginPath()
          g.moveTo(was.x, was.y + ph / 2)
          g.lineTo(p[0], p[1])
          g.stroke()
          g.fillStyle = `rgb(${r} ${gr} ${b})`
          g.beginPath()
          g.arc(p[0], p[1], em * 0.24, 0, 7)
          g.fill()
        }
      }
      m.seen = true
      setAt(Math.round(m.at * 1000) / 1000)
      frame = requestAnimationFrame(draw)
      if (o.still && m.at === m.goal && !m.drag && !o.playing && Math.abs(m.vy) + Math.abs(m.vp) < 0.001) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    }
    const start = () => {
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    let visible = true
    wake.current = start
    const look = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) return start()
      cancelAnimationFrame(frame)
      frame = 0
    })
    look.observe(box)
    const watch = new ResizeObserver(() => {
      w = box.offsetWidth
      h = box.offsetHeight
      em = parseFloat(getComputedStyle(box).fontSize)
      dpr = Math.min(2, devicePixelRatio || 1)
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      soft.width = Math.max(1, Math.round(w * 0.3))
      soft.height = Math.max(1, Math.round(h * 0.3))
      const a = stage.current!
      area = { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight }
      s.current.seen = false
      start()
    })
    watch.observe(box)
    // The theme may change on any ancestor; with reduced motion nothing else repaints.
    const theme = new MutationObserver(start)
    for (let up: Element | null = box; up; up = up.parentElement) theme.observe(up, { attributes: true, attributeFilter: ["class", "style"] })
    return () => {
      look.disconnect()
      watch.disconnect()
      theme.disconnect()
      cancelAnimationFrame(frame)
      wake.current = () => {}
    }
  }, [])

  const go = useCallback((to: number) => {
    s.current.goal = clamp(to)
    setPlaying(false)
    latest.current.onScrub?.(clamp(to))
    wake.current()
  }, [])
  const down = (e: PointerEvent) => {
    if (e.button || s.current.drag || (e.target as Element).closest("button,input")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    s.current.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp }
    s.current.vy = s.current.vp = 0
  }
  const move = (e: PointerEvent) => {
    const m = s.current
    if (m.drag?.id !== e.pointerId) return
    const dt = Math.max(4, e.timeStamp - m.drag.time) / 1000
    const [dx, dy] = [(e.clientX - m.drag.x) * -0.0075, (e.clientY - m.drag.y) * 0.006]
    m.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp }
    m.yaw += dx
    m.pitch = clamp(m.pitch + dy, 0.16, 1.35)
    m.vy = lerp(m.vy, dx / dt, 0.4)
    m.vp = lerp(m.vp, dy / dt, 0.4)
    wake.current()
  }
  const up = (e: PointerEvent) => {
    if (s.current.drag?.id !== e.pointerId) return
    if (e.timeStamp - s.current.drag.time > 90) s.current.vy = s.current.vp = 0
    s.current.drag = null
    wake.current()
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [0.7, 0], ArrowRight: [-0.7, 0], ArrowUp: [0, -0.6], ArrowDown: [0, 0.6] }[e.key]
    if (!by || e.target !== e.currentTarget) return
    e.preventDefault()
    if (still) {
      s.current.yaw += by[0] * 0.3
      s.current.pitch = clamp(s.current.pitch + by[1] * 0.2, 0.16, 1.35)
    } else {
      s.current.vy += by[0]
      s.current.vp += by[1]
    }
    wake.current()
  }

  return (
    <div
      ref={root}
      role="group"
      aria-label={`${label}. Arrow keys turn it.`}
      tabIndex={0}
      onKeyDown={keys}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn("relative isolate flex cursor-grab touch-none flex-col overflow-clip text-[14px] text-foreground outline-ring select-none focus-visible:outline-2 focus-visible:-outline-offset-4 active:cursor-grabbing", className)}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 -z-10 size-full" />
      <div className="flex flex-wrap gap-x-[1.7em] gap-y-[.5em]">
        {metrics.map((x, i) => (
          <button
            key={x.label}
            type="button"
            aria-pressed={i === metric}
            onClick={() => setMetric(i)}
            className="cursor-pointer rounded-[.4em] text-left leading-none text-muted-foreground outline-offset-4 outline-ring transition-colors duration-300 hover:text-foreground focus-visible:outline-2 aria-pressed:text-(--on)"
            style={{ "--on": `color-mix(in oklab, ${x.color} 78%, var(--foreground))` } as CSSProperties}
          >
            <span className="font-mono text-[1.65em] font-medium tracking-[-.04em] tabular-nums">{read(x.values, at).toFixed(x.digits ?? 0)}</span>
            {x.unit && <span className="ml-[.25em] text-[.8em]">{x.unit}</span>}
            <span className="mt-[.5em] block text-[.76em]">{x.label}</span>
          </button>
        ))}
      </div>
      <div ref={stage} className="min-h-0 flex-1" />
      {moments.map((x, i) => (
        <button
          key={x.title}
          ref={(el) => {
            pills.current[i] = el
          }}
          type="button"
          data-on="false"
          tabIndex={at >= x.at - 0.002 ? 0 : -1}
          // It stands still for whoever wants to press.
          onPointerEnter={() => void (s.current.hold = true)}
          onPointerLeave={() => void (s.current.hold = false)}
          onClick={() => go(x.at)}
          className="absolute top-0 left-0 flex cursor-pointer items-center gap-[.6em] rounded-full border border-(--tint)/30 bg-[color-mix(in_oklab,var(--tint)_24%,var(--background))]/85 py-[.45em] pr-[1em] pl-[.75em] text-left leading-[1.25] whitespace-nowrap shadow-[0_.3em_1em_-.3em_rgb(0_0_0/.3)] outline-offset-2 outline-ring transition-[opacity,scale] duration-300 focus-visible:outline-2 data-[on=false]:pointer-events-none data-[on=false]:scale-75 data-[on=false]:opacity-0"
          style={{ "--tint": x.color } as CSSProperties}
        >
          <span aria-hidden className="text-(--tint) [&>svg]:size-[1.05em]">
            {x.icon}
          </span>
          <span>
            <span className="block text-[.8em] font-semibold">{x.title}</span>
            {x.detail && <span className="block text-[.76em] text-muted-foreground">{x.detail}</span>}
          </span>
        </button>
      ))}
      <div className="flex items-center gap-[.9em]">
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            if (!playing && s.current.goal >= 1) s.current.goal = s.current.at = 0
            setPlaying(!playing)
          }}
          className="grid size-[2.7em] shrink-0 cursor-pointer place-items-center rounded-full bg-muted outline-offset-2 outline-ring transition-transform focus-visible:outline-2 active:scale-90"
        >
          {playing ? <Pause className="size-[1.05em] fill-current" strokeWidth={0} /> : <Play className="size-[1.05em] translate-x-[.06em] fill-current" strokeWidth={0} />}
        </button>
        <div className="relative h-[2.7em] flex-1">
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-[.32em] -translate-y-1/2 overflow-clip rounded-full bg-foreground/12">
            <span className="absolute inset-0 origin-left bg-foreground" style={{ transform: `scaleX(${at})` }} />
          </span>
          {moments.map((x) => (
            <span key={x.title} aria-hidden className="absolute top-1/2 size-[.72em] -translate-1/2 rounded-full border-[.14em] border-background" style={{ left: `${x.at * 100}%`, background: x.color }} />
          ))}
          <span aria-hidden className="pointer-events-none absolute top-1/2 size-[1.3em] -translate-1/2 rounded-full bg-foreground shadow-[0_0_0_.22em_var(--background)]" style={{ left: `${at * 100}%` }} />
          <input
            type="range"
            min={0}
            max={1}
            step={0.002}
            value={at}
            aria-label="Place on the way"
            aria-valuetext={`${Math.round(at * 100)} percent`}
            onChange={(e) => go(+e.target.value)}
            className="absolute inset-0 m-0 size-full cursor-ew-resize appearance-none rounded-full bg-transparent opacity-0 outline-ring focus-visible:opacity-100 focus-visible:outline-2 [&::-webkit-slider-thumb]:opacity-0"
          />
        </div>
      </div>
    </div>
  )
}
