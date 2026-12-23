"use client"

// Rebuilt from the signal tuner by rebekah farr (https://x.com/bekhovsgun/status/2118940937317495229).

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { cn } from "@/lib/utils"

export type SignalTunerProps = {
  /** Frequency on the dial, 50 to 180. Leave unset to let the tuner keep its own. */
  value?: number
  /** Frequency it starts at when uncontrolled. */
  defaultValue?: number
  /** Called while the dial turns. */
  onValueChange?: (value: number) => void
  /** Whether it is switched on. Leave unset to let the tuner keep its own. */
  on?: boolean
  /** Whether it starts switched on when uncontrolled. */
  defaultOn?: boolean
  /** Called when the switch flips. */
  onPowerChange?: (on: boolean) => void
  /** Frequencies marked on the scale. Let go near one and the dial falls into it. */
  stations?: number[]
  /** Name printed on the front. */
  label?: string
  /** Enamel of the case. */
  caseColor?: string
  /** Piping around the front. */
  trimColor?: string
  /** Face of the dial. */
  dialColor?: string
  /** Pointer on the dial, and the station marks. */
  pointerColor?: string
  /** Trace and glow of the scope. */
  traceColor?: string
  /** Extra classes. The tuner fills the width it is given. */
  className?: string
}

const MIN = 50
const MAX = 180
/** Dial degrees per MHz, with 110 straight up. */
const DEG = 2.06
const NONE: number[] = []

// All drawing is in the reference's own pixels; this is the part of it we show.
const VIEW = { x: 36, y: 18, w: 1094, h: 730 }
const DIAL = { x: 806, y: 342, r: 156, face: 140 }
const LEVER = { x: 342, y: 576 }
const SCOPE = { x: 350, y: 325, w: 201, h: 178 }
const INK = "#2e1f18"

/** Trace: px of wavelength at 1 MHz, height and drift, all measured from the clip. */
const WAVE = { length: 12430, height: 51, speed: 53 }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const angleOf = (mhz: number) => (mhz - 110) * DEG
const pct = (v: number, of: number) => `${(v / of) * 100}%`

type Ctx = CanvasRenderingContext2D
type Colors = { body: string; trim: string; dial: string; pointer: string; trace: string }

/** Small repeatable noise, so the case is worn the same way every time. */
function random(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function rounded(x: number, y: number, x2: number, y2: number, r: number) {
  const p = new Path2D()
  p.roundRect(x, y, x2 - x, y2 - y, r)
  return p
}

function circle(x: number, y: number, r: number) {
  const p = new Path2D()
  p.arc(x, y, r, 0, Math.PI * 2)
  return p
}

/** The bulged glass of a picture tube. */
function tube(grow = 0) {
  const p = new Path2D()
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const x = SCOPE.x + Math.sign(c) * Math.abs(c) ** 0.46 * (SCOPE.w + grow)
    const y = SCOPE.y + Math.sign(s) * Math.abs(s) ** 0.46 * (SCOPE.h + grow)
    if (i) p.lineTo(x, y)
    else p.moveTo(x, y)
  }
  p.closePath()
  return p
}

/** A blurred copy of a shape. Shadows blur in every browser, `filter` does not. */
function soft(c: Ctx, shape: Path2D, blur: number, color: string, dx = 0, dy = 0, rule: CanvasFillRule = "nonzero") {
  const k = c.getTransform().a
  c.save()
  c.shadowColor = color
  c.shadowBlur = blur * k
  c.shadowOffsetX = (4000 + dx) * k
  c.shadowOffsetY = dy * k
  c.translate(-4000, 0)
  c.fillStyle = "#000"
  c.fill(shape, rule)
  c.restore()
}

/** Shade falling inwards from the edge of a shape. */
function inner(c: Ctx, shape: Path2D, blur: number, color: string, dx = 0, dy = 0) {
  const ring = new Path2D()
  ring.rect(-400, -400, 2000, 1600)
  ring.addPath(shape)
  c.save()
  c.clip(shape)
  soft(c, ring, blur, color, dx, dy, "evenodd")
  c.restore()
}

function vertical(c: Ctx, y: number, y2: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y, 0, y2)
  for (const [at, color] of stops) g.addColorStop(at, color)
  return g
}

/** Letters a little narrower than the page's font, like printed instrument lettering. */
function print(c: Ctx, text: string, x: number, y: number, size: number, o: { family: string; weight?: number; gap?: number; lean?: number; align?: "center" | "left" | "right" }) {
  const squeeze = 0.84
  c.save()
  c.font = `${o.weight ?? 500} ${size}px ${o.family}`
  c.textBaseline = "middle"
  const gap = o.gap ?? 0
  const widths = Array.from(text, (ch) => c.measureText(ch).width + gap)
  const total = widths.reduce((a, b) => a + b, 0) - gap
  c.translate(x, y)
  c.transform(squeeze, 0, -(o.lean ?? 0), 1, 0, 0)
  let at = o.align === "left" ? 0 : o.align === "right" ? -total : -total / 2
  Array.from(text).forEach((ch, i) => {
    c.fillText(ch, at, 0)
    at += widths[i]
  })
  c.restore()
}

