"use client"

import { Check } from "lucide-react"
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type ProgressTexture = "drops" | "bands" | "threads" | "diamond" | "grain" | "liquid"

export type TextureProgressProps = {
  /** 0 to 1. It runs there by itself. */
  value: number
  label: string
  /** Small line under the label. */
  detail?: string
  /** Takes the place of the detail when it is full. */
  doneText?: string
  texture?: ProgressTexture
  /** Colour of the texture. Without it, the colour of the texture itself. */
  color?: string
  onDone?: () => void
  className?: string
}

const COLORS: Record<ProgressTexture, string> = { drops: "#6f921d", bands: "#5f86c9", threads: "#b03f7c", diamond: "#f0643c", grain: "#8d6bb5", liquid: "#1f7fe0" }

/** The same chance for the same place, every time. */
const chance = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function rgb(color: string, pen: CanvasRenderingContext2D): [number, number, number] {
  pen.fillStyle = "#000"
  pen.fillStyle = color
  const hex = pen.fillStyle
  if (hex.startsWith("#")) return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
  return (hex.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number) as [number, number, number]
}
/** How far the edge is spread out, in parts of the width. */
const SOFT: Record<ProgressTexture, number> = { drops: 0.3, bands: 0.24, threads: 0.36, diamond: 0.16, grain: 0.16, liquid: 0.05 }

