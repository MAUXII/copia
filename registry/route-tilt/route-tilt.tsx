"use client"

// Rebuilt from the route card by Erencan Arica (https://x.com/imeronn/status/2132254734820274408).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { Box } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type RoutePoint = {
  /** Position on the map, in any unit. y grows downwards. */
  x: number
  y: number
  /** Height above sea level, in `elevationUnit`. */
  elevation: number
}

export type RouteTiltProps = {
  /** The walk, from start to finish. A smooth line is drawn through the points. */
  route: RoutePoint[]
  title?: string
  subtitle?: string
  /** Figures under the map. */
  stats?: { label: string; value: string }[]
  /** Length of the whole route, for the readout while you follow the line. */
  distance?: number
  distanceUnit?: string
  elevationUnit?: string
  /** Show the climb. Leave out to let the button decide. */
  tilted?: boolean
  defaultTilted?: boolean
  onTiltedChange?: (tilted: boolean) => void
  /** How far the map leans back, in degrees. */
  lean?: number
  /** Height of the climb against the width of the map. */
  exaggeration?: number
  action?: ReactNode
  hint?: string
  /** The line. Defaults to the theme's foreground. */
  lineColor?: string
  /** The dot at the finish and under the pointer. */
  accentColor?: string
  className?: string
}

const STEPS = 220 // points along the smoothed line
const SHEETS = 68 // copies of the line that make up the curtain

type P3 = [number, number, number]

/** A smooth line through the points, evenly spaced, centred, longest side 1. */
function trace(route: RoutePoint[]) {
  if (route.length < 2) return null
  const at = (i: number) => route[Math.max(0, Math.min(route.length - 1, i))]
  const raw: P3[] = []
  for (let i = 0; i < route.length - 1; i++)
    for (let j = 0; j < 24; j++) {
      const t = j / 24
      const spline = (key: "x" | "y" | "elevation") => {
        const [a, b, c, d] = [at(i - 1)[key], at(i)[key], at(i + 1)[key], at(i + 2)[key]]
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
      }
      raw.push([spline("x"), spline("y"), spline("elevation")])
    }
  const end = at(route.length - 1)
  raw.push([end.x, end.y, end.elevation])
  const along = [0]
  for (let i = 1; i < raw.length; i++) along.push(along[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]))
  const total = along[along.length - 1] || 1
  const line: P3[] = []
  let k = 0
  for (let i = 0; i <= STEPS; i++) {
    const want = (i / STEPS) * total
    while (k < along.length - 2 && along[k + 1] < want) k++
    const t = (want - along[k]) / (along[k + 1] - along[k] || 1)
    line.push([0, 1, 2].map((n) => raw[k][n] + (raw[k + 1][n] - raw[k][n]) * t) as P3)
  }
  const span = (n: number) => {
    const all = line.map((p) => p[n])
    return [Math.min(...all), Math.max(...all)]
  }
  const [x0, x1] = span(0)
  const [y0, y1] = span(1)
  const [low, high] = span(2)
  const size = Math.max(x1 - x0, y1 - y0) || 1
  // The line may round past a point. Report the real heights.
  const heights = route.map((p) => p.elevation)
  return {
    low: Math.min(...heights),
    high: Math.max(...heights),
    lowAt: line.findIndex((p) => p[2] === low),
    highAt: line.findIndex((p) => p[2] === high),
    elevation: line.map((p) => Math.max(Math.min(...heights), Math.min(Math.max(...heights), p[2]))),
    line: line.map(([x, y, z]) => [(x - (x0 + x1) / 2) / size, (y - (y0 + y1) / 2) / size, (z - low) / (high - low || 1)] as P3),
  }
}

const TAU = Math.PI * 2

/**
 * A route card. The map is flat until you press the button; then it leans back, the climb rises out of it as
 * a curtain of light, and you can turn it. Follow the line with the pointer to read the height at any spot.
 */
