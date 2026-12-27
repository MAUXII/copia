"use client"

import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type BloomSelectProps = {
  /** Any text. Select some of it, and it flowers. */
  children: ReactNode
  /** Background of the selected words. */
  color?: string
  /** Colour of the selected words. */
  textColor?: string
  /** Colours of the petals. The place in the list also picks the shape: poppy, dahlia, marigold, forget-me-not, violet, cosmos, daisy, blossom. */
  petals?: string[]
  /** Flowers for each hundred pixels of a line, above and below. */
  density?: number
  /** Size of the flowers. They already follow the height of the text. */
  size?: number
  /** Seconds that a flower stays open before it folds. */
  life?: number
  /** Keep the flowers as long as the words are selected. */
  stay?: boolean
  className?: string
}

type Line = { x: number; y: number; w: number; h: number }
type Plant = {
  x: number
  y: number
  /** Height of the line it grows from. All sizes come from it. */
  unit: number
  angle: number
  length: number
  bend: number
  /** A sprig has leaves and no flower. */
  sprig: boolean
  family: number
  head: number
  turn: number
  dark: boolean
  leaves: { at: number; side: 1 | -1; size: number }[]
  /** From 0 to 1. The same number draws growing and folding. */
  grown: number
  pace: number
  wait: number
  open: number
  rest: number
  folding: boolean
}
type Fly = { x: number; y: number; goal: [number, number]; color: string; unit: number; age: number; seen: number; phase: number }

const PETALS = ["#e3142f", "#f08237", "#f6bd2c", "#a8d4f3", "#7541de", "#eca2e8", "#ffffff", "#f4908a"]
// Number of petals, their width (1 is a circle that touches its neighbours) and the colour of the heart.
const FAMILIES: { petals: number; width: number; heart: string; scale: number }[] = [
  { petals: 6, width: 1.12, heart: "#f8cf4a", scale: 1.12 },
  { petals: 8, width: 1.14, heart: "#fff1e4", scale: 1 },
  { petals: 8, width: 1.16, heart: "#ffe6e0", scale: 1.06 },
  { petals: 5, width: 1.06, heart: "#2465ad", scale: 1.04 },
  { petals: 5, width: 1.02, heart: "#f7d54a", scale: 0.92 },
  { petals: 5, width: 1.12, heart: "#fff1e4", scale: 1.1 },
  { petals: 9, width: 1.02, heart: "#f6bd2c", scale: 0.8 },
  { petals: 5, width: 1.04, heart: "#c93f4e", scale: 0.62 },
]
const GROW = 0.58
const FOLD = 0.42
const EDGE = 96
const out = (t: number) => 1 - (1 - t) ** 3
const pop = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))