type Tool = { pen: CanvasRenderingContext2D; w: number; h: number; full: number; time: number; tint: [number, number, number]; dust: HTMLCanvasElement }
/** `full` is 0 to 1. The edge starts before the box and ends after it, so 0 is empty and 1 is full. */
function draw(kind: ProgressTexture, { pen, w, h, full, time, tint, dust }: Tool) {
  const soft = SOFT[kind] * w
  const edge = -soft + full * (w + soft * 2)
  const [r, g, b] = tint
  const css = (light: number, a = 1) => `rgba(${[r, g, b].map((c) => Math.round(light >= 0 ? c + (255 - c) * light : c * (1 + light))).join(",")},${a})`
  pen.clearRect(0, 0, w, h)
  if (full <= 0.0005) return
  if (kind === "drops" || kind === "grain") {
    // One dot for each pixel, some lighter and some darker. The edge is where fewer and fewer of them stay.
    const [W, H] = [Math.ceil(w), Math.ceil(h)]
    if (dust.width !== W || dust.height !== H) {
      dust.width = W
      dust.height = H
    }
    const ink = dust.getContext("2d")!
    const image = ink.createImageData(W, H)
    const rough = kind === "drops" ? 0.34 : 0.13
    const beat = Math.floor(time * 7)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const lot = chance(x, y)
        const d = (edge - x) / soft
        if (d < 1 && (d < -1 || lot > (kind === "drops" ? ((d + 1) / 2) ** 1.5 : (d + 1) / 2))) continue
        const i = (y * W + x) * 4
        const live = Math.abs(d) < 1 ? chance(x + beat, y) * 0.4 : 0
        const shade = 1 - rough * chance(y, x) - live * 0.5 - (kind === "drops" && lot < 0.05 ? 0.3 : 0)
        image.data[i] = r * shade
        image.data[i + 1] = g * shade
        image.data[i + 2] = b * shade
        image.data[i + 3] = 255
      }
    ink.putImageData(image, 0, 0)
    pen.drawImage(dust, 0, 0, w, h)
    return
  }
  if (kind === "bands" || kind === "diamond") {
    // Dark ground, so white words stay readable on a light page too.
    const ground = pen.createLinearGradient(edge - soft, 0, edge + soft * 0.4, 0)
    ground.addColorStop(0, css(-0.62))
    ground.addColorStop(1, css(-0.62, full > 0.995 ? 1 : 0))
    pen.fillStyle = ground
    pen.fillRect(0, 0, w, h)
  }
  if (kind === "bands") {
    const tall = 4
    for (let i = 0; i * tall < h; i++) {
      const to = edge + (chance(i, 3) - 0.5) * soft * 1.7 + Math.sin(time * 1.6 + i * 1.9) * soft * 0.07
      if (to <= 0) continue
      const paint = pen.createLinearGradient(Math.max(0, to - w * 0.7), 0, to, 0)
      paint.addColorStop(0, css(-0.35))
      paint.addColorStop(0.6, css(0.1))
      paint.addColorStop(1, css(0.8))
      pen.fillStyle = paint
      pen.fillRect(-2, i * tall + 0.6, to + 2, tall - 1.2)
      // A short piece runs ahead.
      if (full < 0.995 && chance(i, 9) > 0.5) {
        pen.fillStyle = css(0.85, 0.8)
        pen.fillRect(to + 4 + chance(i, 5) * 6, i * tall + 0.6, 3 + chance(i, 7) * 9, tall - 1.2)
      }
    }
    return
  }
  if (kind === "threads") {
    pen.fillStyle = css(-0.45, Math.min(1, full * 1.4))
    const back = pen.createLinearGradient(0, 0, Math.max(1, edge), 0)
    back.addColorStop(0, css(-0.4))
    back.addColorStop(0.75, css(-0.45))
    back.addColorStop(1, css(-0.45, full > 0.995 ? 1 : 0))
    pen.fillStyle = back
    pen.fillRect(0, 0, edge, h)
    for (let i = 0; i < h * 0.9; i++) {
      const to = edge + (chance(i, 1) ** 0.7 - 0.55) * soft * 1.9 + Math.sin(time * 2 + i) * soft * 0.05
      const from = chance(i, 4) * w * 0.35 * Math.min(1, full * 2)
      if (to <= from) continue
      const paint = pen.createLinearGradient(from, 0, to, 0)
      paint.addColorStop(0, css(0, 0))
      paint.addColorStop(0.5, css(0.1, 0.45))
      paint.addColorStop(1, css(0.55, 0.95))
      pen.fillStyle = paint
      pen.fillRect(from, chance(i, 2) * h, to - from, 0.8)
    }
    return
  }
  if (kind === "diamond") {
    const gap = 9
    for (let row = 0; row * gap * 0.5 < h + gap; row++)
      for (let x = row % 2 ? gap / 2 : 0; x < w + gap; x += gap) {
        const d = (edge - x) / soft + (chance(x, row) - 0.5) * 0.7
        const size = Math.min(1, Math.max(0, (d + 1) / 2)) * 3.1
        if (size < 0.2) continue
        // The dots at the edge blink.
        const blink = d < 1 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 2.4 + chance(row, x) * 9)) : 1
        pen.fillStyle = css(chance(x, row) * 0.2, blink)
        const y = row * gap * 0.5
        pen.beginPath()
        pen.moveTo(x, y - size)
        pen.lineTo(x + size, y)
        pen.lineTo(x, y + size)
        pen.lineTo(x - size, y)
        pen.fill()
      }
    return
  }
  const wave = (y: number, lag: number) => edge + (Math.sin(y * 0.09 + time * 2 + lag) * 0.6 + Math.sin(y * 0.21 - time * 2.9 + lag * 2) * 0.4) * soft * 0.9 * (full > 0.995 ? 0 : 1)
  for (const [shift, light, alpha] of [[5, 0.65, 0.9], [2, 0.3, 1], [0, 0, 1]] as const) {
    const paint = pen.createLinearGradient(0, 0, Math.max(1, edge), 0)
    paint.addColorStop(0, css(light - 0.35, alpha))
    paint.addColorStop(1, css(light, alpha))
    pen.fillStyle = paint
    pen.beginPath()
    pen.moveTo(0, 0)
    for (let y = 0; y <= h; y += 2) pen.lineTo(wave(y, shift * 0.12) + shift, y)
    pen.lineTo(0, h)
    pen.fill()
  }
}

function Rolling({ value }: { value: number }) {
  const text = String(value)
  return (
    <span className="flex" aria-hidden>
      {[...text].map((digit, i) => (
        // Counted from the right, so the ones stay the ones.
        <span key={text.length - i} className={cn("relative h-[1em] w-[0.62em] overflow-hidden leading-none", i < text.length - 2 && "transition-opacity delay-300 duration-200 starting:opacity-0")}>
          <span className="absolute inset-x-0 top-0 grid text-center transition-transform duration-500 ease-[cubic-bezier(.2,.9,.2,1)] motion-reduce:transition-none" style={{ transform: `translateY(-${digit}em)` }}>
            {Array.from({ length: 10 }, (_, d) => <span key={d} className="h-[1em]">{d}</span>)}
          </span>
        </span>
      ))}
    </span>
  )
}

