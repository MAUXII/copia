"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type GardenSliderProps = {
  /** Name read by screen readers and shown on the left. */
  label: string
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  format?: (value: number) => string
  /** Grass and stems. */
  color?: string
  /** Petals. The flowers take them in turn. */
  petals?: string[]
  /** Flowers for each 100 px. */
  density?: number
  /** Hides the bee. */
  bee?: boolean
  className?: string
}

type Flower = { x: number; tall: number; kind: number; hue: string; lean: number; size: number; grow: number; speed: number; shed: boolean }
type Petal = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; hue: string; size: number; life: number }

const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}

/** Drag and a garden grows behind the bee. Go back, and the flowers give their petals to the wind. */
export function GardenSlider({ label, value, defaultValue, onValueChange, min = 0, max = 100, step = 1, format = (n) => `${n}%`, color = "#5f9e5a", petals = ["#e6bd57", "#ef8369", "#f7f4ec", "#a98be0", "#8fb8ea", "#f08aa8"], density = 7, bee = true, className }: GardenSliderProps) {
  const [own, setOwn] = useState(defaultValue ?? min)
  const now = value ?? own
  const canvas = useRef<HTMLCanvasElement>(null)
  const look = useRef({ part: 0, color, petals, density, bee })
  const part = max > min ? (now - min) / (max - min) : 0
  useEffect(() => {
    look.current = { part, color, petals, density, bee }
  }, [part, color, petals, density, bee])

  const tints = petals.join()
  useEffect(() => {
    const el = canvas.current
    const pen = el?.getContext("2d")
    if (!el || !pen) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const hues = tints.split(",")
    let W = 0
    let H = 0
    let flowers: Flower[] = []
    const loose: Petal[] = []
    let frame = 0
    let last = 0
    let beeX = 0
    let beeV = 0
    let ground = 0
    const plant = () => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      W = el.clientWidth
      H = el.clientHeight
      el.width = W * dpr
      el.height = H * dpr
      pen.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(4, Math.round((W / 100) * density))
      const old = flowers
      flowers = Array.from({ length: count }, (_, i) => {
        const kind = Math.floor(noise(i + 3) * 5)
        return {
          x: 8 + ((i + 0.3 + noise(i) * 0.5) / count) * (W - 14),
          tall: H * (0.4 + noise(i + 50) * 0.36),
          kind,
          // A daisy is white, lavender is violet, the others take turns.
          hue: kind === 0 ? hues[2 % hues.length] : kind === 3 ? hues[3 % hues.length] : hues[Math.floor(noise(i + 90) * hues.length)],
          lean: (noise(i + 20) - 0.5) * 9,
          size: 0.85 + noise(i + 70) * 0.45,
          grow: old[i]?.grow ?? 0,
          speed: 0,
          shed: false,
        }
      })
    }
    const oval = (x: number, y: number, rx: number, ry: number, turn: number) => {
      pen.beginPath()
      pen.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2)
      pen.fill()
    }
    const head = (f: Flower, x: number, y: number, s: number) => {
      const r = 8.4 * f.size * s
      if (r < 0.4) return
      pen.save()
      pen.translate(x, y)
      pen.fillStyle = f.hue
      if (f.kind === 0) {
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2
          oval(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.46, r * 0.2, a)
        }
        pen.fillStyle = hues[0]
        oval(0, 0, r * 0.34, r * 0.34, 0)
      } else if (f.kind === 1) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - 0.4
          oval(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46, r * 0.56, r * 0.5, a)
        }
        pen.fillStyle = "rgb(0 0 0 / 0.22)"
        oval(0, 0, r * 0.52, r * 0.52, 0)
        pen.fillStyle = hues[0]
        oval(0, 0, r * 0.24, r * 0.24, 0)
      } else if (f.kind === 2) {
        // A tulip: three petals that stand up.
        oval(-r * 0.42, -r * 0.1, r * 0.4, r * 0.78, -0.24)
        oval(r * 0.42, -r * 0.1, r * 0.4, r * 0.78, 0.24)
        pen.fillStyle = "rgb(255 255 255 / 0.25)"
        oval(0, 0, r * 0.42, r * 0.8, 0)
      } else if (f.kind === 3) {
        for (let i = 0; i < 8; i++) oval((i % 2 ? 1 : -1) * r * 0.2, r * 1.5 - i * r * 0.44, r * 0.3 * (1.15 - i * 0.07), r * 0.25, 0)
      } else {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.78
          oval(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.5, r * 0.44, a)
        }
        pen.fillStyle = "rgb(255 255 255 / 0.75)"
        oval(0, 0, r * 0.22, r * 0.22, 0)
      }
      pen.restore()
    }
    const paint = (time: number) => {
      frame = requestAnimationFrame(paint)
      const dt = Math.min(0.033, last ? (time - last) / 1000 : 1 / 60)
      last = time
      const { part, color, bee } = look.current
      const goal = part * W
      if (calm) beeX = goal
      beeV += ((goal - beeX) * 120 - beeV * 19) * dt
      beeX += beeV * dt
      ground += (goal - ground) * (calm ? 1 : 1 - Math.exp(-dt * 16))
      const base = H - 7
      const wind = beeV * 0.0016
      pen.clearRect(0, 0, W, H)

      // The path that is still empty, then the grass.
      pen.globalAlpha = 0.18
      pen.fillStyle = getComputedStyle(el).color
      pen.fillRect(0, base, W, 2)
      pen.globalAlpha = 1
      pen.fillStyle = color
      pen.beginPath()
      pen.roundRect(0, base - 0.5, Math.max(0, ground), 3.5, 2)
      pen.fill()
      pen.strokeStyle = color
      pen.lineCap = "round"
      pen.lineWidth = 1.1
      pen.beginPath()
      for (let x = 3; x < ground - 2; x += 5.5) {
        const h = 3 + noise(x) * 5
        pen.moveTo(x, base)
        pen.lineTo(x + Math.sin(time / 900 + x) * 1.2 + wind * 9, base - h)
      }
      pen.stroke()

      flowers.forEach((f, i) => {
        const on = f.x < ground - 1
        if (!on && f.grow > 0.55 && !f.shed && !calm) {
          f.shed = true
          const top = base - f.tall * Math.min(1, f.grow)
          for (let k = 0; k < 6; k++) loose.push({ x: f.x + (noise(i * 9 + k) - 0.5) * 12, y: top + (noise(i + k * 7) - 0.5) * 8, vx: 34 + noise(k + i) * 110 + Math.max(0, -beeV) * 0.05, vy: -26 - noise(k * 3 + i) * 46, turn: k, spin: (noise(k + 5 + i) - 0.5) * 9, hue: f.hue, size: 2.2 + noise(k + i * 2) * 2, life: 1 })
        }
        if (on) f.shed = false
        // Up with a little overshoot, down in a hurry.
        f.speed += (((on ? 1 : 0) - f.grow) * (on ? 95 : 150) - f.speed * (on ? 12.5 : 23)) * dt
        f.grow = calm ? +on : Math.max(0, f.grow + f.speed * dt)
        if (f.grow < 0.01) return
        const g = f.grow
        const sway = Math.sin(time / 1100 + i * 0.9) * 1.7 + wind * 26 * Math.exp(-Math.abs(f.x - beeX) / 130)
        const x = f.x + (f.lean + sway) * g
        const y = base - f.tall * g
        pen.strokeStyle = color
        pen.lineWidth = 1.7
        pen.beginPath()
        pen.moveTo(f.x, base)
        pen.quadraticCurveTo(f.x + f.lean * 0.1, base - f.tall * g * 0.55, x, y)
        pen.stroke()
        pen.fillStyle = color
        const leaf = Math.min(1, g * 1.2) * 6 * f.size
        oval(f.x + leaf * 0.75 + f.lean * 0.12, base - f.tall * g * 0.34, leaf, leaf * 0.34, -0.55)
        oval(f.x - leaf * 0.7 + f.lean * 0.2, base - f.tall * g * 0.5, leaf * 0.85, leaf * 0.3, 0.55)
        // The head opens last.
        head(f, x, y, Math.max(0, (g - 0.45) / 0.55))
      })

      for (let i = loose.length - 1; i >= 0; i--) {
        const p = loose[i]
        p.life -= dt * 0.6
        p.vy += (30 - p.vy) * dt * 1.6
        p.vx *= 1 - dt * 0.7
        p.x += (p.vx + Math.sin(time / 170 + i) * 18) * dt
        p.y = Math.min(base - 1, p.y + p.vy * dt)
        p.turn += p.spin * dt
        if (p.life <= 0) {
          loose.splice(i, 1)
          continue
        }
        pen.globalAlpha = Math.min(1, p.life * 2)
        pen.fillStyle = p.hue
        oval(p.x, p.y, p.size, p.size * 0.55, p.turn)
      }
      pen.globalAlpha = 1

      if (bee) {
        const x = Math.max(9, Math.min(W - 9, beeX))
        const y = base - 15 + Math.sin(time / 210) * 2.4 - Math.min(9, Math.abs(beeV) * 0.012)
        const tilt = Math.max(-0.5, Math.min(0.5, beeV * 0.0011))
        pen.save()
        pen.translate(x, y)
        pen.rotate(tilt)
        if (beeV < -30) pen.scale(-1, 1)
        const flap = calm ? 0.4 : Math.sin(time / 17) * 0.55
        pen.fillStyle = "rgb(205 222 235 / 0.85)"
        oval(-2.5, -8, 3.4, 5.6, -0.5 + flap * 0.5)
        oval(2.5, -8.2, 3.2, 5.6, 0.35 + flap * 0.5)
        pen.fillStyle = hues[0]
        oval(0, 0, 8.4, 6.2, 0)
        pen.save()
        pen.beginPath()
        pen.ellipse(0, 0, 8.4, 6.2, 0, 0, Math.PI * 2)
        pen.clip()
        pen.fillStyle = "#231d18"
        pen.fillRect(-5.6, -7, 2.6, 14)
        pen.fillRect(-0.8, -7, 2.6, 14)
        pen.restore()
        pen.fillStyle = "#231d18"
        oval(5.2, -1.1, 1, 1.2, 0)
        pen.strokeStyle = "#231d18"
        pen.lineWidth = 0.9
        pen.beginPath()
        pen.moveTo(5.4, -5)
        pen.quadraticCurveTo(7.4, -9, 9.4, -8.6)
        pen.stroke()
        pen.restore()
      }
    }
    plant()
    beeX = ground = look.current.part * W
    flowers.forEach((f) => (f.grow = f.x < ground - 1 ? 1 : 0))
    const observer = new ResizeObserver(plant)
    observer.observe(el)
    frame = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [density, tints])

  return (
    <label className={cn("block w-full text-foreground", className)}>
      <span className="flex justify-between text-[15px]">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">{format(now)}</span>
      </span>
      <span className="relative mt-2 block h-28 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full text-foreground" />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={now}
          aria-label={label}
          aria-valuetext={format(now)}
          onChange={(e) => {
            const next = Number(e.target.value)
            setOwn(next)
            onValueChange?.(next)
          }}
          className="absolute inset-0 m-0 size-full cursor-grab touch-pan-y opacity-0 active:cursor-grabbing"
        />
      </span>
    </label>
  )
}
