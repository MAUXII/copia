"use client"

// Rebuilt from the tree through the seasons slider by Wuraola | Product Designer (https://x.com/Wuraoladesigns/status/2127408034708091191).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type SeasonTreeProps = {
  /** Controlled moment of the year: 0 is the start of January, 11 the start of December. Moves in quarters. */
  value?: number
  /** Starting moment when uncontrolled. */
  defaultValue?: number
  /** Called with every new quarter of a month. */
  onValueChange?: (value: number) => void
  /** Twelve month names, January first. */
  months?: string[]
  /** Accessible name of the slider. */
  label?: string
  /** A light breeze moves the leaves. */
  breeze?: boolean
  /** Spring blossom. */
  blossomColor?: string
  /** Summer leaves. */
  leafColor?: string
  /** Autumn leaves in the middle of the crown. */
  autumnColor?: string
  /** Autumn leaves toward the edge of the crown. */
  autumnEdgeColor?: string
  /** Trunk and branches. */
  barkColor?: string
  /** Snow on the branches. */
  snowColor?: string
  /** The month pill and its needle. Defaults to a near black, or a near white in dark. */
  pillColor?: string
  /** Text in the pill. */
  pillTextColor?: string
  className?: string
}

const MONTHS = "January February March April May June July August September October November December".split(" ")
const LAST = 11
const TICK = 7 // px between two ticks, four ticks a month
const MONTH = TICK * 4
const FOLLOW = { type: "spring", stiffness: 170, damping: 26, restDelta: 0.001, restSpeed: 0.001 } as const
const SETTLE = { type: "spring", stiffness: 300, damping: 32 } as const
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/* ---------- growing the tree ---------- */

// Tree units: the trunk stands at x 0, y 0 is the ground and 1 the top of the crown.
const VIEW = { w: 360, h: 282, unit: 256, ground: 270 }
const CROWN = { y: 0.585, rx: 0.47, ry: 0.4, rz: 0.4 }

type Node = { x: number; y: number; z: number; parent: number; kids: number; r: number }
type Tree = { nodes: Node[]; sprites: Float32Array; back: number; count: number }

function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let grown: Tree | null = null