function grain() {
  const tile = document.createElement("canvas")
  tile.width = tile.height = 256
  const c = tile.getContext("2d")
  if (!c) return tile
  const next = random(7)
  const image = c.createImageData(256, 256)
  for (let i = 0; i < image.data.length; i += 4) {
    const v = next() * 255
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v
    image.data[i + 3] = 255
  }
  c.putImageData(image, 0, 0)
  return tile
}

function screw(c: Ctx, x: number, y: number, r: number, turn: number) {
  const head = circle(x, y, r)
  soft(c, circle(x, y, r + 1), 5, "rgba(20,10,4,.75)", 0, 2)
  c.fillStyle = "#1c140f"
  c.fill(circle(x, y, r + 1.4))
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r)
  g.addColorStop(0, "#a89a86")
  g.addColorStop(0.55, "#7d6f5f")
  g.addColorStop(1, "#4a3e33")
  c.fillStyle = g
  c.fill(head)
  inner(c, head, r * 0.25, "rgba(255,240,215,.45)", 0, 1.4)
  c.save()
  c.clip(head)
  c.translate(x, y)
  c.rotate(turn)
  c.fillStyle = "#17100c"
  c.fillRect(-r, -r * 0.13, r * 2, r * 0.26)
  c.fillStyle = "rgba(255,240,215,.35)"
  c.fillRect(-r, r * 0.13, r * 2, r * 0.07)
  c.restore()
}

