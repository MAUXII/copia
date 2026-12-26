"use client"

// Rebuilt from the Protective Film Button of ozkan (https://x.com/ozkanhancioglu/status/2129511665926361455).

import { AnimatePresence, motion } from "motion/react"
import { type ButtonHTMLAttributes, type PointerEvent, type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type FilmButtonHandle = {
  /** Lifts the film from code: 0 is stuck, 1 is off. */
  peel: (progress: number) => void
  /** Lets go of the film: past half way it comes off, before that it falls back. */
  release: () => void
  /** Puts a new film on. */
  seal: () => void
}

export type FilmButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "color"> & {
  label: string
  /** Shown for a moment after the button is pressed. */
  doneLabel?: string
  onPress?: () => void
  /** Called when the film comes off. */
  onPeel?: () => void
  /** Puts a new film on this many ms after a press. 0 never does. */
  resealAfter?: number
  color?: string
  textColor?: string
  /** Tint of the plastic. */
  filmColor?: string
  ref?: Ref<FilmButtonHandle>
}

type Point = { x: number; y: number }
/** Room around the button for the film to move in. */
const PAD = { x: 330, right: 70, y: 210 }

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** The film: the pill, a soft neck and the tab on its right. */
function outline(w: number, h: number): Point[] {
  const r = h / 2 - 1.5
  const cy = h / 2
  const left = 1.5 + r
  const right = w - 1.5 - r
  const points: Point[] = []
  const tab = 9 // half the height of the tab
  const open = Math.asin(clamp((tab + 6) / r))
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI / 2 + (i / 20) * (Math.PI / 2 - open)
    points.push({ x: right + Math.cos(a) * r, y: cy + Math.sin(a) * r })
  }
  const neck = points[points.length - 1]
  const end = w + 21
  const curve = (from: Point, by: Point, to: Point, n = 8) => {
    for (let i = 1; i <= n; i++) {
      const t = i / n
      points.push({ x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * by.x + t * t * to.x, y: (1 - t) ** 2 * from.y + 2 * t * (1 - t) * by.y + t * t * to.y })
    }
  }
  curve(neck, { x: w - 0.5, y: cy - tab }, { x: w + 6, y: cy - tab })
  points.push({ x: end - 6, y: cy - tab })
  curve({ x: end - 6, y: cy - tab }, { x: end, y: cy - tab }, { x: end, y: cy - tab + 6 }, 5)
  points.push({ x: end, y: cy + tab - 6 })
  curve({ x: end, y: cy + tab - 6 }, { x: end, y: cy + tab }, { x: end - 6, y: cy + tab }, 5)
  points.push({ x: w + 6, y: cy + tab })
  curve({ x: w + 6, y: cy + tab }, { x: w - 0.5, y: cy + tab }, { x: neck.x, y: h - neck.y })
  for (let i = 0; i <= 20; i++) {
    const a = open + (i / 20) * (Math.PI / 2 - open)
    points.push({ x: right + Math.cos(a) * r, y: cy + Math.sin(a) * r })
  }
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI / 2 + (i / 36) * Math.PI
    points.push({ x: left + Math.cos(a) * r, y: cy + Math.sin(a) * r })
  }
  return points
}

const trace = (points: Point[]) => {
  const path = new Path2D()
  points.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)))
  path.closePath()
  return path
}