/** Branches that grow toward free light (space colonisation), then leaves and blossom on every twig. */
function growTree(): Tree {
  if (grown) return grown
  const rnd = seeded(41)
  const nodes: Node[] = []
  const add = (x: number, y: number, z: number, parent: number) => {
    nodes.push({ x, y, z, parent, kids: 0, r: 0 })
    if (parent >= 0) nodes[parent].kids++
    return nodes.length - 1
  }
  let at = add(0, -0.01, 0, -1)
  for (let i = 1; i <= 12; i++) at = add(Math.sin(i * 0.5) * 0.003, i * 0.0165, 0, at)
  // Strong limbs fan out of the fork; the rest finds its own way.
  for (const [angle, z, length] of [[-62, 0.1, 9], [-36, -0.35, 13], [-17, 0.3, 14], [1, -0.05, 18], [20, -0.4, 14], [38, 0.25, 13], [60, -0.1, 9]]) {
    let from = at - Math.round(Math.abs(angle) / 26)
    let a = (angle * Math.PI) / 180
    for (let i = 0; i < length; i++) {
      const n = nodes[from]
      a += (rnd() - 0.5) * 0.16 - a * 0.025
      from = add(n.x + Math.sin(a) * 0.017, n.y + Math.cos(a) * 0.017, n.z + z * 0.012, from)
    }
  }

  // Free light: points inside a round crown with a flat underside.
  const lights: { x: number; y: number; z: number; near: number; d: number }[] = []
  while (lights.length < 3400) {
    const x = rnd() * 2 - 1
    const y = rnd() * 2 - 1
    const z = rnd() * 2 - 1
    const flat = Math.hypot(x, z)
    const d = y < 0 ? (flat ** 2.7 + (-y) ** 2.7) ** (1 / 2.7) : Math.hypot(flat, y)
    if (d > 0.985 || rnd() > 0.25 + 0.75 * d) continue
    lights.push({ x: x * CROWN.rx, y: CROWN.y + y * CROWN.ry, z: z * CROWN.rz, near: 0, d: 9 })
  }
  let fresh = 0
  for (let round = 0; round < 90 && nodes.length < 9000; round++) {
    const end = nodes.length
    for (const p of lights) {
      for (let i = fresh; i < end; i++) {
        const n = nodes[i]
        const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2 + (n.z - p.z) ** 2
        if (d < p.d) {
          p.d = d
          p.near = i
        }
      }
    }
    fresh = end
    const pull = new Map<number, [number, number, number]>()
    for (let i = lights.length - 1; i >= 0; i--) {
      const p = lights[i]
      if (p.d < 0.021 ** 2) {
        lights[i] = lights[lights.length - 1]
        lights.pop()
        continue
      }
      const n = nodes[p.near]
      const d = Math.sqrt(p.d)
      const v = pull.get(p.near) ?? [0, 0, 0]
      v[0] += (p.x - n.x) / d
      v[1] += (p.y - n.y) / d
      v[2] += (p.z - n.z) / d
      pull.set(p.near, v)
    }
    if (!pull.size) break
    for (const [i, v] of pull) {
      const n = nodes[i]
      if (n.kids > 3) continue
      const len = Math.hypot(...v) || 1
      const wild = 0.3
      add(
        n.x + (v[0] / len + (rnd() - 0.5) * wild) * 0.0135,
        n.y + (v[1] / len + (rnd() - 0.5) * wild) * 0.0135,
        n.z + (v[2] / len + (rnd() - 0.5) * wild) * 0.0135,
        i,
      )
    }
  }
  // Fine twigs at every end.
  const ends = nodes.map((n, i) => (n.kids === 0 ? i : -1)).filter((i) => i >= 0)
  for (const i of ends) {
    const n = nodes[i]
    const p = nodes[n.parent]
    const a = Math.atan2(n.x - p.x, n.y - p.y)
    for (const side of [-0.6, 0.55]) {
      let from = i
      let b = a + side + (rnd() - 0.5) * 0.5
      for (let k = 0; k < 2; k++) {
        const m = nodes[from]
        from = add(m.x + Math.sin(b) * 0.011, m.y + Math.cos(b) * 0.011, m.z, from)
        b += (rnd() - 0.5) * 0.7
      }
    }
  }
  // Thickness: a branch carries what grows out of it.
  const POWER = 2.15
  for (let i = nodes.length - 1; i > 0; i--) {
    const n = nodes[i]
    if (n.kids === 0) n.r = 1
    nodes[n.parent].r += n.r
  }
  const all = nodes[0].r
  for (const n of nodes) n.r = Math.max(0.00075, 0.043 * (n.r / all) ** (1 / POWER))

  // Leaves in small whorls, blossom in balls. Twelve numbers for each.
  const sprites: number[][] = []
  const patch = (x: number, y: number, f: number) =>
    0.5 + 0.25 * Math.sin(x * f + y * f * 0.7 + 1.3) + 0.25 * Math.sin(y * f * 1.3 - x * f * 0.6 + 4.1)
  // Foliage gathers in boughs: round clumps with gaps between them, each lit from above.
  const boughs: Node[] = []
  const twigs = nodes.filter((n) => n.kids === 0 && n.y > 0.175)
  for (let tries = 0; tries < 9000 && boughs.length < 340; tries++) {
    const t = twigs[Math.floor(rnd() * twigs.length)]
    if (boughs.every((b) => (b.x - t.x) ** 2 + (b.y - t.y) ** 2 * 1.6 + (b.z - t.z) ** 2 * 0.6 > 0.068 ** 2)) boughs.push(t)
  }
  const tufts = nodes.flatMap((n) => {
    if (n.y < 0.175 || n.r > 0.0026 || (n.kids > 0 && rnd() > 0.24)) return []
    let bough = boughs[0]
    let d = 9
    for (const b of boughs) {
      const e = Math.hypot(b.x - n.x, (b.y - n.y) * 1.25, (b.z - n.z) * 0.8)
      if (e < d) {
        d = e
        bough = b
      }
    }
    return rnd() < 1.9 - (d / 0.046) ** 2 ? [{ ...n, bx: clamp((n.x - bough.x) / 0.045, -1, 1), by: clamp((n.y - bough.y) / 0.036, -1, 1) }] : []
  })
  for (const n of tufts) {
    const nx = n.x / CROWN.rx
    const ny = (n.y - CROWN.y) / CROWN.ry
    const nz = n.z / CROWN.rz
    const out = Math.hypot(nx, ny, nz)
    const p = nodes[n.parent]
    const heading = Math.atan2(n.x - p.x + nx * 0.012, n.y - p.y + ny * 0.008 + 0.005)
    // Neighbours in front of it, and above all those over it, take its light.
    let hidden = 0
    for (const o of tufts) {
      const dx = o.x - n.x + 0.012
      const dy = o.y - n.y - 0.014
      if (dx * dx + dy * dy > 0.0016 || o.z < n.z + 0.004) continue
      hidden += (1 - Math.sqrt(dx * dx + dy * dy) / 0.04) * Math.min(1, (o.z - n.z) * 14)
    }
    const open = 1 / (1 + hidden * 0.62)
    // Light from the upper left.
    const light = clamp(0.5 + 0.55 * ((-0.42 * nx + 0.72 * ny + 0.5 * nz) / Math.max(0.6, out)), 0, 1)
    const crest = clamp(0.62 + 0.5 * n.by - 0.24 * n.bx, 0.16, 1.15)
    const level = (0.36 + 0.7 * light) * (0.14 + 0.86 * open) * crest * 1.2
    const near = patch(n.x, n.y, 21) * 0.4 + rnd() * 0.6 // neighbours change around the same time
    const turnNear = patch(n.x + 3, n.y, 26) * 0.25 + rnd() * 0.75
    const hue = clamp(0.3 + nx * 0.2 + nx * nx * 0.55 + (rnd() - 0.5) * 0.6, 0, 1)
    const leaves = 7 + Math.floor(rnd() * 4)
    for (let k = 0; k < leaves; k++) {
      const spread = (k / (leaves - 1) - 0.5) * 4.6 + (rnd() - 0.5) * 0.9
      const angle = heading + spread
      const up = Math.cos(angle + 0.5) * 0.5 + 0.5
      const born = 1.5 + near * 3 + rnd() * 0.5
      sprites.push([
        n.x + (rnd() - 0.5) * 0.014, n.y + (rnd() - 0.5) * 0.014, angle, (0.024 + rnd() * 0.013) * (0.72 + 0.28 * Math.abs(Math.cos(spread / 2))),
        born, 6.3 + turnNear * 1.75 + rnd() * 0.35, 8.9 + rnd() * 1.5 + (1 - near) * 0.25, rnd(),
        rnd() < 0.45 ? 1 : 0, clamp(level * (0.55 + 0.62 * up) * (0.8 + rnd() * 0.4), 0, 1.15), hue, n.z + (rnd() - 0.5) * 0.035 + Math.cos(spread) * 0.012,
      ])
    }
    if (rnd() < 0.9) {
      const flowers = 7 + Math.floor(rnd() * 6)
      for (let k = 0; k < flowers; k++) {
        const a = rnd() * 6.283
        const d = Math.sqrt(rnd()) * 0.023
        sprites.push([
          n.x + Math.sin(a) * d, n.y + Math.cos(a) * d + 0.003, rnd() * 6.283, 0.0095 + rnd() * 0.0065,
          0.7 + patch(n.x, n.y, 15) * 0.8 + rnd() * 1, 0, 3.9 + near * 1.5 + rnd() * 0.6, rnd(),
          2, clamp(level * (0.72 + 0.4 * Math.cos(a + 0.5) * (d / 0.023)) * (0.75 + rnd() * 0.5) + 0.08, 0, 1.1), hue, n.z + 0.012 + rnd() * 0.035,
        ])
      }
    }
  }
  sprites.sort((a, b) => a[11] - b[11])
  const back = sprites.findIndex((s) => s[11] > -0.03)
  grown = { nodes, sprites: new Float32Array(sprites.flat()), back, count: sprites.length }
  return grown
}