/** Progress that fills a card with a texture: grain, bands, threads, diamonds, dust or liquid. */
export function TextureProgress({ value, label, detail, doneText = "Complete", texture = "drops", color, onDone, className }: TextureProgressProps) {
  const calm = useReducedMotion()
  const goal = Math.min(1, Math.max(0, value))
  const done = goal >= 1
  const tint = color ?? COLORS[texture]
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLDivElement>(null)
  const now = useRef(goal)
  const target = useRef(goal)
  const told = useRef(onDone)
  const first = useRef(true)
  useEffect(() => {
    told.current = onDone
    target.current = goal
  }, [onDone, goal])
  useEffect(() => {
    if (done && !first.current) told.current?.()
    first.current = false
  }, [done])

  useEffect(() => {
    const el = root.current
    const board = canvas.current
    const pen = board?.getContext("2d")
    if (!el || !board || !pen) return
    const dust = document.createElement("canvas")
    const paintColor = rgb(tint, pen)
    let raf = 0
    let last = 0
    let drawn = 0
    let seen = true
    let fresh = true
    const size = { w: 0, h: 0 }
    const watch = new ResizeObserver(() => {
      size.w = el.clientWidth
      size.h = el.clientHeight
      const scale = Math.min(2, devicePixelRatio)
      board.width = size.w * scale
      board.height = size.h * scale
      pen.setTransform(scale, 0, 0, scale, 0, 0)
      fresh = true
    })
    watch.observe(el)
    const view = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting))
    view.observe(el)
    const frame = (time: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016)
      last = time
      if (!seen || !size.w) return
      const goal = target.current
      const far = goal - now.current
      const runs = Math.abs(far) > 0.0008
      now.current = calm || !runs ? goal : now.current + far * (1 - Math.exp(-dt * 5))
      // The edge lives while it waits, at fewer pictures a second. Empty and full stand still.
      const still = !runs && (goal === 0 || goal === 1 || !!calm)
      if (!fresh && (still ? drawn === goal : !runs && time - drawn < 60 && drawn > 1)) return
      draw(texture, { pen, w: size.w, h: size.h, full: now.current, time: time / 1000, tint: paintColor, dust })
      drawn = still ? goal : time
      fresh = false
      const soft = SOFT[texture] * size.w
      if (over.current) over.current.style.clipPath = `inset(0 ${Math.max(0, size.w - (-soft + now.current * (size.w + soft * 2)))}px 0 0)`
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      watch.disconnect()
      view.disconnect()
    }
  }, [texture, tint, calm])

  const words = (
    <div className="absolute inset-0 flex items-center justify-between gap-3 px-4 dark:[text-shadow:0_0_2px_rgb(0_0_0/0.5),0_0_8px_rgb(0_0_0/0.75)]">
      <div className="min-w-0">
        <p className="truncate text-[11px] leading-4 font-bold tracking-[0.06em] uppercase">{label}</p>
        <div className="relative h-3.5 text-[10px] leading-3.5 font-medium">
          <AnimatePresence initial={false}>
            <motion.p key={String(done)} className="absolute inset-y-0 left-0 flex items-center gap-1 whitespace-nowrap opacity-75" initial={{ opacity: 0, y: 5, filter: "blur(3px)" }} animate={{ opacity: 0.8, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -5, filter: "blur(3px)" }} transition={{ duration: 0.25, delay: done ? 0.35 : 0 }}>
              {done && <Check className="size-2.5" strokeWidth={4} />}
              {done ? doneText : detail}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
      <p className="flex shrink-0 items-baseline text-[22px] font-bold tabular-nums">
        <Rolling value={Math.round(goal * 100)} />
        <span aria-hidden className="ml-px text-[11px] opacity-60">%</span>
      </p>
    </div>
  )
  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goal * 100)} className={cn("relative h-[76px] w-full min-w-0 overflow-hidden rounded-xl text-foreground", className)} style={{ backgroundColor: `color-mix(in srgb, ${tint} 11%, var(--background))` }}>
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        {words}
        {/* The same words in white, only where the texture is. */}
        <div ref={over} aria-hidden className="absolute inset-0 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.35)] dark:hidden" style={{ clipPath: "inset(0 100% 0 0)" }}>
          {words}
        </div>
        <AnimatePresence>
          {done && <motion.span key="glow" aria-hidden className="pointer-events-none absolute inset-0 rounded-xl" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} exit={{ opacity: 0 }} transition={{ duration: 1.1, delay: 0.45, times: [0, 0.25, 1] }} style={{ boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.55), inset 0 0 26px rgb(255 255 255 / 0.55)" }} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