/** Everything that never moves. */
function paintBody(c: Ctx, color: Colors, family: string, label: string, stations: number[]) {
  // Contact shadow on whatever it stands on.
  const ground = new Path2D()
  ground.ellipse(583, 718, 470, 5, 0, 0, 7)
  soft(c, ground, 16, "rgba(20,12,6,.42)", 0, 2)
  // Feet, and the louvres seen edge on at both sides.
  for (const x of [128, 946]) {
    const foot = rounded(x, 660, x + 94, 720, 9)
    c.fillStyle = vertical(c, 690, 720, [[0, "#050302"], [0.6, "#171210"], [1, "#0a0706"]])
    c.fill(foot)
  }
  for (let i = 0; i < 7; i++) {
    const y = 176 + i * 28
    for (const side of [-1, 1]) {
      const edge = side < 0 ? 56 : 1110
      const fin = new Path2D()
      fin.moveTo(edge, y - 13)
      fin.quadraticCurveTo(edge + side * 10, y + 4, edge + side * 9, y + 11)
      fin.lineTo(edge, y + 13)
      c.fillStyle = color.body
      c.fill(fin)
      c.fillStyle = vertical(c, y - 13, y + 13, [[0, "rgba(255,245,225,.25)"], [0.6, "rgba(40,24,10,.25)"], [1, "rgba(20,10,4,.85)"]])
      c.fill(fin)
    }
  }

  const shell = rounded(55, 28, 1111, 694, 88)
  const piping = rounded(80, 65, 1086, 656, 64)
  const plate = rounded(95, 81, 1071, 640, 50)
  c.fillStyle = color.body
  c.fill(shell)
  // The rim rolls away from the light: bright on top, brown underneath.
  c.fillStyle = vertical(c, 28, 694, [[0, "rgba(90,70,45,.35)"], [0.02, "rgba(255,240,215,.12)"], [0.06, "rgba(60,42,22,.1)"], [0.4, "rgba(50,34,18,.36)"], [0.93, "rgba(45,28,12,.52)"], [0.975, "rgba(40,24,10,.6)"], [0.982, "rgba(14,7,2,.86)"], [1, "rgba(24,14,6,.8)"]])
  c.fill(shell)
  inner(c, shell, 14, "rgba(30,16,6,.7)", -3, -3)
  inner(c, shell, 5, "rgba(255,244,222,.4)", 0, 3)
  soft(c, piping, 9, "rgba(24,10,4,.7)", 0, 2)

  // The piping is a glossy cord.
  c.fillStyle = color.trim
  c.fill(piping)
  inner(c, piping, 7, "rgba(0,0,0,.95)", 0, -1)
  c.save()
  c.lineWidth = 2.4
  c.strokeStyle = vertical(c, 65, 656, [[0, "rgba(255,190,200,.34)"], [0.2, "rgba(255,190,200,.12)"], [1, "rgba(255,190,200,.1)"]])
  c.stroke(rounded(86, 70, 1080, 651, 59))
  c.restore()
  soft(c, plate, 4, "rgba(0,0,0,.95)")

  // The front plate, lit from the upper left.
  c.save()
  c.clip(plate)
  c.fillStyle = color.body
  c.fillRect(90, 76, 990, 570)
  const lamp = c.createRadialGradient(330, 60, 40, 500, 330, 760)
  lamp.addColorStop(0, "rgba(255,240,214,.5)")
  lamp.addColorStop(0.3, "rgba(255,236,208,.18)")
  lamp.addColorStop(0.62, "rgba(70,46,24,.08)")
  lamp.addColorStop(1, "rgba(60,36,16,.42)")
  c.fillStyle = lamp
  c.fillRect(90, 76, 990, 570)
  // Enamel is never one flat tone.
  const next = random(41)
  for (let i = 0; i < 60; i++) {
    const x = 95 + next() * 976
    const y = 81 + next() * 560
    const r = 40 + next() * 110
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    const tone = next() > 0.5 ? "255,240,215" : "92,62,34"
    g.addColorStop(0, `rgba(${tone},.055)`)
    g.addColorStop(1, `rgba(${tone},0)`)
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  c.restore()
  inner(c, plate, 26, "rgba(84,50,22,.5)")
  inner(c, plate, 4, "rgba(255,246,228,.6)", 2, 2)
  inner(c, plate, 3, "rgba(40,20,8,.6)", -1, -1)

  // Fine grain over the metal, one device pixel a grain.
  c.save()
  c.clip(shell)
  c.globalCompositeOperation = "soft-light"
  c.globalAlpha = 0.16
  const speck = c.createPattern(grain(), "repeat")
  if (speck) {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = speck
    c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  }
  c.restore()
  // Chips along the edges, where the enamel meets the cord.
  c.fillStyle = "rgba(58,34,18,.42)"
  for (let i = 0; i < 34; i++) {
    const along = next()
    const low = next() > 0.35
    const x = low ? 130 + along * 900 : next() > 0.5 ? 97 : 1069
    const y = low ? (next() > 0.3 ? 638 : 83) : 130 + along * 460
    c.beginPath()
    c.ellipse(x, y, 0.5 + next() * (low ? 2.2 : 0.8), 0.4 + next() * (low ? 0.7 : 2), 0, 0, 7)
    c.fill()
  }

  screw(c, 124, 111, 16.5, 0.66)
  screw(c, 1042, 111, 16.5, 0.35)
  screw(c, 125, 609, 16.5, -0.72)
  screw(c, 1042, 609, 16.5, 0.6)

  // Scope bezel: a raised lip in the plate, then dark cast metal.
  const lip = rounded(121, 121, 577, 526, 34)
  soft(c, lip, 7, "rgba(255,245,226,.5)", 0, 1)
  soft(c, rounded(125, 125, 573, 522, 30), 5, "rgba(50,28,12,.75)", 0, 1)
  const bezel = rounded(128, 128, 570, 518, 27)
  c.fillStyle = "#292524"
  c.fill(bezel)
  c.fillStyle = vertical(c, 128, 518, [[0, "rgba(120,110,108,.12)"], [0.12, "rgba(0,0,0,.12)"], [0.75, "rgba(110,102,100,.12)"], [1, "rgba(165,155,148,.34)"]])
  c.fill(bezel)
  inner(c, bezel, 4, "rgba(190,178,170,.4)", 0, -2)
  inner(c, bezel, 5, "rgba(0,0,0,.9)", 0, 3)
  const well = tube(11)
  soft(c, well, 12, "rgba(0,0,0,.95)", 0, -3)
  soft(c, well, 5, "rgba(170,160,150,.3)", 0, 3)
  c.fillStyle = "#080a07"
  c.fill(well)
  screw(c, 154, 162, 11, 0.75)
  screw(c, 545, 162, 11, -0.8)
  screw(c, 154, 492, 11, -0.72)
  screw(c, 545, 492, 11, -0.75)

  // The scale.
  c.strokeStyle = INK
  c.fillStyle = INK
  c.lineCap = "butt"
  for (let mhz = MIN; mhz <= MAX; mhz++) {
    const ten = mhz % 10 === 0
    const five = mhz % 5 === 0
    const a = (angleOf(mhz) * Math.PI) / 180
    const [sx, sy] = [Math.sin(a), -Math.cos(a)]
    const [from, to] = ten ? [172, 196] : five ? [172, 185] : [172, 180]
    c.lineWidth = ten ? 2.8 : 1.7
    c.globalAlpha = ten ? 0.95 : 0.8
    c.beginPath()
    c.moveTo(DIAL.x + sx * from, DIAL.y + sy * from)
    c.lineTo(DIAL.x + sx * to, DIAL.y + sy * to)
    c.stroke()
    // Numbers sit just outside, a little further where they are wide.
    if (ten) print(c, String(mhz), DIAL.x + sx * (mhz < 100 ? 221 : 229), DIAL.y + sy * 218, 26, { family, weight: 600, gap: 1 })
  }
  c.globalAlpha = 1
  for (const mhz of stations) {
    const a = (angleOf(clamp(mhz, MIN, MAX)) * Math.PI) / 180
    c.fillStyle = color.pointer
    c.fill(circle(DIAL.x + Math.sin(a) * 164, DIAL.y - Math.cos(a) * 164, 4))
  }
  c.fillStyle = INK
  print(c, "MHz", DIAL.x, 527, 25, { family, weight: 600, gap: 2.4 })
  print(c, "POWER", 288, 575, 21, { family, weight: 600, gap: 2.2, align: "right" })
  print(c, "ON", 393, 563, 21, { family, weight: 600, gap: 2.2, align: "left" })
  print(c, "OFF", 393, 593, 21, { family, weight: 600, gap: 2.2, align: "left" })
  // The name sits between two rules that give way to a longer one.
  c.save()
  const name = label.toUpperCase()
  c.font = `800 34px ${family}`
  const wide = Array.from(name).reduce((sum, ch) => sum + c.measureText(ch).width + 4.5, 0) * 0.84
  const squash = Math.min(1, 330 / wide)
  c.translate(808, 583)
  c.scale(squash, squash)
  print(c, name, 0, 0, 34, { family, weight: 800, gap: 4.5, lean: 0.2 })
  c.restore()
  const half = (wide * squash) / 2 + 18
  c.globalAlpha = 0.85
  if (half < 200) {
    c.fillRect(597, 581, 808 - half - 597, 2.4)
    c.fillRect(808 + half, 581, 1021 - 808 - half, 2.4)
  }
  c.globalAlpha = 1

  // Shade the dial throws on the plate.
  const knob = circle(DIAL.x, DIAL.y, DIAL.r)
  soft(c, knob, 46, "rgba(44,24,8,.6)", 8, 26)
  soft(c, knob, 12, "rgba(30,14,4,.75)", 2, 6)

  // Switch: washer, nut, and the dark slot the lever swings in.
  const { x, y } = LEVER
  const steel = (r: number, tone: string, light: string, turn: number) => {
    const g = c.createConicGradient(turn, x, y)
    g.addColorStop(0, tone)
    g.addColorStop(0.16, light)
    g.addColorStop(0.32, tone)
    g.addColorStop(0.62, "#3a3028")
    g.addColorStop(0.8, light)
    g.addColorStop(1, tone)
    c.fillStyle = g
    c.fill(circle(x, y, r))
  }
  soft(c, circle(x, y, 37), 14, "rgba(30,14,4,.8)", 2, 7)
  steel(37, "#7a6c5d", "#b5a793", 2.2)
  inner(c, circle(x, y, 37), 3, "rgba(255,244,224,.5)", 1, 1.5)
  c.fillStyle = "rgba(20,12,8,.85)"
  c.fill(circle(x, y, 30))
  steel(28.5, "#8b7d6d", "#d2c6b2", 2.6)
  c.fillStyle = "#3b3029"
  c.fill(circle(x, y, 21))
  c.fillStyle = "#0d0907"
  c.fill(circle(x, y, 19))
  inner(c, circle(x, y, 21), 3, "rgba(230,214,190,.5)", 0, -1.5)
}

/** The brushed face of the dial. The light stays put while the dial turns, so it is drawn once. */
function paintFace(c: Ctx, color: string) {
  const { x, y, face } = DIAL
  const disc = circle(x, y, face)
  c.fillStyle = color
  c.fill(disc)
  c.save()
  c.clip(disc)
  // Lathe marks throw the light back as two pairs of soft wedges.
  const g = c.createConicGradient(0, x, y)
  const lobes: [number, number][] = [[0, 0.02], [0.09, 0.05], [0.14, 0.17], [0.2, 0.1], [0.29, 0.12], [0.36, 0.09], [0.43, 0.01], [0.56, 0.02], [0.64, 0.13], [0.7, 0.09], [0.78, 0.13], [0.86, 0.05], [1, 0.02]]
  for (const [at, a] of lobes) g.addColorStop(at, `rgba(214,204,206,${a})`)
  c.fillStyle = g
  c.fillRect(x - face, y - face, face * 2, face * 2)
  const next = random(19)
  for (let i = 0; i < 420; i++) {
    const r = 5 + next() * (face - 7)
    const from = next() * Math.PI * 2
    c.lineWidth = 0.3 + next() * 0.7
    c.strokeStyle = next() > 0.45 ? `rgba(255,248,240,${0.012 + next() * 0.035})` : `rgba(0,0,0,${0.05 + next() * 0.1})`
    c.beginPath()
    c.arc(x, y, r, from, from + 0.25 + next() * 1.6)
    c.stroke()
  }
  c.restore()
  inner(c, disc, 9, "rgba(0,0,0,.75)", 0, -3)
  c.lineWidth = 1.6
  c.strokeStyle = "rgba(196,186,178,.26)"
  c.stroke(circle(x, y, face - 1.5))
  c.lineWidth = 2.4
  c.strokeStyle = "rgba(0,0,0,.8)"
  c.stroke(circle(x, y, face + 0.6))
}

const TEETH = 84

/** The parts that move: the knurled dial with its pointer, and the lever. */
function paintParts(c: Ctx, face: HTMLCanvasElement, color: Colors, degrees: number, lever: number) {
  const { x, y, r } = DIAL
  const turn = (degrees * Math.PI) / 180
  c.fillStyle = "#15110d"
  c.fill(circle(x, y, r - 1))
  // Little pyramids in two staggered rows. Each has four sides, lit from the upper left.
  const step = (Math.PI * 2) / TEETH
  const rows = [
    [140, 145.5, 151],
    [145.5, 151.2, 156.5],
  ]
  rows.forEach(([a, m, b], row) => {
    for (let i = 0; i < TEETH; i++) {
      const at = turn + (i + (row % 2) / 2) * step
      const mid = [Math.sin(at), -Math.cos(at)]
      const lo = [Math.sin(at - step / 2), -Math.cos(at - step / 2)]
      const hi = [Math.sin(at + step / 2), -Math.cos(at + step / 2)]
      // How much this spot of the rim faces the lamp, then each side on its own.
      const lit = 0.5 + 0.5 * (mid[0] * -0.5 + mid[1] * -0.86)
      const top = [x + mid[0] * m, y + mid[1] * m]
      const corners = [
        [x + mid[0] * a, y + mid[1] * a],
        [x + lo[0] * m, y + lo[1] * m],
        [x + mid[0] * b, y + mid[1] * b],
        [x + hi[0] * m, y + hi[1] * m],
      ]
      for (let f = 0; f < 4; f++) {
        const p = corners[f]
        const q = corners[(f + 1) % 4]
        const nx = (p[0] + q[0]) / 2 - top[0]
        const ny = (p[1] + q[1]) / 2 - top[1]
        const n = Math.hypot(nx, ny) || 1
        const side = (nx * -0.5 + ny * -0.86) / n
        const v = clamp(0.03 + lit * 0.17 + Math.max(0, side) ** 1.5 * (0.12 + lit ** 1.6 * 0.95), 0, 1)
        c.fillStyle = `rgb(${18 + v * 216},${15 + v * 204},${11 + v * 176})`
        c.beginPath()
        c.moveTo(top[0], top[1])
        c.lineTo(p[0], p[1])
        c.lineTo(q[0], q[1])
        c.fill()
      }
    }
  })
  c.drawImage(face, VIEW.x, VIEW.y, VIEW.w, VIEW.h)

  // The pointer is inlaid: it runs over the face and folds onto the knurl.
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  const inlay = rounded(-5.6, -159, 5.6, -64, 1.5)
  c.fillStyle = "rgba(0,0,0,.4)"
  c.fill(rounded(-7.4, -156, 7.4, -62.4, 3))
  c.fillStyle = color.pointer
  c.fill(inlay)
  c.fillStyle = vertical(c, -159, -64, [[0, "rgba(60,0,0,.32)"], [0.06, "rgba(255,190,150,.25)"], [0.16, "rgba(60,0,0,.12)"], [0.195, "rgba(40,0,0,.5)"], [0.215, "rgba(255,210,180,.28)"], [0.28, "rgba(255,255,255,0)"], [1, "rgba(80,10,0,.22)"]])
  c.fill(inlay)
  c.fillStyle = "rgba(255,226,205,.3)"
  c.fillRect(-5.6, -140, 1.6, 75)
  c.restore()

  // The lever points at us half way, so it looks shortest there. -1 is on, 1 is off.
  const px = LEVER.x
  const py = LEVER.y + 2
  const reach = 33 * lever
  const near = 1 - Math.abs(lever)
  const base = 7.5
  const tip = 12 + near * 1.5
  const ty = py + reach
  const dir = lever < 0 ? -1 : 1
  const rod = new Path2D()
  rod.moveTo(px - base, py - dir * 3)
  rod.lineTo(px - tip, ty)
  rod.arc(px, ty, tip, Math.PI, 0, dir > 0)
  rod.lineTo(px + base, py - dir * 3)
  rod.arc(px, py - dir * 3, base, 0, Math.PI, dir > 0)
  soft(c, rod, 9, "rgba(20,8,2,.7)", 3, 7)
  const metal = c.createLinearGradient(px - tip, 0, px + tip, 0)
  metal.addColorStop(0, "#4b4440")
  metal.addColorStop(0.28, "#c9c2ba")
  metal.addColorStop(0.42, "#e9e4dd")
  metal.addColorStop(0.6, "#98908a")
  metal.addColorStop(1, "#3f3834")
  c.fillStyle = metal
  c.fill(rod)
  c.save()
  c.clip(rod)
  c.fillStyle = vertical(c, py - dir * 6, ty + dir * tip, [[0, "rgba(16,10,8,.85)"], [0.32, "rgba(16,10,8,.12)"], [0.7, "rgba(255,255,255,0)"], [1, dir > 0 ? "rgba(20,12,8,.55)" : "rgba(255,255,255,.35)"]])
  c.fillRect(px - 20, py - 60, 40, 120)
  const shine = c.createRadialGradient(px - 3, ty - 4, 0, px - 3, ty - 4, 9)
  shine.addColorStop(0, "rgba(255,255,255,.85)")
  shine.addColorStop(1, "rgba(255,255,255,0)")
  c.fillStyle = shine
  c.fillRect(px - 20, ty - 20, 40, 40)
  c.restore()
}

/** The room goes dark around a lit scope. */
function paintDusk(c: Ctx, body: Ctx) {
  c.fillStyle = vertical(c, 28, 694, [[0, "rgba(6,6,4,.2)"], [0.45, "rgba(6,6,4,.4)"], [1, "rgba(6,6,4,.58)"]])
  c.fillRect(VIEW.x, VIEW.y, VIEW.w, 702)
  // Only on the tuner itself, never on the page around it.
  c.globalCompositeOperation = "destination-in"
  c.drawImage(body.canvas, VIEW.x, VIEW.y, VIEW.w, VIEW.h)
  c.globalCompositeOperation = "source-over"
}

/** Dark glass, or lit phosphor, without the trace. */
function paintGlass(c: Ctx, color: Colors, lit: boolean) {
  const glass = tube()
  c.save()
  c.clip(glass)
  c.fillStyle = "#10170d"
  c.fillRect(140, 140, 420, 370)
  if (lit) {
    c.globalAlpha = 0.34
    c.fillStyle = color.trace
    c.fillRect(140, 140, 420, 370)
    c.globalAlpha = 1
    const warm = c.createRadialGradient(SCOPE.x, SCOPE.y, 40, SCOPE.x, SCOPE.y, 260)
    warm.addColorStop(0, "rgba(124,88,40,.24)")
    warm.addColorStop(0.6, "rgba(66,56,24,.36)")
    warm.addColorStop(1, "rgba(0,0,0,.72)")
    c.fillStyle = warm
    c.fillRect(140, 140, 420, 370)
    // Scan lines, barely there.
    c.fillStyle = "rgba(0,0,0,.09)"
    for (let y = 146; y < 506; y += 4) c.fillRect(140, y, 420, 1.6)
  }
  // Graticule, fading out towards the edge of the tube.
  const line = (x: number, y: number, w: number, h: number, a: number) => {
    const g = w > h ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, "rgba(168,196,142,0)")
    g.addColorStop(0.14, `rgba(168,196,142,${a})`)
    g.addColorStop(0.86, `rgba(168,196,142,${a})`)
    g.addColorStop(1, "rgba(168,196,142,0)")
    c.fillStyle = g
    c.fillRect(x, y, w, h)
  }
  const a = lit ? 0.34 : 0.22
  for (let i = -4; i <= 4; i++) line(352 + i * 41.2 - 0.6, 166, 1.2, 322, i ? a : a + 0.25)
  for (let i = -3; i <= 3; i++) line(168, 332 + i * 41.2 - 0.6, 362, 1.2, i ? a : a + 0.25)
  c.fillStyle = `rgba(176,200,152,${a + 0.2})`
  for (let i = -17; i <= 17; i++) c.fillRect(352 + i * 10.3 - 0.5, 332 - (i % 4 ? 3 : 6), 1, i % 4 ? 6 : 12)
  for (let i = -15; i <= 15; i++) c.fillRect(352 - (i % 4 ? 3.5 : 7), 332 + i * 10.3 - 0.5, i % 4 ? 7 : 14, 1)
  c.restore()
}