/* ---------- painting ---------- */

const PAINT = 3.2 // texture pixels per CSS pixel
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const rgb = (c: number[]) => `rgb(${c.map((v) => Math.round(clamp(v, 0, 255))).join(" ")})`

/** Any CSS colour as [r, g, b], 0 to 255. */
function readColor(color: string) {
  const c = document.createElement("canvas")
  c.width = c.height = 1
  const x = c.getContext("2d", { willReadFrequently: true })!
  x.fillStyle = color
  x.fillRect(0, 0, 1, 1)
  return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3)
}

function sheet(w: number, h: number) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const x = c.getContext("2d")!
  x.lineCap = "round"
  x.lineJoin = "round"
  return [c, x] as const
}

/** Bark and the snow lying on it, as two pictures. */
function paintBranches(tree: Tree, bark: number[], snow: number[]) {
  const [wood, w] = sheet(VIEW.w * PAINT, VIEW.h * PAINT)
  const [cold, s] = sheet(VIEW.w * PAINT, VIEW.h * PAINT)
  const rnd = seeded(7)
  const k = VIEW.unit * PAINT
  const px = (x: number) => (VIEW.w / 2) * PAINT + x * k
  const py = (y: number) => VIEW.ground * PAINT - y * k
  const line = (c: CanvasRenderingContext2D, color: string, width: number, x0: number, y0: number, x1: number, y1: number) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }
  const TRUNK = 13 // nodes that make the trunk, painted on their own
  const order = tree.nodes.map((_, i) => i).slice(TRUNK)
  order.sort((a, b) => tree.nodes[a].z - tree.nodes[b].z)

  const limb = (i: number, pass: number) => {
    const n = tree.nodes[i]
    const p = tree.nodes[n.parent]
    const x0 = px(p.x)
    const y0 = py(p.y)
    const x1 = px(n.x)
    const y1 = py(n.y)
    const width = Math.max(1, n.r * 2 * k)
    const len = Math.hypot(x1 - x0, y1 - y0) || 1
    const ux = (x1 - x0) / len
    const uy = (y1 - y0) / len
    // Across the branch, toward the light on the left.
    const side = uy < 0 ? 1 : -1
    const lx = uy * side
    const ly = -ux * side
    const deep = clamp(0.5 - n.z / 0.8, 0, 1)
    const tone = mix(bark, [bark[0] * 0.5, bark[1] * 0.52, bark[2] * 0.6], deep)
    const shift = (c: CanvasRenderingContext2D, color: string, w2: number, off: number) =>
      line(c, color, w2, x0 + lx * off, y0 + ly * off, x1 + lx * off, y1 + ly * off)
    if (pass === 0) {
      shift(w, rgb(mix(tone, [8, 6, 10], 0.68)), width, 0)
      // What stands in front hides the snow behind it.
      s.globalCompositeOperation = "destination-out"
      shift(s, "#000", width + 0.9, 0)
      s.globalCompositeOperation = "source-over"
    }
    if (pass === 1 && width > 2) shift(w, rgb(mix(tone, [0, 0, 0], 0.22)), width * 0.7, width * 0.12)
    if (pass === 2 && width > 4) shift(w, rgb(mix(tone, [255, 226, 190], 0.1)), width * 0.32, width * 0.2)
    if (pass === 3 && width > 6) {
      for (let r = 0; r < width / 2; r++) {
        const o = (rnd() - 0.5) * 0.86
        w.globalAlpha = 0.15 + rnd() * 0.35
        const dark = rnd() < 0.65
        line(w, dark ? rgb(mix(tone, [0, 0, 0], 0.75)) : rgb(mix(tone, [255, 224, 188], 0.25)), 0.7 + rnd() * 1.1, x0 + lx * o * width, y0 + ly * o * width, x1 + lx * (o + rnd() * 0.06) * width, y1 + ly * o * width)
      }
      w.globalAlpha = 1
    }
    if (pass === 4) {
      // Snow lies on whatever is not upright, and leaves the underside dark.
      const flat = Math.abs(ux)
      if (flat < 0.3 && !(width < 4 && rnd() < 0.35)) return
      const thick = (width < 2.6 ? 1.05 + rnd() * 1.05 : Math.min(7, 1 + width * 0.42)) * (0.75 + rnd() * 0.5)
      const top = -width * 0.4 - thick * 0.25
      line(s, rgb(mix(snow, [70, 76, 100], 0.55)), thick + 0.7, x0, y0 + top + 0.8, x1, y1 + top + 0.8)
      line(s, rgb(mix(snow, [150, 158, 184], 0.42 * deep * deep)), thick * 0.85, x0, y0 + top - 0.2, x1, y1 + top - 0.2)
    }
  }
  // In slices from back to front, so a joint never shows the round end of a stroke.
  for (let from = 0; from < order.length; from += 260) {
    const slice = order.slice(from, from + 260)
    for (let pass = 0; pass < 5; pass++) slice.forEach((i) => limb(i, pass))
  }

  // The trunk: one outline that flares into the ground, with ridged bark inside.
  const foot = py(-0.004)
  const neck = py(tree.nodes[TRUNK - 1].y + 0.012)
  const half = tree.nodes[6].r * k
  const wide = (t: number) => half * (1 + 0.42 * Math.max(0, 1 - t / 0.3) ** 2.2 + 0.1 * Math.max(0, (t - 0.8) / 0.2))
  const edge = (sign: number, t: number) => px(0) + sign * wide(t) * (1 + 0.025 * Math.sin(t * 23 + sign)) + Math.sin(t * 3) * 1.5
  const at = (t: number) => foot + (neck - foot) * t
  w.save()
  w.beginPath()
  for (let i = 0; i <= 30; i++) w.lineTo(edge(-1, i / 30), at(i / 30))
  for (let i = 30; i >= 0; i--) w.lineTo(edge(1, i / 30), at(i / 30))
  w.quadraticCurveTo(px(0.012), foot + 5, px(0), foot + 2)
  w.quadraticCurveTo(px(-0.014), foot + 5, edge(-1, 0), foot)
  w.clip()
  const round = w.createLinearGradient(px(0) - half * 1.2, 0, px(0) + half * 1.2, 0)
  round.addColorStop(0, rgb(mix(bark, [0, 0, 0], 0.45)))
  round.addColorStop(0.3, rgb(mix(bark, [255, 226, 190], 0.1)))
  round.addColorStop(0.62, rgb(mix(bark, [0, 0, 0], 0.3)))
  round.addColorStop(1, rgb(mix(bark, [0, 0, 0], 0.78)))
  w.fillStyle = round
  w.fillRect(0, neck - 2, wood.width, foot - neck + 12)
  for (let i = 0; i < 620; i++) {
    const across = rnd() * 2 - 1
    const t0 = rnd() * 1.05 - 0.05
    const t1 = t0 + 0.04 + rnd() * 0.13
    const dark = rnd() < 0.6
    const spot = (t: number, d: number) => px(0) + (across + d) * wide(t) + Math.sin(t * 3) * 1.5
    w.globalAlpha = 0.18 + rnd() * 0.42
    w.strokeStyle = dark ? rgb(mix(bark, [0, 0, 0], 0.82)) : rgb(mix(bark, [255, 222, 182], 0.3 * (1 - across * 0.7)))
    w.lineWidth = 0.7 + rnd() * (dark ? 1.9 : 1.2)
    w.beginPath()
    w.moveTo(spot(t0, 0), at(t0))
    w.quadraticCurveTo(spot((t0 + t1) / 2, (rnd() - 0.5) * 0.16), at((t0 + t1) / 2), spot(t1, (rnd() - 0.5) * 0.08), at(t1))
    w.stroke()
  }
  w.globalAlpha = 1
  const shade = w.createLinearGradient(0, neck, 0, at(0.55))
  shade.addColorStop(0, "rgb(0 0 0 / .55)")
  shade.addColorStop(1, "rgb(0 0 0 / 0)")
  w.fillStyle = shade
  w.fillRect(0, neck - 2, wood.width, foot - neck)
  w.restore()

  // Drift around the foot.
  for (let i = 0; i < 60; i++) {
    const o = (rnd() * 2 - 1) * 1.55
    s.fillStyle = rgb(mix(snow, [140, 154, 186], rnd() * 0.5))
    s.beginPath()
    s.ellipse(px(0) + o * half, foot + 2 - rnd() * (Math.abs(o) < 1 ? 9 : 4), 2 + rnd() * 5, 1.2 + rnd() * 2.6, 0, 0, 7)
    s.fill()
  }
  return [wood, cold] as const
}

