"use client"

// Rebuilt from the preview of Thinking sphere by DesignBookmark (https://designbookmark.com/motion/thinking-sphere). No source code was used.
import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type ThinkingSphereProps = {
  /** True while the model works: the dots form a breathing sphere. False: they write `text`. */
  thinking: boolean
  /** What the dots write. Change it at any time; long lines wrap. */
  text: string
  /** How many dots there are. Long answers read better with more. */
  dots?: number
  /** Width of the sphere in px. */
  size?: number
  /** Largest size of the text in px. It shrinks to fit. */
  fontSize?: number
  /** How strongly the sphere swells and dents, from 0 to 1. */
  energy?: number
  /** Push dots aside with the pointer. */
  interactive?: boolean
  /** Colour of the dots. Defaults to the theme's foreground. */
  color?: string
  /** What a screen reader hears while it thinks. */
  thinkingLabel?: string
  className?: string
}

/** Seconds one dot needs for the trip, and how far the first and last to leave are apart. */
const TRIP = 0.62
const WRITE = 1.0
const GATHER = 0.42
/** How far the pointer reaches, in px. */
const REACH = 44
/** Dots are drawn in this many steps of see-through, back to front. */
const SHADES = 6

type Dot = {
  /** Where it sits on the ball, as a unit vector. */
  nx: number
  ny: number
  nz: number
  /** Its place in the text. */
  tx: number
  ty: number
  /** Its place in the text before that, while the text changes. */
  ox: number
  oy: number
  /** 0 on the ball, 1 in the text; when and from where its trip started. */
  at: number
  from: number
  starts: number
  /** When it began to move from the old text to the new one. */
  shift: number
  /** Which way it strays on the trip. */
  bend: number
  luck: number
  /** Push of the pointer. */
  px: number
  py: number
  vx: number
  vy: number
  /** Where it was drawn last. */
  x: number
  y: number
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2)

/** Repeatable random numbers, so nothing depends on when it runs. */
function dice(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Dots spread evenly over a ball, in the sunflower order. */
function ball(count: number): Dot[] {
  const random = dice(7)
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2
    const r = Math.sqrt(1 - y * y)
    const a = i * Math.PI * (3 - Math.sqrt(5))
    return { nx: Math.cos(a) * r, ny: y, nz: Math.sin(a) * r, tx: 0, ty: 0, ox: 0, oy: 0, at: 0, from: 0, starts: 0, shift: -9, bend: (random() - 0.5) * 2, luck: random(), px: 0, py: 0, vx: 0, vy: 0, x: 0, y: 0 }
  })
}

/** Breaks the text into lines that fit, at the largest size that leaves room for all of them. */
function layOut(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, width: number, height: number, largest: number) {
  const paragraphs = text.split("\n").map((line) => line.split(/\s+/).filter(Boolean))
  for (let size = largest; ; size = Math.max(10, size * 0.94)) {
    ctx.font = font(size)
    ctx.letterSpacing = `${(-size * 0.03).toFixed(2)}px`
    const lines: string[] = []
    for (const words of paragraphs) {
      let line = ""
      for (const word of words) {
        const longer = line ? `${line} ${word}` : word
        if (line && ctx.measureText(longer).width > width) {
          lines.push(line)
          line = word
        } else line = longer
      }
      lines.push(line)
    }
    const wide = Math.max(...lines.map((line) => ctx.measureText(line).width))
    if (size <= 10 || (wide <= width && lines.length * size * 1.16 <= height)) return { size, lines }
  }
}

/** `count` points spread in a grid over the letters, and the distance between two of them. */
function letters(text: string, family: string, width: number, height: number, largest: number, count: number) {
  const canvas = document.createElement("canvas")
  const k = 2
  canvas.width = Math.max(1, Math.round(width * k))
  canvas.height = Math.max(1, Math.round(height * k))
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx || !text.trim()) return { points: [] as number[][], gap: 3 }
  ctx.scale(k, k)
  const { size, lines } = layOut(ctx, text, (px) => `600 ${px}px ${family}`, width * 0.88, height * 0.72, largest)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * size * 1.16))
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const inked = (x: number, y: number) => data[(Math.min(canvas.height - 1, Math.round(y * k)) * canvas.width + Math.min(canvas.width - 1, Math.round(x * k))) * 4 + 3] > 120
  let area = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 120) area++
  const take = (gap: number) => {
    const points: number[][] = []
    for (let y = gap / 2; y < height; y += gap) for (let x = gap / 2; x < width; x += gap) if (inked(x, y)) points.push([x, y])
    return points
  }
  // The finest grid that does not need more dots than there are.
  let gap = Math.sqrt(area / (k * k) / count)
  let points = take(gap)
  for (let i = 0; i < 24 && points.length > count; i++) points = take((gap *= 1.012))
  return { points, gap }
}