export function RouteTilt({
  route,
  title,
  subtitle,
  stats = [],
  distance,
  distanceUnit = "mi",
  elevationUnit = "ft",
  tilted,
  defaultTilted = false,
  onTiltedChange,
  lean = 52,
  exaggeration = 0.36,
  action = "Detail",
  hint = "Drag to turn",
  lineColor,
  accentColor = "#f59a1f",
  className,
}: RouteTiltProps) {
  const reduce = useReducedMotion()
  const [inner, setInner] = useState(defaultTilted)
  const up = tilted ?? inner
  const track = useMemo(() => trace(route), [route])
  const canvas = useRef<HTMLCanvasElement>(null)
  const highTag = useRef<HTMLSpanElement>(null)
  const lowTag = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const [turning, setTurning] = useState(false)
  const s = useRef({ tilt: defaultTilted || tilted ? 1 : 0, v: 0, yaw: 0, spin: 0, spot: 0, near: 0, pointer: null as null | { x: number; y: number }, drag: null as null | { x: number; t: number } })
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ up, lean, exaggeration, accentColor, reduce, distance, distanceUnit, elevationUnit })
  useEffect(() => {
    latest.current = { up, lean, exaggeration, accentColor, reduce, distance, distanceUnit, elevationUnit }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext("2d")
    if (!el || !g || !track) return
    let frame = 0
    let last = 0
    let w = 0
    let h = 0
    const place = (tag: HTMLElement | null, x: number, y: number, opacity: number) => {
      if (!tag) return
      const half = tag.offsetWidth / 2
      tag.style.transform = `translate(${Math.max(half, Math.min(w - half, x)).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
      tag.style.opacity = opacity.toFixed(3)
    }

    const draw = (now: number) => {
      const m = s.current
      const o = latest.current
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016)
      last = now
      const goal = o.up ? 1 : 0
      if (o.reduce) {
        m.tilt = goal
        m.v = m.spin = 0
        if (!goal) m.yaw = 0
      }
      m.v += ((goal - m.tilt) * 90 - m.v * 15) * dt
      m.tilt += m.v * dt
      if (!m.drag) {
        m.yaw += m.spin * dt
        m.spin *= Math.exp(-3.2 * dt)
        // Going flat, it turns the short way back to north.
        if (!goal) m.yaw += (Math.round(m.yaw / TAU) * TAU - m.yaw) * (1 - Math.exp(-7 * dt))
      }
      const t = m.tilt
      const pitch = Math.PI / 2 - (t * o.lean * Math.PI) / 180
      const yaw = m.yaw - t * 0.16
      const [sin, cos, flat, tall] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)]
      const scale = Math.min(w * 0.72, h * 0.8) * (1 - t * 0.06)
      const rise = o.exaggeration * scale * tall
      const cx = w / 2
      const cy = h / 2 + t * rise * 0.36
      const dots = track.line.map(([x, y, z]) => {
        const px = x * cos - y * sin
        const py = x * sin + y * cos
        return [cx + px * scale, cy + py * scale * flat - z * rise, z] as P3
      })
      const color = getComputedStyle(el).color
      g.clearRect(0, 0, w, h)
      g.lineJoin = g.lineCap = "round"
      g.strokeStyle = color

      if (t > 0.01) {
        // Copies of the line, each a little lower and fainter. No quads, so no seams between them.
        const foot = rise * 0.2
        g.lineWidth = (rise + foot) / SHEETS + 0.45
        for (let k = SHEETS; k > 0; k--) {
          const f = k / SHEETS
          g.globalAlpha = Math.min(1, t) * 0.12 * (1 - f) ** 1.8
          g.beginPath()
          dots.forEach(([x, y, z], i) => g[i ? "lineTo" : "moveTo"](x, y + (z * rise + foot) * f))
          g.stroke()
        }
      }
      g.globalAlpha = 1
      g.lineWidth = 2
      g.beginPath()
      dots.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y))
      g.stroke()
      const dot = (i: number, r: number, fill: string) => {
        g.fillStyle = fill
        g.beginPath()
        g.arc(dots[i][0], dots[i][1], r, 0, TAU)
        g.fill()
      }
      dot(0, 3, color)
      dot(STEPS, 4.2, o.accentColor)

      // Follow the line under the pointer.
      if (m.pointer && !m.drag) {
        let best = Infinity
        let found = 0
        dots.forEach(([x, y], i) => {
          const d = Math.hypot(x - m.pointer!.x, y - m.pointer!.y)
          if (d < best) [best, found] = [d, i]
        })
        const close = best < 34
        if (close) m.spot = m.near < 0.05 ? found : m.spot + (found - m.spot) * (o.reduce ? 1 : 1 - Math.exp(-20 * dt))
        m.near += ((close ? 1 : 0) - m.near) * (1 - Math.exp(-14 * dt))
      } else m.near += -m.near * (1 - Math.exp(-14 * dt))
      const i = Math.round(m.spot)
      if (m.near > 0.02) {
        const [x, y, z] = dots[i]
        g.globalAlpha = m.near * 0.5
        g.lineWidth = 1
        g.strokeStyle = o.accentColor
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x, y + z * rise)
        g.stroke()
        g.globalAlpha = m.near * 0.25
        dot(i, 9 * m.near, o.accentColor)
        g.globalAlpha = m.near
        dot(i, 4, o.accentColor)
        g.globalAlpha = 1
        if (readout.current) {
          const height = `${Math.round(track.elevation[i])} ${o.elevationUnit}`
          readout.current.textContent = o.distance ? `${((i / STEPS) * o.distance).toFixed(1)} ${o.distanceUnit} · ${height}` : height
        }
        place(readout.current, x, y - 13, m.near)
      } else if (readout.current) readout.current.style.opacity = "0"

      const tags = Math.max(0, Math.min(1, t * 1.6 - 0.6))
      const pin = (tag: HTMLElement | null, i: number) => {
        const [x, y] = dots[i]
        // Steps aside for the readout.
        const clear = tags * (1 - m.near * (Math.hypot(x - dots[Math.round(m.spot)][0], y - dots[Math.round(m.spot)][1]) < 70 ? 1 : 0))
        g.globalAlpha = clear * 0.45
        g.strokeStyle = color
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(x, y - 6)
        g.lineTo(x, y - 17)
        g.stroke()
        place(tag, x, y - 18 + (1 - tags) * 6, clear)
      }
      pin(highTag.current, track.highAt)
      pin(lowTag.current, track.lowAt)
      g.globalAlpha = 1

      const moving =
        Math.abs(goal - m.tilt) > 0.0005 || Math.abs(m.v) > 0.002 || Math.abs(m.spin) > 0.01 || m.drag || m.pointer || m.near > 0.02 || (!goal && Math.abs(m.yaw % TAU) > 0.001)
      frame = moving ? requestAnimationFrame(draw) : 0
    }
    const start = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 3)
      w = el.offsetWidth
      h = el.offsetHeight
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      start()
    })
    watch.observe(el)
    // The canvas has a 1 ms colour transition, so a theme switch tells us to draw again.
    el.addEventListener("transitionend", start)
    return () => {
      cancelAnimationFrame(frame)
      frame = 0
      watch.disconnect()
      el.removeEventListener("transitionend", start)
      wake.current = () => {}
    }
  }, [track])

  const local = (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const zoom = box.width / (e.currentTarget as HTMLElement).offsetWidth || 1
    return { x: (e.clientX - box.left) / zoom, y: (e.clientY - box.top) / zoom }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!up || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    s.current.drag = { x: e.clientX, t: e.timeStamp }
    s.current.spin = 0
    setTurning(true)
    wake.current()
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const m = s.current
    m.pointer = local(e)
    if (m.drag) {
      const by = -(e.clientX - m.drag.x) * 0.0105
      const dt = Math.max(1, e.timeStamp - m.drag.t) / 1000
      m.yaw += by
      m.spin = m.spin * 0.6 + Math.max(-9, Math.min(9, by / dt)) * 0.4
      m.drag = { x: e.clientX, t: e.timeStamp }
    }
    wake.current()
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    const m = s.current
    // Held still before letting go: no throw.
    if (m.drag && e.timeStamp - m.drag.t > 80) m.spin = 0
    m.drag = null
    if (e.pointerType !== "mouse") m.pointer = null
    setTurning(false)
    wake.current()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0
    if (!way || !up) return
    e.preventDefault()
    if (reduce) s.current.yaw += way * 0.3
    else s.current.spin += way * 1.4
    wake.current()
  }
  const toggle = () => {
    setInner(!up)
    onTiltedChange?.(!up)
  }

  const tag = "pointer-events-none absolute top-0 left-0 text-[10px] leading-none font-medium whitespace-nowrap tabular-nums opacity-0"
  return (
    <div className={cn("relative flex h-72 w-80 flex-col text-xs leading-tight text-foreground select-none", className)}>
      <div className="flex justify-between">
        <div>
          <div className="font-medium">{title}</div>
          <div className="mt-0.5 text-muted-foreground">{subtitle}</div>
        </div>
        <div aria-hidden className={cn("text-muted-foreground transition-opacity duration-300", up ? "opacity-70" : "opacity-0")}>
          {hint}
        </div>
      </div>
      <div
        role="img"
        tabIndex={up ? 0 : -1}
        aria-label={track ? `${title ?? "Route"}, from ${Math.round(track.low)} to ${Math.round(track.high)} ${elevationUnit}${up ? ". Left and right arrows turn it" : ""}` : title}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => {
          s.current.pointer = null
          wake.current()
        }}
        onKeyDown={onKeyDown}
        className={cn("relative -my-3 min-h-0 flex-1 rounded-lg outline-ring focus-visible:outline-2", up && (turning ? "cursor-grabbing" : "cursor-grab"), up ? "touch-pan-y" : "")}
      >
        <canvas ref={canvas} className="absolute inset-0 size-full text-foreground [transition:color_1ms]" style={{ color: lineColor }} />
        <span ref={highTag} aria-hidden className={tag}>
          <span className="mr-1 text-[8px]">▲</span>
          {track && `${Math.round(track.high)} ${elevationUnit}`}
        </span>
        <span ref={lowTag} aria-hidden className={tag}>
          <span className="mr-1 text-[8px]">▼</span>
          {track && `${Math.round(track.low)} ${elevationUnit}`}
        </span>
        <span ref={readout} aria-hidden className={cn(tag, "rounded-full bg-foreground px-2 py-1 text-background")} />
      </div>
      <div className="relative flex items-end gap-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <div className="font-medium tabular-nums">{stat.value}</div>
            <div className="mt-0.5 text-muted-foreground">{stat.label}</div>
          </div>
        ))}
        <button
          type="button"
          aria-pressed={up}
          onClick={toggle}
          className={cn(
            "ml-auto flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 outline-offset-2 outline-ring transition-[background-color,color,scale] duration-300 focus-visible:outline-2 active:scale-[.97]",
            up ? "bg-foreground text-background" : "bg-muted text-foreground",
          )}
        >
          <Box className="size-3.5" strokeWidth={1.75} />
          {action}
        </button>
      </div>
    </div>
  )
}