/** Three stamps in greys: a leaf, a narrow folded leaf and a flower. The shader gives them colour. */
function paintStamps() {
  const S = 128
  const [c, x] = sheet(S * 3, S)
  const leaf = (cx: number, half: number) => {
    const shape = () => {
      x.beginPath()
      x.moveTo(cx, 122)
      x.bezierCurveTo(cx - half * 1.25, 96, cx - half * 1.1, 46, cx, 5)
      x.bezierCurveTo(cx + half * 1.1, 46, cx + half * 1.25, 96, cx, 122)
      x.closePath()
    }
    x.save()
    shape()
    x.clip()
    x.fillStyle = "#b4b4b4"
    x.fillRect(cx - 64, 0, 64, S)
    x.fillStyle = "#7e7e7e"
    x.fillRect(cx, 0, 64, S)
    const tip = x.createLinearGradient(0, 0, 0, S)
    tip.addColorStop(0, "rgb(255 255 255 / .38)")
    tip.addColorStop(0.5, "rgb(255 255 255 / 0)")
    tip.addColorStop(1, "rgb(0 0 0 / .5)")
    x.fillStyle = tip
    x.fillRect(cx - 64, 0, S, S)
    x.lineWidth = 2.5
    for (let y = 26; y < 112; y += 14) {
      x.strokeStyle = "rgb(0 0 0 / .2)"
      x.beginPath()
      x.moveTo(cx - half, y - 14)
      x.quadraticCurveTo(cx - half * 0.3, y, cx, y + 6)
      x.quadraticCurveTo(cx + half * 0.3, y, cx + half, y - 14)
      x.stroke()
    }
    x.strokeStyle = "#e6e6e6"
    x.lineWidth = 4
    x.beginPath()
    x.moveTo(cx, 122)
    x.lineTo(cx, 14)
    x.stroke()
    x.restore()
  }
  leaf(64, 27)
  leaf(192, 17)
  for (let i = 0; i < 5; i++) {
    x.save()
    x.translate(320, 64)
    x.rotate((i * Math.PI * 2) / 5)
    const g = x.createRadialGradient(0, 0, 4, 0, -30, 34)
    g.addColorStop(0, "#a6a6a6")
    g.addColorStop(0.55, "#dcdcdc")
    g.addColorStop(1, "#f6f6f6")
    x.fillStyle = g
    x.strokeStyle = "#a8a8a8"
    x.lineWidth = 2
    x.beginPath()
    x.moveTo(0, 0)
    x.bezierCurveTo(-30, -18, -26, -56, -5, -56)
    x.quadraticCurveTo(0, -50, 5, -56)
    x.bezierCurveTo(26, -56, 30, -18, 0, 0)
    x.fill()
    x.stroke()
    x.restore()
  }
  x.fillStyle = "#8c8c8c"
  x.beginPath()
  x.arc(320, 64, 7, 0, 7)
  x.fill()
  return c
}