/** A button under a clear protective film: pull the tab, peel it off, then press. */
export function FilmButton({ label, doneLabel = "Done", onPress, onPeel, resealAfter = 2200, color = "#2f63f2", textColor = "#ffffff", filmColor = "#e9f0f1", ref, className, disabled, onClick, ...props }: FilmButtonProps) {
  const root = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const film = useRef({ state: "on" as "on" | "held" | "back" | "off" | "gone", hand: { x: 0, y: 0 }, vx: 0, vy: 0, grab: { x: 0, y: 0 }, fly: { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 }, fade: 1, frame: 0, last: 0, new: 1 })
  const [sealed, setSealed] = useState(true)
  const [done, setDone] = useState(false)
  const timer = useRef(0)
  const peeled = useRef(onPeel)
  const loop = useRef<(now: number) => void>(() => {})

  useEffect(() => {
    peeled.current = onPeel
  }, [onPeel])

  const wake = useCallback(() => {
    film.current.frame ||= requestAnimationFrame((now) => loop.current(now))
  }, [])

  const size = useCallback(() => ({ w: root.current?.offsetWidth ?? 0, h: root.current?.offsetHeight ?? 0 }), [])
  /** Where the tab is while the film is stuck. */
  const tab = useCallback(() => {
    const { w, h } = size()
    return { x: w + 12, y: h / 2 }
  }, [size])

  useEffect(() => {
    const draw = (now: number) => {
      const f = film.current
      f.frame = 0
      const el = canvas.current
      const ctx = el?.getContext("2d")
      if (!el || !ctx || !root.current) return
      const dt = Math.min(0.033, f.last ? (now - f.last) / 1000 : 1 / 60)
      f.last = now
      const { w, h } = size()
      const home = tab()
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
      let moving = false

      if (f.state === "back") {
        for (const axis of ["x", "y"] as const) {
          const v = axis === "x" ? "vx" : "vy"
          f[v] += ((home[axis] - f.hand[axis]) * 300 - f[v] * 20) * dt
          f.hand[axis] += f[v] * dt
        }
        // It sticks again as soon as the tab is home, with a small slap.
        if (f.hand.x > home.x) {
          f.hand.x = home.x - (f.hand.x - home.x) * 0.3
          f.vx *= -0.3
        }
        moving = Math.hypot(home.x - f.hand.x, home.y - f.hand.y) > 0.4 || Math.hypot(f.vx, f.vy) > 8
        if (!moving) f.state = "on"
      }
      if (f.state === "off") {
        f.hand.x += f.vx * dt
        f.hand.y += f.vy * dt
        f.fly.vy += 1500 * dt
        f.fly.x += f.fly.vx * dt
        f.fly.y += f.fly.vy * dt
        f.fly.a += f.fly.va * dt
        f.fade -= dt / 0.62
        moving = f.fade > 0
        if (!moving) f.state = "gone"
      }
      if (f.new < 1) {
        f.new = calm ? 1 : Math.min(1, f.new + dt / 0.35)
        moving = true
      }

      const ratio = Math.min(3, window.devicePixelRatio || 1)
      const cw = PAD.x + w + PAD.right
      const ch = PAD.y * 2 + h
      if (el.width !== Math.round(cw * ratio) || el.height !== Math.round(ch * ratio)) {
        el.width = Math.round(cw * ratio)
        el.height = Math.round(ch * ratio)
        el.style.width = `${cw}px`
        el.style.height = `${ch}px`
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, cw, ch)
      if (f.state === "gone" || !w) return
      ctx.setTransform(ratio, 0, 0, ratio, PAD.x * ratio, PAD.y * ratio)

      const shape = outline(w, h)
      const hand = f.state === "on" ? home : f.hand
      // The film folds halfway between the tab's home and the hand.
      const dx = hand.x - home.x
      const dy = hand.y - home.y
      const pull = Math.hypot(dx, dy)
      const n = pull > 0.01 ? { x: dx / pull, y: dy / pull } : { x: -1, y: 0 }
      const mid = { x: home.x + dx / 2, y: home.y + dy / 2 }
      const side = (p: Point) => (p.x - mid.x) * n.x + (p.y - mid.y) * n.y
      const mirror = (p: Point) => {
        const d = side(p)
        return { x: p.x - 2 * d * n.x, y: p.y - 2 * d * n.y }
      }
      /** The part of the film before the fold (still stuck) or after it (in the hand). */
      const cut = (keep: 1 | -1) => {
        const out: Point[] = []
        shape.forEach((p, i) => {
          const q = shape[(i + 1) % shape.length]
          const a = side(p) * keep
          const b = side(q) * keep
          if (a >= 0) out.push(p)
          if (a * b < 0) out.push({ x: p.x + ((q.x - p.x) * a) / (a - b), y: p.y + ((q.y - p.y) * a) / (a - b) })
        })
        return out
      }
      const lifted = pull > 1.5 && f.state !== "on"
      const stuck = lifted ? cut(1) : shape
      const hex = (alpha: number) => `color-mix(in srgb, ${filmColor} ${alpha * 100}%, transparent)`
      const white = (alpha: number) => `rgb(255 255 255 / ${alpha})`
      const dark = getComputedStyle(root.current).colorScheme === "dark" || luminance(getComputedStyle(root.current).color) > 0.5
      const marks = (at: (p: Point) => Point, alpha: number) => {
        ctx.beginPath()
        for (const k of [-3.5, 0, 3.5]) {
          const a = at({ x: w + 12.5 + k, y: h / 2 - 3.5 })
          const b = at({ x: w + 12.5 + k, y: h / 2 + 3.5 })
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
        }
        ctx.lineWidth = 1
        ctx.strokeStyle = `rgb(128 138 142 / ${alpha})`
        ctx.stroke()
      }

      if (stuck.length > 2 && f.state !== "off") {
        const path = trace(stuck)
        ctx.save()
        ctx.globalAlpha = f.new
        ctx.clip(path)
        const gloss = ctx.createLinearGradient(0, 0, 0, h)
        gloss.addColorStop(0, white(0.17))
        gloss.addColorStop(1, white(0.07))
        ctx.fillStyle = gloss
        ctx.fillRect(-4, -4, w + 40, h + 8)
        // Two slanted reflections, which slide on as the film lands.
        const slide = (1 - f.new) * -60
        for (const [x, wide, alpha] of [[0.3, 0.2, 0.13], [0.72, 0.05, 0.12]]) {
          const g = ctx.createLinearGradient(w * x + slide, 0, w * (x + wide) + slide, 0)
          g.addColorStop(0, white(0))
          g.addColorStop(0.35, white(alpha))
          g.addColorStop(0.7, white(alpha))
          g.addColorStop(1, white(0))
          ctx.save()
          ctx.transform(1, 0, -0.38, 1, h * 0.19, 0)
          ctx.fillStyle = g
          ctx.fillRect(w * x + slide, -4, w * wide, h + 8)
          ctx.restore()
        }
        // The tab stays off the button, so it needs a body of its own.
        ctx.fillStyle = hex(dark ? 0.32 : 0.85)
        ctx.fillRect(w - 1, 0, 40, h)
        if (lifted) {
          // Plastic about to come loose catches the light.
          const near = Math.min(46, 12 + pull * 0.35)
          const g = ctx.createLinearGradient(mid.x, mid.y, mid.x + n.x * near, mid.y + n.y * near)
          for (const [at, alpha] of [[0, 0.34], [0.16, 0.06], [0.36, 0.42], [0.55, 0.12], [0.74, 0.22], [1, 0]]) g.addColorStop(at, white(alpha))
          ctx.fillStyle = g
          ctx.fillRect(-PAD.x, -PAD.y, w + PAD.x * 2, h + PAD.y * 2)
        }
        ctx.restore()
        ctx.save()
        ctx.globalAlpha = f.new
        ctx.lineWidth = 1
        ctx.strokeStyle = white(0.2)
        ctx.stroke(path)
        ctx.restore()
        if (!lifted) marks((p) => p, 0.75 * f.new)
      }

      if (lifted) {
        const flap = cut(-1).map(mirror)
        if (flap.length > 2) {
          const path = trace(flap)
          ctx.save()
          if (f.state === "off") {
            const c = { x: hand.x + (w / 2) * 0.6, y: hand.y }
            ctx.translate(c.x + f.fly.x, c.y + f.fly.y)
            ctx.rotate(f.fly.a)
            ctx.translate(-c.x, -c.y)
            ctx.globalAlpha = clamp(f.fade * 1.6)
          }
          // Only the shadow around the flap: under clear plastic it would turn the whole flap grey.
          const lift = clamp(pull / 160)
          ctx.save()
          const around = new Path2D()
          around.rect(-PAD.x * 2, -PAD.y * 2, cw * 3, ch * 3)
          around.addPath(path)
          ctx.clip(around, "evenodd")
          const far = 5000
          ctx.shadowColor = `rgb(10 16 28 / ${dark ? 0.55 : 0.26})`
          ctx.shadowBlur = (5 + 13 * lift) * ratio
          ctx.shadowOffsetX = (far + 2) * ratio
          ctx.shadowOffsetY = (4 + 11 * lift) * ratio
          // Moved in screen space, because a shadow does not turn with the film.
          const place = ctx.getTransform()
          place.e -= far * ratio
          ctx.setTransform(place)
          ctx.fill(path)
          ctx.restore()

          ctx.save()
          ctx.clip(path)
          ctx.fillStyle = hex(dark ? 0.16 : 0.42)
          ctx.fillRect(-PAD.x, -PAD.y, cw, ch)
          // Folds of light run along the crease and thin out towards the tab.
          const long = Math.min(pull * 0.5 + 24, 190)
          const g = ctx.createLinearGradient(mid.x, mid.y, mid.x + n.x * long, mid.y + n.y * long)
          for (const [at, alpha] of [[0, 0.62], [0.02, 0.12], [0.07, 0.06], [0.13, 0.5], [0.2, 0.36], [0.25, 0.08], [0.31, 0.3], [0.4, 0.04], [0.72, 0.03], [0.8, 0.26], [0.87, 0.05], [1, 0]]) g.addColorStop(at, white(alpha))
          ctx.fillStyle = g
          ctx.fillRect(-PAD.x, -PAD.y, cw, ch)
          if (!dark) {
            // White light is lost on a light page, so the folds get a grey side there.
            const grey = ctx.createLinearGradient(mid.x, mid.y, mid.x + n.x * long, mid.y + n.y * long)
            for (const [at, alpha] of [[0, 0], [0.05, 0.16], [0.1, 0], [0.17, 0.02], [0.24, 0.13], [0.3, 0], [0.45, 0.07], [0.6, 0], [0.76, 0.1], [0.84, 0], [1, 0.04]]) grey.addColorStop(at, `rgb(70 88 96 / ${alpha})`)
            ctx.fillStyle = grey
            ctx.fillRect(-PAD.x, -PAD.y, cw, ch)
          }
          ctx.restore()
          ctx.lineWidth = 1
          ctx.strokeStyle = dark ? white(0.26) : "rgb(120 134 140 / 0.36)"
          ctx.stroke(path)
          marks(mirror, 0.8)
          ctx.restore()
        }
        if (f.state !== "off") {
          // The crease: a bright line with a dark one behind it.
          const edge = stuck.length > 2 ? cut(1).filter((p) => Math.abs(side(p)) < 0.01) : []
          if (edge.length > 1) {
            for (const [off, style, wide] of [[-1, "rgb(8 20 70 / 0.3)", 1.6], [0, white(0.85), 1.1]] as const) {
              ctx.beginPath()
              ctx.moveTo(edge[0].x + n.x * off, edge[0].y + n.y * off)
              ctx.lineTo(edge[1].x + n.x * off, edge[1].y + n.y * off)
              ctx.lineWidth = wide
              ctx.strokeStyle = style
              ctx.stroke()
            }
          }
        }
      }
      if (moving) wake()
      else f.last = 0
    }
    loop.current = draw
    wake()
  }, [filmColor, wake, size, tab])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const f = film.current
    const observer = new ResizeObserver(wake)
    observer.observe(el)
    // A new theme changes the text colour, and the plastic follows it.
    el.addEventListener("transitionend", wake)
    return () => {
      observer.disconnect()
      el.removeEventListener("transitionend", wake)
      cancelAnimationFrame(f.frame)
      f.frame = 0
      clearTimeout(timer.current)
    }
  }, [wake])

  const seal = useCallback(() => {
    const f = film.current
    if (f.state !== "gone") return
    Object.assign(f, { state: "on", fade: 1, new: 0, vx: 0, vy: 0, last: 0 })
    setSealed(true)
    wake()
  }, [wake])

  const free = useCallback(() => {
    const f = film.current
    if (f.state === "off" || f.state === "gone") return
    const fast = Math.max(-900, Math.min(-260, f.vx * 0.5))
    f.state = "off"
    f.last = 0
    f.fly = { x: 0, y: 0, vx: 0, vy: -60, a: 0, va: -1.9 }
    f.vx = fast
    f.vy = clamp(f.vy * 0.3, -160, 160)
    f.fade = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.05 : 1
    setSealed(false)
    peeled.current?.()
    wake()
  }, [wake])

  const release = useCallback(() => {
    const f = film.current
    if (f.state !== "held") return
    const { w } = size()
    // Past half way, or thrown hard enough, it comes off.
    if (tab().x - f.hand.x > w * 1.05 || f.vx < -900) return free()
    f.state = "back"
    f.last = 0
    wake()
  }, [free, wake, size, tab])

  const peel = useCallback((progress: number) => {
    const f = film.current
    if (f.state === "off" || f.state === "gone") return
    const { w, h } = size()
    const home = tab()
    f.state = "held"
    f.hand = { x: home.x - clamp(progress) * (w + 24) * 2, y: home.y - Math.sin(clamp(progress) * Math.PI * 0.75) * h * 0.22 }
    f.vx = -300
    if (progress >= 1) free()
    else wake()
  }, [free, wake, size, tab])

  useImperativeHandle(ref, () => ({ peel, release, seal }), [peel, release, seal])

  const grab = (event: PointerEvent) => {
    const f = film.current
    if (event.button || disabled || (f.state !== "on" && f.state !== "back")) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const from = f.state === "on" ? tab() : f.hand
    f.state = "held"
    f.hand = { ...from }
    f.grab = { x: event.clientX - from.x, y: event.clientY - from.y }
    f.vx = 0
    f.vy = 0
    f.last = event.timeStamp
  }

  const pull = (event: PointerEvent) => {
    const f = film.current
    if (f.state !== "held" || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { w } = size()
    const home = tab()
    const next = { x: Math.min(home.x, event.clientX - f.grab.x), y: event.clientY - f.grab.y }
    // Plastic does not stretch: the hand cannot go further up or down than it has pulled.
    const reach = (home.x - next.x) * 0.55 + 6
    next.y = home.y + clamp(next.y - home.y, -reach, reach)
    const dt = Math.max(8, event.timeStamp - f.last) / 1000
    f.vx = f.vx * 0.6 + ((next.x - f.hand.x) / dt) * 0.4
    f.vy = f.vy * 0.6 + ((next.y - f.hand.y) / dt) * 0.4
    f.last = event.timeStamp
    f.hand = next
    if (home.x - next.x > (w + 14) * 1.9) free()
    wake()
  }

  /** From the keyboard, or a press on the film: it peels itself, or shows where to pull. */
  const auto = (all: boolean) => {
    if (film.current.state !== "on") return
    if (all && matchMedia("(prefers-reduced-motion: reduce)").matches) return peel(1)
    const start = performance.now()
    const step = () => {
      const t = (performance.now() - start) / (all ? 620 : 240)
      if (t >= 1) return all ? peel(1) : release()
      peel(all ? t * t * (3 - 2 * t) : Math.sin(t * Math.PI * 0.5) * 0.1)
      requestAnimationFrame(step)
    }
    step()
  }

  const press = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event)
    if (event.defaultPrevented || done) return
    if (sealed) return auto(event.detail === 0)
    onPress?.()
    setDone(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setDone(false)
      if (resealAfter) timer.current = window.setTimeout(seal, 420)
    }, Math.max(900, resealAfter - 420))
  }

  const text = done ? doneLabel : label

  return (
    <span ref={root} className={cn("relative isolate inline-block h-[74px] w-[194px] align-middle text-[22px] transition-colors duration-[1ms]", disabled && "opacity-50", className)}>
      <button
        type="button"
        {...props}
        disabled={disabled}
        onClick={press}
        aria-label={sealed ? `${label}. Covered by a film: press once to peel it` : text}
        className="relative grid size-full place-items-center rounded-full font-semibold tracking-[-0.01em] transition-[scale] duration-200 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring data-[free=true]:active:scale-[0.97]"
        data-free={!sealed}
        style={{
          color: textColor,
          background: `linear-gradient(color-mix(in oklab, ${color}, white 13%), color-mix(in oklab, ${color}, black 5%))`,
          boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1.5px 0 rgb(0 0 0 / 0.14), 0 7px 18px -5px color-mix(in srgb, ${color} 42%, transparent)`,
        }}
      >
        <span className="relative inline-grid *:[grid-area:1/1]">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={text} className="flex whitespace-pre" exit={{ opacity: 0, filter: "blur(5px)", transition: { duration: 0.14 } }}>
              {[...text].map((letter, i) => (
                <motion.span key={i} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.26, delay: i * 0.035 }}>
                  {letter}
                </motion.span>
              ))}
            </motion.span>
          </AnimatePresence>
        </span>
      </button>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute z-10 max-w-none" style={{ left: -PAD.x, top: -PAD.y }} />
      {sealed && (
        <span
          aria-hidden
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={release}
          onPointerCancel={release}
          className="absolute top-1/2 -right-8 z-20 h-12 w-12 -translate-y-1/2 cursor-grab touch-none active:cursor-grabbing"
        />
      )}
      <span role="status" className="sr-only">
        {done ? doneLabel : ""}
      </span>
    </span>
  )
}

/** How light a computed colour is, whatever notation the browser reports it in. */
function luminance(color: string) {
  const numbers = color.match(/[\d.]+/g)?.map(Number) ?? [0]
  if (/^(ok)?l(ab|ch)/.test(color)) return numbers[0] > 1 ? numbers[0] / 100 : numbers[0]
  return numbers.slice(0, 3).reduce((a, b) => a + b, 0) / 3 / 255
}