/** A sphere of dots that breathes while the model thinks, then flies apart and writes the answer. */
export function ThinkingSphere({
  thinking,
  text,
  dots = 1600,
  size = 200,
  fontSize = 84,
  energy = 0.6,
  interactive = true,
  color,
  thinkingLabel = "Thinking",
  className,
}: ThinkingSphereProps) {
  const root = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const live = useRef({ thinking, text, size, fontSize, energy, interactive, color })
  const changed = useRef<(() => void) | null>(null)
  const count = Math.min(6000, Math.max(100, Math.round(dots)))

  useEffect(() => {
    live.current = { thinking, text, size, fontSize, energy, interactive, color }
    changed.current?.()
  }, [thinking, text, size, fontSize, energy, interactive, color])

  useEffect(() => {
    const el = root.current
    const canvas = sheet.current
    const ctx = canvas?.getContext("2d")
    if (!(el && canvas && ctx)) return
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const cloud = ball(count)
    let width = 0
    let height = 0
    let ratio = 1
    let gap = 3
    let raf = 0
    let last = 0
    let time = 0
    let onScreen = true
    let alive = true
    let state = { thinking: live.current.thinking, text: "", fontSize: 0, width: 0, height: 0 }
    const pointer = { x: 0, y: 0, over: false }

    /** Sends every dot off, each a little after the one before. */
    const depart = (toText: boolean, now: boolean) => {
      for (const d of cloud) {
        if (now) {
          d.at = d.from = toText ? 1 : 0
          d.starts = -99
          continue
        }
        d.from = d.at
        // Words are written from left to right and leave from top to bottom.
        d.starts = time + (toText ? (d.tx / width) * WRITE * 0.86 + d.luck * 0.2 : (d.ty / height) * GATHER * 0.7 + d.luck * d.luck * 0.3)
      }
    }

    /** Gives every dot a place in the letters. */
    const assign = (now: boolean) => {
      const want = live.current
      const family = getComputedStyle(el).fontFamily || "sans-serif"
      const made = letters(want.text, family, width, height, want.fontSize, count)
      gap = made.gap
      const random = dice(want.text.length + 3)
      const places = made.points.length ? cloud.map((_, i) => made.points[i] ?? made.points[Math.floor(random() * made.points.length)]) : cloud.map(() => [width / 2, height / 2])
      places.sort((a, b) => a[0] - b[0])
      // Dots on the left write the left, roughly, or every path would cross every other.
      const order = [...cloud].sort((a, b) => a.x + a.bend * width * 0.16 - (b.x + b.bend * width * 0.16))
      order.forEach((d, i) => {
        const [x, y] = places[i]
        const t = now ? 1 : ease((time - d.shift) / TRIP)
        d.ox = now ? x : d.ox + (d.tx - d.ox) * t
        d.oy = now ? y : d.oy + (d.ty - d.oy) * t
        d.tx = x
        d.ty = y
        d.shift = now ? -99 : time + (x / width) * 0.35 + d.luck * 0.15
      })
    }

    const update = () => {
      if (width < 2 || height < 2) return
      const want = live.current
      const first = state.width === 0
      const moved = state.width !== width || state.height !== height
      const reworded = state.text !== want.text || state.fontSize !== want.fontSize || moved
      const turned = state.thinking !== want.thinking
      if (reworded) {
        // Dots that are all on the ball can take their new places unseen.
        const hidden = cloud.every((d) => d.at < 0.01)
        assign(first || moved || hidden || media.matches)
      }
      if (first || media.matches) depart(!want.thinking, true)
      else if (turned) depart(!want.thinking, false)
      state = { thinking: want.thinking, text: want.text, fontSize: want.fontSize, width, height }
    }

    const draw = (dt: number) => {
      const { size, energy } = live.current
      const calm = media.matches
      const radius = size / 2
      const spin = calm ? 0.6 : time * 0.22
      const [cs, sn] = [Math.cos(spin), Math.sin(spin)]
      const [ct, st] = [Math.cos(0.42), Math.sin(0.42)]
      const swell = Math.min(1, Math.max(0, energy)) * 0.21
      const big = radius * 0.035 * Math.sqrt(1600 / count)
      const shades: Path2D[] = Array.from({ length: SHADES }, () => new Path2D())
      const push = pointer.over && live.current.interactive && !calm
      for (const d of cloud) {
        const goal = state.thinking ? 0 : 1
        const t = ease((time - d.starts) / TRIP)
        d.at = d.from + (goal - d.from) * t

        // The ball: it turns, and slow waves run through its skin.
        let x = d.nx * cs + d.nz * sn
        let z = d.nz * cs - d.nx * sn
        let y = d.ny * ct - z * st
        z = z * ct + d.ny * st
        const wave =
          Math.sin(x * 2.3 + time * 1.15) * Math.cos(y * 2.1 - time * 0.8) * 0.55 +
          Math.sin(y * 3.1 + z * 1.7 + time * 1.4) * 0.3 +
          Math.sin(z * 2.6 - x * 1.9 - time * 0.95) * 0.35 +
          Math.sin(time * 1.6) * 0.12
        const r = radius * (1 + swell * wave)
        const near = 1 / (1 - z * 0.12)
        x = width / 2 + x * r * near * 0.97
        y = height / 2 + y * r * near * 0.97
        const front = (z + 1) / 2
        const ballDot = big * (0.24 + 0.76 * Math.max(0, z + 0.12) ** 0.85)
        const ballShade = z > 0 ? 0.62 + 0.38 * Math.min(1, z * 2.2) : 0.1 + 0.3 * front

        const s = ease((time - d.shift) / TRIP)
        const tx = d.ox + (d.tx - d.ox) * s
        const ty = d.oy + (d.ty - d.oy) * s

        // On the way a dot strays, up more than down, and grows a little.
        const away = 4 * d.at * (1 - d.at)
        const toX = tx - x
        const toY = ty - y
        x += toX * d.at + away * (-toY * 0.22 * d.bend + Math.sin(d.luck * 40) * 16)
        y += toY * d.at + away * (toX * 0.16 * d.bend - 10 + Math.cos(d.luck * 57) * 18)
        // Between two texts it hops over.
        y -= Math.sin(Math.PI * s) * 14 * d.luck * d.at

        if (push || d.px || d.py || d.vx || d.vy) {
          if (push) {
            const ax = x + d.px - pointer.x
            const ay = y + d.py - pointer.y
            const far = Math.hypot(ax, ay) || 1
            // Written words give way less, so they stay readable.
            if (far < REACH) {
              const force = (1 - far / REACH) ** 2 * (5200 - 4200 * d.at) * dt
              d.vx += (ax / far) * force
              d.vy += (ay / far) * force
            }
          }
          d.vx += (-d.px * 130 - d.vx * 13) * dt
          d.vy += (-d.py * 130 - d.vy * 13) * dt
          d.px += d.vx * dt
          d.py += d.vy * dt
          if (Math.abs(d.px) + Math.abs(d.py) + Math.abs(d.vx) + Math.abs(d.vy) < 0.02) d.px = d.py = d.vx = d.vy = 0
          x += d.px
          y += d.py
        }
        d.x = x
        d.y = y
        const dot = Math.max(0.35, ballDot + (gap * 0.52 - ballDot) * d.at + away * 0.25)
        const shade = ballShade + (1 - ballShade) * d.at
        const path = shades[Math.min(SHADES - 1, Math.max(0, Math.ceil(shade * SHADES) - 1))]
        path.moveTo(x + dot, y)
        path.arc(x, y, dot, 0, Math.PI * 2)
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = getComputedStyle(canvas).color
      shades.forEach((path, i) => {
        ctx.globalAlpha = (i + 1) / SHADES
        ctx.fill(path)
      })
    }

    const frame = (now: number) => {
      const dt = Math.min(0.034, Math.max(0, (now - (last || now - 16)) / 1000))
      last = now
      time += dt
      draw(dt)
      raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
      if (!alive || !onScreen || document.hidden || width < 2) return
      if (media.matches) draw(0)
      else raf = requestAnimationFrame(frame)
    }
    changed.current = () => {
      update()
      if (media.matches) wake()
    }

    const measure = () => {
      if (el.clientWidth === width && el.clientHeight === height) return
      width = el.clientWidth
      height = el.clientHeight
      ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      update()
      if (width > 1 && height > 1) draw(0)
      if (!raf) wake()
    }
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      wake()
    })
    seen.observe(el)
    // The page's font may arrive after the first letters were drawn.
    void document.fonts?.ready.then(() => {
      if (!alive || width < 2) return
      assign(true)
      if (media.matches) wake()
    })
    // With reduced motion nothing runs, so a theme change has to be noticed here.
    const theme = window.setInterval(() => media.matches && wake(), 250)

    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      // Rects are in screen px: undo any CSS scale around the piece.
      const k = box.width / el.offsetWidth || 1
      pointer.x = (e.clientX - box.left) / k
      pointer.y = (e.clientY - box.top) / k
      pointer.over = true
    }
    const leave = () => {
      pointer.over = false
    }
    document.addEventListener("visibilitychange", wake)
    media.addEventListener("change", wake)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerdown", move)
    el.addEventListener("pointerleave", leave)
    el.addEventListener("pointercancel", leave)
    measure()

    return () => {
      alive = false
      changed.current = null
      cancelAnimationFrame(raf)
      window.clearInterval(theme)
      resize.disconnect()
      seen.disconnect()
      document.removeEventListener("visibilitychange", wake)
      media.removeEventListener("change", wake)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerdown", move)
      el.removeEventListener("pointerleave", leave)
      el.removeEventListener("pointercancel", leave)
    }
  }, [count])

  return (
    <div ref={root} aria-busy={thinking} className={cn("relative h-64 w-full touch-pan-y", className)}>
      <canvas ref={sheet} aria-hidden className="absolute inset-0 size-full text-foreground" style={{ color }} />
      <span role="status" className="sr-only">
        {thinking ? thinkingLabel : text}
      </span>
    </div>
  )
}