/** What lies on the glass: its thick edge and two window reflections. */
function paintGloss(c: Ctx) {
  const glass = tube()
  inner(c, glass, 34, "rgba(0,0,0,.95)", 0, 6)
  inner(c, glass, 18, "rgba(0,0,0,.95)")
  c.save()
  c.clip(glass)
  const shine = (flip: number, up: number, strength: number) => {
    c.save()
    c.translate(SCOPE.x, SCOPE.y)
    c.scale(flip, up)
    const p = new Path2D()
    p.moveTo(-160, -86)
    p.quadraticCurveTo(-157, -128, -123, -140)
    p.quadraticCurveTo(-146, -122, -160, -86)
    const g = c.createLinearGradient(-160, -92, -126, -140)
    g.addColorStop(0, `rgba(226,240,226,${0.1 * strength})`)
    g.addColorStop(0.5, `rgba(232,244,232,${0.85 * strength})`)
    g.addColorStop(1, `rgba(226,240,226,${0.25 * strength})`)
    soft(c, p, 7, `rgba(210,230,210,${0.5 * strength})`)
    c.fillStyle = g
    c.fill(p)
    c.restore()
  }
  shine(1, 1, 1)
  shine(-1, 1, 0.75)
  shine(-1, -1, 0.14)
  shine(1, -1, 0.07)
  c.restore()
}