/** The same place always gets the same plant, so the garden does not flicker while you select. */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Select words and flowers grow out from behind them. Each one opens petal by petal, waits, and folds back the same way. */
export function BloomSelect({ children, color = "#32cd5a", textColor = "#ffffff", petals = PETALS, density = 5, size = 1, life = 0.7, stay = false, className }: BloomSelectProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const look = useRef({ petals, density, size, life, stay })
  useEffect(() => {
    look.current = { petals, density, size, life, stay }
  }, [petals, density, size, life, stay])

  useEffect(() => {
    const el = root.current
    const board = canvas.current
    const ctx = board?.getContext("2d")
    if (!el || !board || !ctx) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const plants = new Map<string, Plant>()
    // Places that already had their flower in this selection.
    const spent = new Set<string>()
    let lines: Line[] = []
    // The lines that were just left. Their flowers still fold behind them.
    let ghosts: Line[] = []
    let fading = 0
    let flies: Fly[] = []
    let planted = 0
    let frame = 0
    let last = 0
    let left = EDGE
    let right = EDGE
    let round = Math.floor(Math.random() * 1e6)

    // One soft shade for all petals and one for all leaves, in a space where a petal is 1 long.
    const shade = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1)
    shade.addColorStop(0, "rgba(40,0,20,0.34)")
    shade.addColorStop(0.55, "rgba(40,0,20,0.05)")
    shade.addColorStop(0.8, "rgba(255,255,255,0)")
    shade.addColorStop(1, "rgba(255,255,255,0.22)")
    const green = ctx.createLinearGradient(0, 0, 1, 0)
    green.addColorStop(0, "#1c6b3c")
    green.addColorStop(1, "#49b86e")
    const deep = ctx.createLinearGradient(0, 0, 1, 0)
    deep.addColorStop(0, "#17402c")
    deep.addColorStop(1, "#2c7a4a")

    const plant = (line: Line, slot: number, step: number, way: 1 | -1, order: number): Plant => {
      const { petals, size } = look.current
      const row = Math.round(line.y / 4)
      const rnd = seeded(round + slot * 7919 + row * 104729 + (way > 0 ? 13 : 0))
      // Neighbours often share a family, so the colours come in clumps.
      const clump = seeded(round + Math.floor(slot / 3) * 5003 + row * 31 + way)()
      const pick = rnd()
      const family = Math.floor((pick < 0.45 ? clump : rnd()) * petals.length) % petals.length
      const kin = FAMILIES[family % FAMILIES.length]
      const h = line.h
      const x = (slot + 0.5 + (rnd() - 0.5) * 0.8) * step
      const inside = (0.12 + rnd() * 0.3) * h
      const rise = (rnd() ** 1.25 * 0.95 - 0.06) * h * size
      // Near the start of the selection the stems also lean out to the side.
      const side = x - line.x < h * 0.6 ? -0.5 - rnd() * 0.4 : (rnd() - 0.5) * 1.3
      return {
        x: Math.min(line.x + line.w, Math.max(line.x, x)),
        y: way > 0 ? line.y + h - inside : line.y + inside,
        unit: h * size,
        angle: way > 0 ? Math.PI / 2 - side : -Math.PI / 2 + side,
        length: Math.min(1.5 * h * size, (inside + rise) / Math.cos(side)),
        bend: (rnd() - 0.5) * 0.7 * h * size,
        sprig: rnd() < 0.16,
        family,
        head: h * size * kin.scale * (rnd() < 0.28 ? 0.34 + rnd() * 0.12 : 0.52 + rnd() * 0.2),
        turn: rnd() * 6.3,
        dark: rnd() < 0.4,
        leaves: Array.from({ length: Math.floor(rnd() * 2.6) }, (_, i) => ({ at: 0.38 + i * 0.26 + rnd() * 0.14, side: rnd() > 0.5 ? 1 : -1, size: (0.3 + rnd() * 0.22) * h * size })),
        grown: 0,
        pace: 0.82 + rnd() * 0.4,
        // Many words at once still open as a wave.
        wait: Math.min(1.2, order * 0.018) + rnd() * 0.05,
        open: 0,
        rest: 0.65 + rnd() * 0.8,
        folding: false,
      }
    }

    const read = () => {
      const selection = document.getSelection()
      const range = selection && selection.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null
      const inside = range && el.contains(range.commonAncestorContainer)
      const box = el.getBoundingClientRect()
      // The canvas never goes past the page, so it never adds a scroll bar.
      left = Math.max(0, Math.min(EDGE, box.left))
      right = Math.max(0, Math.min(EDGE, document.documentElement.clientWidth - box.right))
      const before = lines
      lines = []
      if (inside)
        for (const rect of range.getClientRects()) {
          if (rect.width < 3 || rect.height > 200) continue
          // The browser paints the whole line, which is often higher than the letters.
          const under = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
          const high = Math.max(rect.height, (under && el.contains(under) && parseFloat(getComputedStyle(under).lineHeight)) || 0)
          const next = { x: rect.left - box.left, y: rect.top + rect.height / 2 - high / 2 - box.top, w: rect.width, h: high }
          const same = lines.find((l) => Math.abs(l.y - next.y) < 6 && next.x <= l.x + l.w + 8 && next.x + next.w >= l.x - 8)
          if (same) {
            const end = Math.max(same.x + same.w, next.x + next.w)
            same.x = Math.min(same.x, next.x)
            same.w = end - same.x
            same.h = Math.max(same.h, next.h)
          } else lines.push(next)
        }
      const seen = new Set<string>()
      const step = 100 / Math.max(0.5, look.current.density)
      let order = 0
      for (const line of lines)
        for (let slot = Math.ceil((line.x - step * 0.3) / step); (slot + 0.7) * step < line.x + line.w; slot++)
          for (const way of [-1, 1] as const) {
            const key = `${round}/${Math.round(line.y / 4)}/${slot}/${way}`
            seen.add(key)
            if (plants.has(key) || spent.has(key) || plants.size > 320) continue
            plants.set(key, plant(line, slot, step, way, order++))
            planted += 1
            if (!calm && (planted === 5 || planted === 34)) {
              const { petals } = look.current
              flies.push({ x: line.x + line.w * 0.7, y: line.y + line.h / 2, goal: [line.x + line.w + line.h, line.y + line.h * 1.9], color: petals[(round + planted) % petals.length], unit: line.h, age: 0, seen: 0, phase: 0 })
            }
          }
      for (const [key, one] of plants) if (!seen.has(key)) one.folding = true
      for (const key of spent) if (!seen.has(key)) spent.delete(key)
      if (!lines.length) {
        round += 1
        planted = 0
        if (before.length) {
          ghosts = before
          fading = 0.55
        }
      }
      wake()
    }

    const draw = (p: Plant, line: string) => {
      const g = p.grown
      if (g <= 0) return
      const u = p.unit
      const ink = Math.max(1, u * 0.055)
      const cos = Math.cos(p.angle)
      const sin = Math.sin(p.angle)
      const tip = [p.x + cos * p.length, p.y + sin * p.length]
      // The bend sits high on the stem, like a joint.
      const mid = [p.x + cos * p.length * 0.62 - sin * p.bend, p.y + sin * p.length * 0.62 + cos * p.bend]
      const at = (t: number) => [(1 - t) ** 2 * p.x + 2 * (1 - t) * t * mid[0] + t * t * tip[0], (1 - t) ** 2 * p.y + 2 * (1 - t) * t * mid[1] + t * t * tip[1]]
      const stem = out(part(g, 0, 0.42))
      const path = new Path2D()
      path.moveTo(p.x, p.y)
      for (let i = 1; i <= 8; i++) path.lineTo(...(at((i / 8) * stem) as [number, number]))
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.strokeStyle = line
      ctx.lineWidth = u * 0.075 + ink * 2
      ctx.stroke(path)
      ctx.strokeStyle = p.dark ? "#256a42" : "#3da565"
      ctx.lineWidth = u * 0.075
      ctx.stroke(path)
      ctx.strokeStyle = line

      const leaf = (x: number, y: number, angle: number, length: number, open: number) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(angle)
        // It comes out thin, seen from the side, and turns over.
        ctx.scale(length * open, length * (0.1 + 0.9 * part(open, 0.35, 1)))
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(0.22, -0.42, 0.66, -0.4, 1, 0)
        ctx.bezierCurveTo(0.66, 0.4, 0.22, 0.42, 0, 0)
        ctx.fillStyle = p.dark ? deep : green
        ctx.fill()
        ctx.restore()
        ctx.lineWidth = ink
        ctx.stroke()
      }
      for (const one of p.leaves) {
        const open = out(part(g, 0.2 + one.at * 0.3, 0.52 + one.at * 0.4))
        if (!open) continue
        const [x, y] = at(one.at * stem)
        leaf(x, y, p.angle + one.side * (0.3 + open * 0.6), one.size, open)
      }
      const [x, y] = at(stem)
      if (p.sprig) {
        const open = out(part(g, 0.35, 0.85))
        if (open) leaf(x, y, Math.atan2(tip[1] - mid[1], tip[0] - mid[0]), u * 0.46, open)
        return
      }
      const { petals } = look.current
      const kin = FAMILIES[p.family % FAMILIES.length]
      const tint = petals[p.family % petals.length]
      // First a ball on the end of the stem.
      const ball = pop(part(g, 0.26, 0.42))
      if (part(g, 0.26, 0.42) <= 0) return
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(p.head, p.head)
      ctx.lineWidth = ink / p.head
      ctx.beginPath()
      ctx.arc(0, 0, 0.27 * ball, 0, 6.3)
      ctx.fillStyle = tint
      ctx.fill()
      ctx.stroke()
      ctx.rotate(p.turn)
      // Then the petals, one after the other, each almost at full size at once.
      const half = Math.sin(Math.PI / kin.petals) * kin.width
      const away = 1 / (1 + half)
      const round = away * half
      const lean = Math.asin(Math.min(0.98, half))
      const begin = 0.4
      const each = 0.46 / kin.petals
      for (let i = 0; i < kin.petals; i++) {
        const t = part(g, begin + i * each, begin + i * each + each * 1.7)
        if (t <= 0) break
        const o = pop(t)
        ctx.save()
        ctx.rotate((i / kin.petals) * Math.PI * 2)
        ctx.scale(o, o)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(away, 0, round, -Math.PI / 2 - lean, Math.PI / 2 + lean)
        ctx.closePath()
        ctx.fillStyle = tint
        ctx.fill()
        ctx.fillStyle = shade
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      // The heart comes last, and it is the first to go.
      const heart = part(g, 0.88, 1)
      if (heart > 0) {
        ctx.beginPath()
        ctx.arc(0, 0, 0.23 * pop(heart), 0, 6.3)
        ctx.fillStyle = kin.heart
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
    }

    const flutter = (fly: Fly, dt: number, line: string) => {
      const u = fly.unit
      fly.age += dt
      fly.phase += dt
      fly.seen = Math.min(1, Math.max(0, fly.seen + (fly.age > 1.9 || !lines.length ? -dt * 2 : dt * 6)))
      if (Math.hypot(fly.goal[0] - fly.x, fly.goal[1] - fly.y) < u * 0.5) fly.goal = [fly.x + (Math.random() - 0.65) * u * 4, fly.y + (Math.random() - 0.35) * u * 2.4]
      fly.x += (fly.goal[0] - fly.x) * dt * 2.2 + Math.sin(fly.phase * 9) * u * 0.018
      fly.y += (fly.goal[1] - fly.y) * dt * 2.2 + Math.cos(fly.phase * 13) * u * 0.03
      ctx.save()
      ctx.globalAlpha = fly.seen
      ctx.translate(fly.x, fly.y)
      ctx.rotate(0.35 + Math.sin(fly.phase * 3) * 0.45)
      ctx.scale(u * 0.36, u * 0.36)
      ctx.strokeStyle = line
      ctx.lineWidth = Math.max(1, u * 0.045) / (u * 0.36)
      ctx.lineCap = "round"
      const wing = 0.25 + 0.75 * Math.abs(Math.cos(fly.phase * 15))
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(side * wing, 1)
        for (const [from, a, b, to] of [
          [0.12, [0.35, 0.95], [1.15, 0.75], [0.72, 0.12]],
          [-0.1, [0.4, -1.05], [1.4, -1], [0.95, -0.08]],
        ] as [number, [number, number], [number, number], [number, number]][]) {
          ctx.beginPath()
          ctx.moveTo(0, from)
          ctx.bezierCurveTo(...a, ...b, ...to)
          ctx.quadraticCurveTo(0.4, 0.05, 0, from)
          ctx.fillStyle = fly.color
          ctx.fill()
          ctx.stroke()
        }
        ctx.restore()
      }
      ctx.lineWidth *= 1.7
      ctx.beginPath()
      ctx.moveTo(0, -0.42)
      ctx.lineTo(0, 0.5)
      ctx.stroke()
      ctx.restore()
    }

    const paint = (now: number) => {
      const dt = Math.min(0.04, last ? (now - last) / 1000 : 1 / 60)
      last = now
      const { life, stay } = look.current
      for (const [key, p] of plants) {
        if (p.folding) p.grown = calm ? 0 : p.grown - (dt / FOLD) * p.pace
        else if (p.wait > 0) p.wait -= dt
        else if (p.grown < 1) p.grown = calm ? 1 : Math.min(1, p.grown + (dt / GROW) * p.pace)
        else {
          p.open += dt
          if (!stay && p.open > life * p.rest) p.folding = true
        }
        if (p.folding && p.grown <= 0) {
          plants.delete(key)
          spent.add(key)
        }
      }
      if (!lines.length) spent.clear()
      fading -= dt
      if (fading <= 0) ghosts = []
      const width = el.clientWidth + left + right
      const height = el.clientHeight + EDGE * 2
      const ratio = Math.min(2, devicePixelRatio || 1)
      if (board.width !== Math.round(width * ratio) || board.height !== Math.round(height * ratio)) {
        board.width = Math.round(width * ratio)
        board.height = Math.round(height * ratio)
        board.style.width = `${width}px`
        board.style.height = `${height}px`
      }
      board.style.left = `${-left}px`
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, board.width, board.height)
      ctx.setTransform(ratio, 0, 0, ratio, left * ratio, EDGE * ratio)
      const line = getComputedStyle(el).getPropertyValue("--bloom-line").trim() || "#1a1418"
      ctx.save()
      // The selected lines are cut out, so all grows from behind them.
      for (const l of [...lines, ...ghosts]) {
        ctx.beginPath()
        ctx.rect(-left, -EDGE, width, height)
        ctx.rect(l.x, l.y, l.w, l.h)
        ctx.clip("evenodd")
      }
      for (const p of plants.values()) draw(p, line)
      ctx.restore()
      for (const fly of flies) flutter(fly, dt, line)
      flies = flies.filter((f) => f.seen > 0)
      if (plants.size || flies.length) frame = requestAnimationFrame(paint)
      else {
        frame = 0
        last = 0
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, board.width, board.height)
      }
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }
    document.addEventListener("selectionchange", read)
    const observer = new ResizeObserver(() => lines.length && read())
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener("selectionchange", read)
    }
  }, [])

  return (
    <div
      ref={root}
      className={cn("relative text-foreground [--bloom-line:#1a1418] selection:bg-(--bloom) selection:text-(--bloom-text) dark:[--bloom-line:#0b090a]", className)}
      style={{ ["--bloom" as string]: color, ["--bloom-text" as string]: textColor }}
    >
      {children}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -top-24 max-w-none" />
    </div>
  )
}
