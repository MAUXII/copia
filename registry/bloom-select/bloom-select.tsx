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
  /** Colours of the petals. */
  petals?: string[]
  /** Flowers for each hundred pixels of a line. */
  density?: number
  /** Size of the flowers. */
  size?: number
  /** Keep the flowers as long as the words are selected. */
  stay?: boolean
  className?: string
}

type Kind = "round" | "daisy" | "heart" | "bud"
type Plant = {
  key: string
  x: number
  y: number
  /** 1 grows down from the line, -1 up. */
  way: 1 | -1
  lean: number
  length: number
  bend: number
  kind: Kind
  petals: number
  head: number
  turn: number
  color: string
  heart: string
  leaves: { at: number; side: 1 | -1; size: number }[]
  /** From 0 to 1, and the size it wants to have. */
  grown: number
  speed: number
  wants: boolean
  wait: number
}
type Fly = { x: number; y: number; goal: [number, number]; color: string; seen: number; phase: number }

const PETALS = ["#ff4d3d", "#ffc531", "#ff9bd2", "#8cc4ff", "#8f5bff", "#ff8a1f", "#ffffff"]
const KINDS: Kind[] = ["round", "daisy", "round", "heart", "bud"]
const out = (t: number) => 1 - (1 - t) ** 3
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