type Layers = { body: Ctx; parts: Ctx; dusk: Ctx; scope: Ctx }

/** A bench signal tuner: flip it on, turn the dial, and the wave on the scope follows. */
export function SignalTuner({
  value,
  defaultValue = 110,
  onValueChange,
  on,
  defaultOn = false,
  onPowerChange,
  stations = NONE,
  label = "Wave Tuner",
  caseColor = "#cdb99b",
  trimColor = "#5e1829",
  dialColor = "#1d1b1c",
  pointerColor = "#f8410c",
  traceColor = "#58f05c",
  className,
}: SignalTunerProps) {
  const [ownValue, setOwnValue] = useState(defaultValue)
  const [ownOn, setOwnOn] = useState(defaultOn)
  const mhz = clamp(value ?? ownValue, MIN, MAX)
  const power = on ?? ownOn

  const rootRef = useRef<HTMLDivElement>(null)
  const refs = { body: useRef<HTMLCanvasElement>(null), parts: useRef<HTMLCanvasElement>(null), dusk: useRef<HTMLCanvasElement>(null), scope: useRef<HTMLCanvasElement>(null) }
  const { body: bodyRef, parts: partsRef, dusk: duskRef, scope: scopeRef } = refs
  const target = useRef({ mhz, power })
  const wake = useRef<() => void>(() => {})
  const drag = useRef<{ id: number; angle: number | null; x: number; from: number } | null>(null)
  const marks = stations.join(",")

  useEffect(() => {
    target.current = { mhz, power }
    wake.current()
  }, [mhz, power])

  useEffect(() => {
    const root = rootRef.current
    const canvases = [bodyRef.current, partsRef.current, duskRef.current, scopeRef.current]
    if (!root || canvases.some((el) => !el)) return
    const [body, parts, dusk, scope] = canvases.map((el) => el!.getContext("2d"))
    if (!body || !parts || !dusk || !scope) return
    const layers: Layers = { body, parts, dusk, scope }
    const offscreen = () => document.createElement("canvas").getContext("2d")
    const [face, dark, lit, gloss] = [offscreen(), offscreen(), offscreen(), offscreen()]
    if (!face || !dark || !lit || !gloss) return
    const color: Colors = { body: caseColor, trim: trimColor, dial: dialColor, pointer: pointerColor, trace: traceColor }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    // Everything that moves, with its speed.
    const now = { angle: angleOf(target.current.mhz), vAngle: 0, lever: target.current.power ? -1 : 1, vLever: 0, glow: target.current.power ? 1 : 0, swing: target.current.power ? 1 : 0, phase: 0 }
    let raf = 0
    let last = 0
    let visible = true
    let scale = 0
    let drawn = ""

    const fit = (c: Ctx) => {
      c.canvas.width = Math.round(VIEW.w * scale)
      c.canvas.height = Math.round(VIEW.h * scale)
      c.setTransform(scale, 0, 0, scale, -VIEW.x * scale, -VIEW.y * scale)
    }

    const paintTrace = () => {
      const c = layers.scope
      c.clearRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h)
      const put = (from: Ctx, alpha: number) => {
        c.globalAlpha = alpha
        c.drawImage(from.canvas, VIEW.x, VIEW.y, VIEW.w, VIEW.h)
      }
      put(dark, 1)
      if (now.glow > 0.002) {
        put(lit, now.glow)
        const length = WAVE.length / (110 + now.angle / DEG)
        const wave = new Path2D()
        for (let x = 138; x <= 562; x += 2) {
          const y = SCOPE.y + 1 - Math.cos(((x - SCOPE.x) / length) * Math.PI * 2 + now.phase) * WAVE.height * now.swing
          if (x === 138) wave.moveTo(x, y)
          else wave.lineTo(x, y)
        }
        c.save()
        c.clip(tube())
        c.lineJoin = "round"
        c.strokeStyle = traceColor
        // Glow in widening passes, then the beam and its white-hot core.
        for (const [w, a] of [[46, 0.035], [32, 0.05], [20, 0.08], [12, 0.16], [7.5, 0.4], [4.6, 1]]) {
          c.lineWidth = w
          c.globalAlpha = a * now.glow
          c.stroke(wave)
        }
        c.globalAlpha = 0.62 * now.glow
        c.strokeStyle = "#f2ffe9"
        c.lineWidth = 2
        c.stroke(wave)
        c.restore()
      }
      put(gloss, 1)
      c.globalAlpha = 1
    }

    const paint = () => {
      const key = `${now.angle.toFixed(3)}|${now.lever.toFixed(3)}`
      if (key !== drawn) {
        drawn = key
        layers.parts.clearRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h)
        paintParts(layers.parts, face.canvas, color, now.angle, now.lever)
      }
      layers.dusk.canvas.style.opacity = String(now.glow)
      paintTrace()
    }

    const frame = (time: number) => {
      raf = 0
      if (!visible || !scale) return
      const dt = clamp((time - (last || time - 16)) / 1000, 0, 0.05)
      last = time
      const goal = { angle: angleOf(target.current.mhz), lever: target.current.power ? -1 : 1, lit: target.current.power ? 1 : 0 }
      const steps = Math.max(1, Math.ceil(dt * 240))
      for (let i = 0; i < steps; i++) {
        const h = dt / steps
        now.vAngle += ((goal.angle - now.angle) * 520 - now.vAngle * 38) * h
        now.angle += now.vAngle * h
        now.vLever += ((goal.lever - now.lever) * 1500 - now.vLever * 52) * h
        now.lever += now.vLever * h
      }
      now.lever = clamp(now.lever, -1.12, 1.12)
      // Once the lever is over, the tube warms up in about 0.4 s and the wave swells a beat later.
      const over = goal.lit ? now.lever < 0 : now.lever > 0
      if (over) {
        now.glow = clamp(now.glow + (goal.lit ? dt / 0.36 : -dt / 0.22), 0, 1)
        const swell = goal.lit ? (now.glow > 0.3 ? 1 : 0) : 0
        now.swing += (swell - now.swing) * (1 - Math.exp(-dt * 11))
      }
      now.phase += ((WAVE.speed * dt) / (WAVE.length / (110 + now.angle / DEG))) * Math.PI * 2
      const settled = Math.abs(goal.angle - now.angle) < 0.02 && Math.abs(now.vAngle) < 0.05 && Math.abs(goal.lever - now.lever) < 0.002 && Math.abs(now.vLever) < 0.01
      if (settled) Object.assign(now, { angle: goal.angle, vAngle: 0, lever: goal.lever, vLever: 0 })
      paint()
      // Switched off and at rest, there is nothing left to draw.
      if (!settled || now.glow > 0) raf = requestAnimationFrame(frame)
    }

    const start = () => {
      if (still) {
        const { mhz: m, power: p } = target.current
        Object.assign(now, { angle: angleOf(m), lever: p ? -1 : 1, glow: p ? 1 : 0, swing: p ? 1 : 0 })
        if (scale) paint()
        return
      }
      if (!raf && visible) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    wake.current = start

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const next = Math.min(2, (root.offsetWidth / VIEW.w) * dpr)
      if (!next || Math.abs(next - scale) < 0.001) return
      scale = next
      drawn = ""
      for (const c of [...Object.values(layers), face, dark, lit, gloss]) fit(c)
      const family = getComputedStyle(root).fontFamily
      paintBody(layers.body, color, family, label, marks ? marks.split(",").map(Number) : NONE)
      paintDusk(layers.dusk, layers.body)
      paintFace(face, dialColor)
      paintGlass(dark, color, false)
      paintGlass(lit, color, true)
      paintGloss(gloss)
      paint()
    }

    build()
    start()
    let gone = false
    // The lettering is the page's own font; print it again if that was still loading.
    const font = `600 20px ${getComputedStyle(root).fontFamily}`
    if (document.fonts && !document.fonts.check(font)) {
      document.fonts.load(font).then(
        () => {
          if (gone) return
          scale = 0
          build()
        },
        () => undefined,
      )
    }
    const resize = new ResizeObserver(build)
    resize.observe(root)
    let onScreen = true
    const look = () => {
      visible = onScreen && document.visibilityState === "visible"
      start()
    }
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      look()
    })
    seen.observe(root)
    document.addEventListener("visibilitychange", look)
    return () => {
      gone = true
      wake.current = () => {}
      cancelAnimationFrame(raf)
      resize.disconnect()
      seen.disconnect()
      document.removeEventListener("visibilitychange", look)
    }
  }, [bodyRef, partsRef, duskRef, scopeRef, caseColor, trimColor, dialColor, pointerColor, traceColor, label, marks])

  const tune = useCallback(
    (next: number) => {
      const v = Math.round(clamp(next, MIN, MAX) * 10) / 10
      target.current = { ...target.current, mhz: value === undefined ? v : target.current.mhz }
      if (value === undefined) setOwnValue(v)
      onValueChange?.(v)
      wake.current()
    },
    [value, onValueChange],
  )

  const flip = () => {
    if (on === undefined) setOwnOn(!power)
    onPowerChange?.(!power)
  }

  /** Where the hand is around the dial, or null near the middle where that means little. */
  const around = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - box.left - box.width / 2
    const dy = e.clientY - box.top - box.height / 2
    return Math.hypot(dx, dy) < box.width * 0.24 ? null : (Math.atan2(dy, dx) * 180) / Math.PI
  }

  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, angle: around(e), x: e.clientX, from: mhz }
  }

  const turn = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // Held by the rim it turns with the hand; held by the middle it follows left and right.
    const angle = d.angle === null ? null : around(e)
    let by = 0
    if (d.angle === null) by = ((e.clientX - d.x) / e.currentTarget.getBoundingClientRect().width) * 200
    else if (angle !== null) by = ((angle - d.angle + 540) % 360) - 180
    d.x = e.clientX
    if (angle !== null) d.angle = angle
    // Past the end stops the dial waits until the hand comes back.
    d.from = clamp(d.from + by / DEG, MIN - 12, MAX + 12)
    tune(d.from)
  }

  const drop = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const near = stations.find((s) => Math.abs(s - d.from) <= 2.5)
    if (near !== undefined) tune(near)
  }

  const keys = (e: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10, Home: -999, End: 999 }
    const by = steps[e.key]
    if (!by) return
    e.preventDefault()
    tune(mhz + by * (e.shiftKey && Math.abs(by) === 1 ? 10 : 1))
  }

  return (
    <div ref={rootRef} className={cn("relative w-full select-none", className)} style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
      <canvas ref={bodyRef} aria-hidden className="absolute inset-0 size-full" />
      <canvas ref={partsRef} aria-hidden className="absolute inset-0 size-full" />
      <canvas ref={duskRef} aria-hidden className="absolute inset-0 size-full opacity-0" />
      <canvas ref={scopeRef} aria-hidden className="absolute inset-0 size-full" />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Frequency"
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={mhz}
        aria-valuetext={`${mhz} megahertz`}
        className="absolute aspect-square cursor-grab touch-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
        style={{ left: pct(DIAL.x - DIAL.r - VIEW.x, VIEW.w), top: pct(DIAL.y - DIAL.r - VIEW.y, VIEW.h), width: pct(DIAL.r * 2, VIEW.w) }}
        onPointerDown={grab}
        onPointerMove={turn}
        onPointerUp={drop}
        onPointerCancel={drop}
        onKeyDown={keys}
      />
      <button
        type="button"
        role="switch"
        aria-checked={power}
        aria-label="Power"
        className="absolute cursor-pointer touch-manipulation rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        style={{ left: pct(LEVER.x - 46 - VIEW.x, VIEW.w), top: pct(LEVER.y - 50 - VIEW.y, VIEW.h), width: pct(92, VIEW.w), height: pct(100, VIEW.h) }}
        onClick={flip}
      />
    </div>
  )
}