const LEAF_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place; // x, y, angle, size
layout(location=2) in vec4 when;  // born, turns, drops, random
layout(location=3) in vec4 look;  // stamp, light, hue, depth
uniform vec2 view; uniform vec3 stage; // unit, ground, width
uniform float month, time, wind;
uniform vec3 blossom, leaf, autumn, edge;
out vec2 uv; out vec3 tint; out float fade;
void main(){
  float r = when.w; bool flower = look.x > 1.5;
  float grow = smoothstep(when.x, when.x + (flower ? .55 : .9), month);
  float fall = clamp((month - when.z) / (flower ? .7 : .85), 0., 1.);
  float size = place.w * mix(.25, 1., grow) * step(.001, grow);
  float angle = place.z; vec2 at = place.xy; fade = smoothstep(0., .3, grow);
  if (flower) { size *= 1. - .55 * fall; at.y -= .03 * fall * fall; fade *= 1. - smoothstep(.3, 1., fall); }
  else {
    float ground = -.004 - .02 * fract(r * 91.7);
    float stays = step(r, .07);
    float x = at.x * (1. - .22 * fall * fall) + .03 * fall + sin(fall * 8. + r * 40.) * .035 * fall * (1. - fall * .6);
    at = vec2(x, mix(at.y, ground, fall * fall * (1.7 - .7 * fall)));
    angle += sin(fall * 7. + r * 20.) * 1.6 * fall;
    // One leaf in fourteen makes it to the ground, until the snow. The rest curl up on the way.
    size *= mix(1. - smoothstep(.0, .4, fall), (1. - .2 * fall) * (1. - smoothstep(10.35 + r * 3., 10.6 + r * 3., month)), stays);
  }
  float held = 1. - fall;
  angle += wind * held * (sin(time * 1.7 + at.x * 7. + r * 5.) * .07 + sin(time * 3.1 + r * 30.) * .035);
  at.x += wind * held * sin(time * .9 + at.y * 3.) * .0035 * at.y;
  vec2 box = flower ? corner - .5 : vec2(corner.x - .5, corner.y - .04);
  float c = cos(angle), s = sin(angle);
  vec2 p = at + size * vec2(c * box.x + s * box.y, -s * box.x + c * box.y);
  vec2 px = vec2(stage.z * .5 + p.x * stage.x, stage.y - p.y * stage.x);
  gl_Position = vec4(px / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  uv = vec2((look.x + corner.x) / 3., 1. - corner.y);

  float light = look.y;
  if (flower) { tint = mix(blossom, vec3(1.), .34 * fract(r * 7.)) * mix(vec3(.46, .4, .5), vec3(1.16), smoothstep(0., .8, light)); return; }
  float turned = smoothstep(when.y, when.y + .4, month);
  float young = 1. - smoothstep(0., 2.2, month - when.x);
  vec3 green = mix(leaf, leaf * vec3(1.5, 1.22, .6) + vec3(.06, .05, 0.), clamp(young * .75 + (fract(r * 13.) - .5) * .5 + (light - .55) * .5, 0., 1.));
  float h = look.z + (fract(r * 17.) - .5) * .3;
  vec3 gold = autumn * vec3(1.08, 1.42, 1.1) + vec3(.02, .03, 0.);
  vec3 wine = edge * vec3(.62, .5, 1.25);
  vec3 warm = h < .35 ? mix(gold, autumn, clamp(h / .35, 0., 1.)) : h < .72 ? mix(autumn, edge, (h - .35) / .37) : mix(edge, wine, clamp((h - .72) / .3, 0., 1.));
  tint = mix(green, warm, turned);
  tint = mix(tint, tint * vec3(.72, .62, .55), fall);
  // Shade is cooler, light a little warmer.
  tint *= mix(vec3(.13, .17, .24), vec3(1.5, 1.4, 1.1), pow(clamp(light, 0., 1.), .92));
}`
const LEAF_FS = `#version 300 es
precision mediump float;
uniform sampler2D stamps; in vec2 uv; in vec3 tint; in float fade; out vec4 color;
void main(){
  vec4 t = texture(stamps, uv); if (t.a * fade < .01) discard;
  float l = t.r / max(t.a, .001);
  vec3 c = tint * (.22 + 1.1 * l) + max(l - .74, 0.) * .22 * tint.g;
  color = vec4(c * t.a, t.a) * fade;
}`
const WOOD_VS = `#version 300 es
layout(location=0) in vec2 corner; out vec2 uv;
void main(){ uv = vec2(corner.x, 1. - corner.y); gl_Position = vec4(corner * 2. - 1., 0., 1.); }`
const WOOD_FS = `#version 300 es
precision mediump float;
uniform sampler2D wood, snow; uniform float cover; in vec2 uv; out vec4 color;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec4 w = texture(wood, uv), s = texture(snow, uv);
  float n = noise(uv * vec2(46., 36.)) * .65 + noise(uv * vec2(150., 120.)) * .35;
  s *= smoothstep(n - .12, n + .12, cover * 1.3 - .14);
  color = s + w * (1. - s.a);
}`

type Look = { blossom: string; leaf: string; autumn: string; edge: string; bark: string; snow: string }

/** Sets up WebGL on a canvas and returns what draws one moment of the year. */
function stageTree(canvas: HTMLCanvasElement, look: Look) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true })
  if (!gl) return null
  const tree = growTree()
  const dpr = clamp((devicePixelRatio || 1) * 1.25, 1.5, 3)
  canvas.width = Math.round(VIEW.w * dpr)
  canvas.height = Math.round(VIEW.h * dpr)
  gl.viewport(0, 0, canvas.width, canvas.height)

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, code)
      gl.compileShader(s)
      gl.attachShader(p, s)
      gl.deleteShader(s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(p))
    return p
  }
  const leaves = program(LEAF_VS, LEAF_FS)
  const wood = program(WOOD_VS, WOOD_FS)
  const u = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)

  const textures: WebGLTexture[] = []
  const texture = (unit: number, source: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    const made = gl.createTexture()
    textures.push(made)
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  const [bark, snow] = paintBranches(tree, readColor(look.bark), readColor(look.snow))
  texture(0, paintStamps())
  texture(1, bark)
  texture(2, snow)

  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const data = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, data)
  gl.bufferData(gl.ARRAY_BUFFER, tree.sprites, gl.STATIC_DRAW)
  for (const i of [1, 2, 3]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribDivisor(i, 1)
  }

  gl.useProgram(leaves)
  gl.uniform2f(u(leaves, "view"), VIEW.w, VIEW.h)
  gl.uniform3f(u(leaves, "stage"), VIEW.unit, VIEW.ground, VIEW.w)
  gl.uniform1i(u(leaves, "stamps"), 0)
  for (const name of ["blossom", "leaf", "autumn", "edge"] as const) {
    gl.uniform3fv(u(leaves, name), readColor(look[name]).map((v) => v / 255))
  }
  const monthAt = u(leaves, "month")
  const timeAt = u(leaves, "time")
  const windAt = u(leaves, "wind")
  gl.useProgram(wood)
  gl.uniform1i(u(wood, "wood"), 1)
  gl.uniform1i(u(wood, "snow"), 2)
  const coverAt = u(wood, "cover")
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const range = (from: number, count: number) => {
    gl.useProgram(leaves)
    for (const i of [1, 2, 3]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, from * 48 + (i - 1) * 16)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
  }
  const draw = (month: number, time: number, wind: number) => {
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(leaves)
    gl.uniform1f(monthAt, month)
    gl.uniform1f(timeAt, time)
    gl.uniform1f(windAt, wind)
    range(0, tree.back)
    gl.useProgram(wood)
    gl.uniform1f(coverAt, Math.max(1 - clamp((month - 0.6) / 2.2, 0, 1), clamp((month - 10) / 0.9, 0, 1)))
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    range(tree.back, tree.count - tree.back)
  }
  const dispose = () => {
    textures.forEach((t) => gl.deleteTexture(t))
    ;[quad, data].forEach((b) => gl.deleteBuffer(b))
    ;[leaves, wood].forEach((p) => gl.deleteProgram(p))
  }
  return { draw, dispose }
}

/* ---------- the piece ---------- */

/**
 * A tree and a ruler of months. Scrub the ruler and thousands of leaves change, each at its
 * own moment: snow melts, blossom opens, leaves come, turn, fall, and it snows again.
 */
export function SeasonTree({
  value,
  defaultValue = 0,
  onValueChange,
  months = MONTHS,
  label = "Month",
  breeze = true,
  blossomColor = "#eba9bf",
  leafColor = "#43761f",
  autumnColor = "#e8671a",
  autumnEdgeColor = "#cc2224",
  barkColor = "#6b4f3a",
  snowColor = "#f4f7fc",
  pillColor,
  pillTextColor,
  className,
}: SeasonTreeProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultValue)
  const target = clamp(Math.round((value ?? own) * 4) / 4, 0, LAST)
  const month = useMotionValue(target)
  const [name, setName] = useState(Math.floor(target))
  const canvas = useRef<HTMLCanvasElement>(null)
  const grab = useRef<{ id: number; x: number; from: number; last: number; at: number; speed: number } | null>(null)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (grab.current) return
    const run = animate(month, target, reduce ? { duration: 0 } : FOLLOW)
    return () => run.stop()
  }, [month, target, reduce])
  useMotionValueEvent(month, "change", (m) => setName(clamp(Math.floor(m + 0.02), 0, LAST)))

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const look = { blossom: blossomColor, leaf: leafColor, autumn: autumnColor, edge: autumnEdgeColor, bark: barkColor, snow: snowColor }
    let stage = stageTree(el, look)
    let frame = 0
    let seen = false
    let drawn = -1
    const wind = breeze && !reduce ? 1 : 0
    const loop = (now: number) => {
      const m = clamp(month.get(), 0, LAST)
      if (wind || m !== drawn) stage?.draw(m, now / 1000, wind)
      drawn = m
      if (seen) frame = requestAnimationFrame(loop)
    }
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      seen = entry.isIntersecting
      if (seen) frame = requestAnimationFrame(loop)
    })
    view.observe(el)
    const lost = (e: Event) => {
      e.preventDefault()
      stage = null
    }
    const back = () => {
      stage = stageTree(el, look)
      drawn = -1
    }
    el.addEventListener("webglcontextlost", lost)
    el.addEventListener("webglcontextrestored", back)
    return () => {
      seen = false
      cancelAnimationFrame(frame)
      view.disconnect()
      stage?.dispose()
      el.removeEventListener("webglcontextlost", lost)
      el.removeEventListener("webglcontextrestored", back)
    }
  }, [month, reduce, breeze, blossomColor, leafColor, autumnColor, autumnEdgeColor, barkColor, snowColor])

  const change = (next: number) => {
    const to = clamp(Math.round(next * 4) / 4, 0, LAST)
    if (to === target) return
    if (value === undefined) setOwn(to)
    onValueChange?.(to)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || grab.current) return
    month.stop()
    grab.current = { id: event.pointerId, x: event.clientX, from: month.get(), last: event.clientX, at: event.timeStamp, speed: 0 }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // A scripted event has no live pointer to capture.
    }
    setHeld(true)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (g?.id !== event.pointerId) return
    const r = event.currentTarget.getBoundingClientRect()
    const px = (MONTH * r.width) / event.currentTarget.offsetWidth
    const dt = Math.max(1, event.timeStamp - g.at)
    g.speed = g.speed * 0.7 + (-(event.clientX - g.last) / px / dt) * 0.3
    g.last = event.clientX
    g.at = event.timeStamp
    let next = g.from - (event.clientX - g.x) / px
    // The ruler pulls back past its ends.
    if (next < 0) next *= 0.25
    if (next > LAST) next = LAST + (next - LAST) * 0.25
    month.set(next)
    change(next)
  }
  const drop = (event: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (g?.id !== event.pointerId) return
    grab.current = null
    setHeld(false)
    // A flick coasts, then settles on a tick.
    const speed = event.timeStamp - g.at > 80 ? 0 : g.speed
    const rest = clamp(Math.round((month.get() + speed * 160) * 4) / 4, 0, LAST)
    animate(month, rest, reduce ? { duration: 0 } : { ...FOLLOW, velocity: speed * 1000 })
    change(rest)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: target + 0.25,
      ArrowUp: target + 0.25,
      ArrowLeft: target - 0.25,
      ArrowDown: target - 0.25,
      PageUp: target + 1,
      PageDown: target - 1,
      Home: 0,
      End: LAST,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    change(moves[event.key])
  }

  return (
    <div
      className={cn(
        "relative h-[374px] w-[360px] overflow-hidden rounded-[28px] bg-muted text-foreground select-none",
        "[--tree-pill-text:#f4f4f0] [--tree-pill:#18241d] dark:[--tree-pill-text:#18241d] dark:[--tree-pill:#f4f4f0]",
        className,
      )}
      style={{ "--tree-pill": pillColor, "--tree-pill-text": pillTextColor } as CSSProperties}
    >
      <span
        aria-hidden
        className="absolute top-[266px] left-1/2 h-5 w-[210px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(0_0_0/.3),rgb(0_0_0/.1)_50%,transparent)] dark:bg-[radial-gradient(closest-side,rgb(0_0_0/.6),rgb(0_0_0/.25)_50%,transparent)]"
      />
      <canvas ref={canvas} aria-hidden className="absolute top-2 left-0" style={{ width: VIEW.w, height: VIEW.h }} />

      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={LAST}
        aria-valuenow={target}
        aria-valuetext={`${months[Math.floor(target)]}, week ${Math.round((target % 1) * 4) + 1}`}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={drop}
        onPointerCancel={drop}
        className={cn(
          "absolute inset-x-3 bottom-2.5 h-[76px] touch-none rounded-2xl focus-visible:outline-2 focus-visible:outline-foreground/50",
          held ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        {Array.from({ length: LAST * 4 + 1 }, (_, i) => (
          <Tick key={i} i={i} month={month} letter={i % 4 === 0 ? months[i / 4]?.[0] : undefined} />
        ))}
        <span aria-hidden className="absolute top-3 left-1/2 h-[43px] w-0.5 -translate-x-1/2 rounded-full bg-(--tree-pill)" />
        <Pill text={months[name]} reduce={reduce} />
      </div>
    </div>
  )
}

/** The month on the needle. Its width springs to the new word. */
function Pill({ text, reduce }: { text: string; reduce: boolean }) {
  const word = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = word.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={width === null ? undefined : { width: width + 24 }}
      transition={reduce ? { duration: 0 } : SETTLE}
      className="absolute top-0 left-1/2 flex h-[22px] justify-center overflow-hidden rounded-full bg-(--tree-pill) text-[12px] leading-[22px] font-medium text-(--tree-pill-text)"
      style={{ x: "-50%" }}
    >
      <span ref={word} className="shrink-0 self-start whitespace-nowrap">
        {text}
      </span>
    </motion.span>
  )
}

/** One mark of the ruler: tallest at the needle, lower and fainter with distance. */
function Tick({ i, month, letter }: { i: number; month: MotionValue<number>; letter?: string }) {
  const away = (m: number) => Math.abs(i - m * 4)
  const x = useTransform(month, (m) => (i / 4 - m) * MONTH)
  // Rounded, so the server and the browser print the same digits.
  const scaleY = useTransform(month, (m) => +(0.2 + 0.8 * Math.max(0, 1 - away(m) / 24) ** 1.35).toFixed(3))
  const opacity = useTransform(month, (m) => clamp(1.12 - away(m) / 23, 0, 1))
  const letterOpacity = useTransform(month, (m) => clamp((away(m) - 0.8) / 1.4, 0, 1))
  return (
    <motion.span aria-hidden className="absolute bottom-0 left-1/2 h-[45px] w-0" style={{ x, opacity }}>
      <motion.span
        className="absolute bottom-[21px] left-[-.75px] h-6 w-[1.5px] origin-bottom rounded-full bg-foreground/30"
        style={{ scaleY }}
      />
      {letter && (
        <motion.span className="absolute bottom-0 left-0 -translate-x-1/2 text-[12px] leading-4 text-muted-foreground" style={{ opacity: letterOpacity }}>
          {letter}
        </motion.span>
      )}
    </motion.span>
  )
}