/** Select words and flowers grow out from behind them. Let go, and they fold back into the line. */
export function BloomSelect({ children, color = "#2fc45a", textColor = "#ffffff", petals = PETALS, density = 5, size = 1, stay = false, className }: BloomSelectProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const look = useRef({ petals, density, size, stay })
  useEffect(() => {
    look.current = { petals, density, size, stay }
  }, [petals, density, size, stay])

  useEffect(() => {
    const el = root.current
    const board = canvas.current
    const ctx = board?.getContext("2d")
    if (!el || !board || !ctx) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const plants = new Map<string, Plant>()
    let lines: { x: number; y: number; w: number; h: number }[] = []
    let flies: Fly[] = []
    let frame = 0
    let last = 0
    let down = false
    let quiet = 0
    let round = Math.floor(Math.random() * 1e6)
    // Room around the text for flowers on the first and last lines.
    const EDGE = 70

    const plant = (line: (typeof lines)[number], slot: number, way: 1 | -1): Plant => {
      const { petals, size } = look.current
      const row = Math.round(line.y / 4)
      const rnd = seeded(round + slot * 7919 + row * 104729 + (way > 0 ? 13 : 0))
      const kind = KINDS[Math.floor(rnd() * KINDS.length)]
      return {
        key: "",
        x: 0,
        y: way > 0 ? line.y + line.h - 2 : line.y + 2,
        way,
        lean: (rnd() - 0.5) * 1.1,
        length: (12 + rnd() * 22) * size,
        bend: (rnd() - 0.5) * 16 * size,
        kind,
        petals: kind === "daisy" ? 9 + Math.floor(rnd() * 4) : 5 + Math.floor(rnd() * 2),
        head: (kind === "bud" ? 4 : 6.5 + rnd() * 5) * size,
        turn: rnd() * 6.3,
        color: petals[Math.floor(rnd() * petals.length)] ?? "#ff4d3d",
        heart: petals[Math.floor(rnd() * petals.length)] ?? "#ffc531",
        leaves: Array.from({ length: Math.floor(rnd() * 3) }, (_, i) => ({ at: 0.3 + i * 0.3 + rnd() * 0.12, side: rnd() > 0.5 ? 1 : -1, size: (6 + rnd() * 5) * size })),
        grown: 0,
        speed: 1.5 + rnd() * 1.1,
        wants: true,
        wait: rnd() * 0.12,
      }
    }

    const read = () => {
      const selection = document.getSelection()
      const range = selection && selection.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null
      const inside = range && el.contains(range.commonAncestorContainer)
      const box = el.getBoundingClientRect()
      lines = []
      if (inside)
        for (const rect of range.getClientRects()) {
          if (rect.width < 3 || rect.height > 200) continue
          const next = { x: rect.left - box.left, y: rect.top - box.top, w: rect.width, h: rect.height }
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
      for (const line of lines) {
        for (const way of [-1, 1] as const) {
          for (let slot = Math.ceil((line.x + 4) / step); slot * step < line.x + line.w - 2; slot++) {
            const key = `${Math.round(line.y / 4)}/${slot}/${way}`
            seen.add(key)
            let one = plants.get(key)
            if (!one) {
              one = plant(line, slot, way)
              one.key = key
              one.x = slot * step + ((way > 0 ? 0.5 : 0) + Math.sin(slot * 12.9 + line.y) * 0.24) * step
              plants.set(key, one)
            }
            one.wants = true
          }
        }
      }
      for (const [key, one] of plants) if (!seen.has(key)) one.wants = false
      if (!lines.length) round += 1
      if (lines.length && !flies.length && !calm) {
        const l = lines[0]
        flies = [0, 1].slice(0, l.w > 220 ? 2 : 1).map((i) => ({ x: l.x + l.w * (0.2 + i * 0.5), y: l.y, goal: [l.x + l.w * 0.6, l.y - 26] as [number, number], color: look.current.petals[(i * 2 + 2) % look.current.petals.length], seen: 0, phase: i * 2 }))
      }
      quiet = 0
      wake()
    }

    const edge = () => getComputedStyle(el).getPropertyValue("--bloom-line").trim() || "#101010"

    const draw = (p: Plant, line: string) => {
      const g = p.grown
      const stem = out(part(g, 0, 0.55))
      const angle = p.lean + (p.way > 0 ? Math.PI / 2 : -Math.PI / 2)
      const tip = [p.x + Math.cos(angle) * p.length, p.y + Math.sin(angle) * p.length]
      const mid = [p.x + Math.cos(angle) * p.length * 0.5 - Math.sin(angle) * p.bend, p.y + Math.sin(angle) * p.length * 0.5 + Math.cos(angle) * p.bend]
      const at = (t: number) => [(1 - t) ** 2 * p.x + 2 * (1 - t) * t * mid[0] + t * t * tip[0], (1 - t) ** 2 * p.y + 2 * (1 - t) * t * mid[1] + t * t * tip[1]]
      const path = () => {
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        for (let i = 1; i <= 8; i++) ctx.lineTo(...(at((i / 8) * stem) as [number, number]))
      }
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.strokeStyle = line
      ctx.lineWidth = 3.8
      path()
      ctx.stroke()
      ctx.strokeStyle = "#2f9e4a"
      ctx.lineWidth = 2
      path()
      ctx.stroke()
      ctx.strokeStyle = line
      ctx.lineWidth = 1.1
      for (const leaf of p.leaves) {
        const open = out(part(g, 0.25 + leaf.at * 0.3, 0.6 + leaf.at * 0.3))
        if (!open) continue
        const [x, y] = at(leaf.at * stem)
        ctx.save()
        ctx.translate(x, y)
        // The leaf turns away from the stem as it opens.
        ctx.rotate(angle + leaf.side * (0.25 + open * 0.75))
        ctx.scale(open, open)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(leaf.size * 0.5, -leaf.size * 0.42, leaf.size, 0)
        ctx.quadraticCurveTo(leaf.size * 0.5, leaf.size * 0.42, 0, 0)
        ctx.fillStyle = "#3dbb5c"
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      const [x, y] = at(stem)
      const bloom = part(g, 0.45, 1)
      if (!bloom) return
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(p.turn + (1 - out(bloom)) * 0.9)
      ctx.fillStyle = p.color
      if (p.kind === "bud") {
        const r = p.head * out(bloom)
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, 6.3)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
        return
      }
      for (let i = 0; i < p.petals; i++) {
        // One petal after the other.
        const o = out(part(bloom, (i / p.petals) * 0.5, (i / p.petals) * 0.5 + 0.5))
        if (!o) continue
        ctx.save()
        ctx.rotate((i / p.petals) * Math.PI * 2)
        ctx.scale(o, o)
        ctx.beginPath()
        const r = p.head
        if (p.kind === "daisy") ctx.ellipse(r * 0.72, 0, r * 0.56, r * 0.2, 0, 0, 6.3)
        else if (p.kind === "heart") {
          ctx.moveTo(0, 0)
          ctx.bezierCurveTo(r * 0.3, -r * 0.7, r * 1.15, -r * 0.6, r * 0.95, 0)
          ctx.bezierCurveTo(r * 1.15, r * 0.6, r * 0.3, r * 0.7, 0, 0)
        } else ctx.arc(r * 0.62, 0, r * 0.44, 0, 6.3)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      const heart = out(part(bloom, 0.5, 1))
      ctx.beginPath()
      ctx.arc(0, 0, p.head * 0.3 * heart, 0, 6.3)
      ctx.fillStyle = p.heart === p.color ? "#ffc531" : p.heart
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    const paint = (now: number) => {
      const dt = Math.min(0.04, last ? (now - last) / 1000 : 1 / 60)
      last = now
      quiet += dt
      // Let go, wait a moment, and the garden goes back.
      const over = !lines.length || (!look.current.stay && !down && quiet > 0.7)
      let busy = false
      for (const [key, p] of plants) {
        const goal = p.wants && !over ? 1 : 0
        if (goal && p.wait > 0) p.wait -= dt
        else p.grown = calm ? goal : Math.min(1, Math.max(0, p.grown + (goal ? dt * p.speed : -dt * 2.1)))
        if (!goal && p.grown === 0) plants.delete(key)
        if (p.grown !== goal || goal) busy = true
      }
      const width = el.clientWidth + EDGE * 2
      const height = el.clientHeight + EDGE * 2
      const ratio = Math.min(2, devicePixelRatio || 1)
      if (board.width !== Math.round(width * ratio) || board.height !== Math.round(height * ratio)) {
        board.width = Math.round(width * ratio)
        board.height = Math.round(height * ratio)
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, board.width, board.height)
      ctx.setTransform(ratio, 0, 0, ratio, EDGE * ratio, EDGE * ratio)
      ctx.save()
      // The selected lines are cut out, so all grows from behind them.
      if (lines.length) {
        for (const l of lines) {
          ctx.beginPath()
          ctx.rect(-EDGE, -EDGE, width, height)
          ctx.rect(l.x, l.y, l.w, l.h)
          ctx.clip("evenodd")
        }
      }
      const line = edge()
      for (const p of plants.values()) draw(p, line)
      ctx.restore()
      for (const fly of flies) {
        fly.seen = Math.min(1, Math.max(0, fly.seen + (over ? -dt * 1.4 : dt * 1.6)))
        fly.phase += dt
        const l = lines[lines.length - 1]
        if (l && Math.hypot(fly.goal[0] - fly.x, fly.goal[1] - fly.y) < 10) fly.goal = [l.x + Math.random() * l.w, l.y + (Math.random() > 0.5 ? -34 : l.h + 30) + Math.random() * 14]
        if (over) fly.goal = [fly.x + 30, fly.y - 40]
        fly.x += (fly.goal[0] - fly.x) * dt * 1.3 + Math.sin(fly.phase * 5) * 0.5
        fly.y += (fly.goal[1] - fly.y) * dt * 1.3 + Math.cos(fly.phase * 7) * 0.6
        ctx.save()
        ctx.globalAlpha = fly.seen
        ctx.translate(fly.x, fly.y)
        ctx.rotate(Math.sin(fly.phase * 2) * 0.4)
        ctx.strokeStyle = line
        ctx.lineWidth = 1
        ctx.fillStyle = fly.color
        for (const side of [-1, 1]) {
          ctx.save()
          ctx.scale(side * (0.35 + 0.65 * Math.abs(Math.sin(fly.phase * 13))), 1)
          ctx.beginPath()
          ctx.ellipse(4, -2.6, 4.2, 3.4, -0.5, 0, 6.3)
          ctx.ellipse(3, 2.6, 2.8, 2.5, 0.5, 0, 6.3)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
        ctx.beginPath()
        ctx.moveTo(0, -4)
        ctx.lineTo(0, 4)
        ctx.lineWidth = 1.8
        ctx.stroke()
        ctx.restore()
      }
      if (over) flies = flies.filter((f) => f.seen > 0)
      if (busy || flies.length) frame = requestAnimationFrame(paint)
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
    const press = () => void (down = true)
    const release = () => {
      down = false
      quiet = 0
    }
    document.addEventListener("selectionchange", read)
    el.addEventListener("pointerdown", press)
    window.addEventListener("pointerup", release)
    window.addEventListener("pointercancel", release)
    const observer = new ResizeObserver(() => lines.length && read())
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener("selectionchange", read)
      el.removeEventListener("pointerdown", press)
      window.removeEventListener("pointerup", release)
      window.removeEventListener("pointercancel", release)
    }
  }, [])

  return (
    <div
      ref={root}
      className={cn("relative text-foreground [--bloom-line:#101010] selection:bg-(--bloom) selection:text-(--bloom-text) dark:[--bloom-line:#0b0b0b]", className)}
      style={{ ["--bloom" as string]: color, ["--bloom-text" as string]: textColor }}
    >
      {children}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -top-[70px] -left-[70px] h-[calc(100%+140px)] w-[calc(100%+140px)] max-w-none" />
    </div>
  )
}
