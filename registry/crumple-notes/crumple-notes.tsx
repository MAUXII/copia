"use client"

// Rebuilt from the crumpled paper changelog by Ann Nguyen (https://x.com/ann_nnng/status/2112494977637126157).

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type CrumpleNote = {
  /** The big word at the top. */
  title: string
  /** Up to three short words under it, set at different heights. */
  words?: string[]
  /** Picture in the middle. */
  mark?: "heart" | "star" | "moon" | "bolt" | "smile"
  /** One line under the picture. */
  line?: string
  /** Small print. */
  body?: string
  /** Word in the bottom corner. */
  tag?: string
  /** Paper colour, #rrggbb. */
  color: string
}

export type CrumpleNotesProps = {
  /** The sheets, first to last. */
  notes: CrumpleNote[]
  /** Which sheet is open. Leave unset to let the piece keep its own. */
  index?: number
  /** Sheet it starts on when uncontrolled. */
  defaultIndex?: number
  /** Called when another sheet has been chosen. */
  onIndexChange?: (index: number) => void
  /** Colour of the print. */
  inkColor?: string
  /** How worn the print and the edges are, 0 to 1. */
  wear?: number
  /** Accessible name of the scrubber. */
  label?: string
  /** Extra classes. Give it a height; the sheet fits itself in. */
  className?: string
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const c = clamp(t)
  return c * c * (3 - 2 * c)
}

function random(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

// ---------------------------------------------------------------------------
// The crumple: a sheet of paper simulated once, then scrubbed as a film
// ---------------------------------------------------------------------------

// The sheet is 1 wide. Paper hardly stretches, so all it can do is fold.
const TALL = 465 / 328
const COLS = 40
const ROWS = Math.round((COLS - 1) * TALL) + 1
const COUNT = COLS * ROWS
const GAP = 1 / (COLS - 1)
/** Radius of the finished ball. */
const BALL = 0.215
const STEPS = 156
const KEEP = 4
const FRAMES = STEPS / KEEP + 1

/** Where the hand pinches first, and how the sheet turns on the way. */
const HANDS = [
  { x: 0.24, y: 0.06, seed: 11, turn: -0.42 },
  { x: -0.05, y: 0.5, seed: 29, turn: 0.36 },
  { x: -0.3, y: -0.3, seed: 53, turn: 0.5 },
]

type Film = { frames: Float32Array[]; shade: Float32Array[]; cells: Int16Array; turn: number }

/** Triangles, with the diagonal flipped here and there so no grid shows. */
function weave(seed: number) {
  const next = random(seed)
  const faces: number[] = []
  for (let j = 0; j < ROWS - 1; j++) {
    for (let i = 0; i < COLS - 1; i++) {
      const a = j * COLS + i
      const [b, c, d] = [a + 1, a + COLS, a + COLS + 1]
      if (next() > 0.5) faces.push(a, c, b, b, c, d)
      else faces.push(a, c, d, a, d, b)
    }
  }
  return faces
}

const FACES = weave(5)

/** Runs the simulation a slice at a time, so the page never stalls. */
function* crumple(hand: (typeof HANDS)[number]): Generator<void, Film> {
  const next = random(hand.seed)
  const pos = new Float32Array(COUNT * 3)
  const reach = new Float32Array(COUNT)
  let far = 0
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const n = j * COLS + i
      const inside = i > 0 && j > 0 && i < COLS - 1 && j < ROWS - 1 ? 0.55 : 0
      pos[n * 3] = i * GAP - 0.5 + (next() - 0.5) * GAP * inside
      pos[n * 3 + 1] = TALL / 2 - (j * TALL) / (ROWS - 1) + (next() - 0.5) * GAP * inside
      reach[n] = Math.hypot(pos[n * 3] - hand.x, pos[n * 3 + 1] - hand.y)
      far = Math.max(far, reach[n])
    }
  }

  // Paper breaks into stiff facets between creases. Small ones where it is pinched.
  const seeds: [number, number][] = []
  while (seeds.length < 260) {
    const x = next() - 0.5
    const y = (next() - 0.5) * TALL
    if (next() < 1 - (Math.hypot(x - hand.x, y - hand.y) / far) * 0.65) seeds.push([x, y])
  }
  const cells = new Int16Array(COUNT)
  const lift = seeds.map(() => next() - 0.5)
  for (let n = 0; n < COUNT; n++) {
    let best = Infinity
    seeds.forEach(([x, y], k) => {
      const d = (x - pos[n * 3]) ** 2 + (y - pos[n * 3 + 1]) ** 2
      if (d < best) {
        best = d
        cells[n] = k
      }
    })
  }

  // Edges keep their length. Longer links keep a facet flat and let a crease fold.
  const link: number[] = []
  const rest: number[] = []
  const stiff: number[] = []
  const join = (a: number, b: number, s: number, slack = 1) => {
    link.push(a, b)
    rest.push(Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1]) * slack)
    stiff.push(s)
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const a = j * COLS + i
      if (i + 1 < COLS) join(a, a + 1, 1)
      if (j + 1 < ROWS) join(a, a + COLS, 1)
      if (i + 1 < COLS && j + 1 < ROWS) {
        join(a, a + COLS + 1, 0.9)
        join(a + 1, a + COLS, 0.9)
      }
      for (const [di, dj] of [[2, 0], [0, 2], [2, 2], [-2, 2], [4, 0], [0, 4]]) {
        if (i + di < 0 || i + di >= COLS || j + dj >= ROWS) continue
        const b = a + di + dj * COLS
        join(a, b, cells[a] === cells[b] ? 0.55 : 0.012)
      }
    }
  }
  const links = Int32Array.from(link)
  const rests = Float32Array.from(rest)
  const stiffs = Float32Array.from(stiff)

  // Hands press from many sides at once, which leaves the ball flat here and pointed there.
  const palms = Float32Array.from(Array.from({ length: 22 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 22) * 2
    const a = i * 2.39996 + next()
    const flat = Math.sqrt(1 - y * y)
    return [Math.cos(a) * flat, y, Math.sin(a) * flat, BALL * (0.76 + next() * 0.2)]
  }).flat())

  const prev = pos.slice()
  const frames = [pos.slice()]
  const shade = [new Float32Array(COUNT).fill(1)]
  // Neighbour search for the paper touching itself.
  const size = 0.024
  const span = 128
  const heads = new Int32Array(span ** 2 * 8)
  const chain = new Int32Array(COUNT)
  const at = (v: number) => (Math.floor(v / size) + 512) & (span - 1)

  for (let step = 1; step <= STEPS; step++) {
    const t = step / STEPS
    // The crumpled patch grows out from the hand, then everything is pressed into a ball.
    const front = mix(0.1, far * 1.02, smooth(t / 0.62))
    const tight = mix(1, 0.3, smooth(t / 0.78))
    const press = smooth((t - 0.5) / 0.46)
    const cx = hand.x * (1 - smooth(t / 0.9))
    const cy = hand.y * (1 - smooth(t / 0.9))
    for (let n = 0; n < COUNT; n++) {
      const k = n * 3
      const vx = (pos[k] - prev[k]) * 0.86
      const vy = (pos[k + 1] - prev[k + 1]) * 0.86
      const vz = (pos[k + 2] - prev[k + 2]) * 0.86
      prev[k] = pos[k]
      prev[k + 1] = pos[k + 1]
      prev[k + 2] = pos[k + 2]
      const inside = smooth((front - reach[n]) / 0.16 + 0.3)
      // Facets buckle up or down, and the rim is drawn in behind the print.
      pos[k] += vx
      pos[k + 1] += vy
      pos[k + 2] += vz + (lift[cells[n]] * 0.012 * (1 - press) + (0.32 - reach[n] / far) * 0.0012) * inside
    }
    for (let it = 0; it < 9; it++) {
      for (let l = 0; l < rests.length; l++) {
        const a = links[l * 2] * 3
        const b = links[l * 2 + 1] * 3
        const dx = pos[b] - pos[a]
        const dy = pos[b + 1] - pos[a + 1]
        const dz = pos[b + 2] - pos[a + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const s = ((d - rests[l]) / d) * 0.5 * stiffs[l]
        pos[a] += dx * s
        pos[a + 1] += dy * s
        pos[a + 2] += dz * s
        pos[b] -= dx * s
        pos[b + 1] -= dy * s
        pos[b + 2] -= dz * s
      }
      for (let n = 0; n < COUNT; n++) {
        const k = n * 3
        const r = reach[n]
        const own = r < front ? r * tight : r - front * (1 - tight)
        const most = mix(Math.max(own, 0.02), BALL, press)
        const dx = pos[k] - cx
        const dy = pos[k + 1] - cy
        // Early on the hand only gathers sideways; the ball has a depth too.
        const dz = pos[k + 2] * mix(0.25, 1, press)
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d > most) {
          const s = (most / d - 1) * 0.5
          pos[k] += dx * s
          pos[k + 1] += dy * s
          pos[k + 2] += pos[k + 2] * s * mix(0.25, 1, press)
        }
        if (press > 0.35 && it & 1) {
          for (let q = 0; q < palms.length; q += 4) {
            const over = (pos[k] - cx) * palms[q] + (pos[k + 1] - cy) * palms[q + 1] + pos[k + 2] * palms[q + 2] - palms[q + 3] / press
            if (over > 0) {
              pos[k] -= palms[q] * over * 0.5
              pos[k + 1] -= palms[q + 1] * over * 0.5
              pos[k + 2] -= palms[q + 2] * over * 0.5
            }
          }
        }
      }
      if (it % 4 === 3) {
        heads.fill(-1)
        for (let n = 0; n < COUNT; n++) {
          const k = n * 3
          const gx = at(pos[k])
          const gy = at(pos[k + 1])
          const gz = at(pos[k + 2]) & 7
          const col = n % COLS
          for (let ox = -1; ox <= 1; ox++)
            for (let oy = -1; oy <= 1; oy++)
              for (let oz = -1; oz <= 1; oz++) {
                let m = heads[((((gx + ox) & (span - 1)) * span + ((gy + oy) & (span - 1))) << 3) + ((gz + oz) & 7)]
                while (m >= 0) {
                  const q = m * 3
                  const dx = pos[q] - pos[k]
                  const dy = pos[q + 1] - pos[k + 1]
                  const dz = pos[q + 2] - pos[k + 2]
                  const d2 = dx * dx + dy * dy + dz * dz
                  if (d2 < size * size && d2 > 1e-12 && (n - m > COLS * 3 || Math.abs((m % COLS) - col) > 2)) {
                    const s = (size / Math.sqrt(d2) - 1) * 0.3
                    pos[k] -= dx * s
                    pos[k + 1] -= dy * s
                    pos[k + 2] -= dz * s
                    pos[q] += dx * s
                    pos[q + 1] += dy * s
                    pos[q + 2] += dz * s
                  }
                  m = chain[m]
                }
              }
          const slot = ((gx * span + gy) << 3) + gz
          chain[n] = heads[slot]
          heads[slot] = n
        }
      }
    }
    if (step % KEEP === 0) {
      frames.push(pos.slice())
      // Light gets lost in the folds: the deeper a point lies in the ball, the darker.
      const dark = new Float32Array(COUNT)
      for (let n = 0; n < COUNT; n++) {
        const k = n * 3
        const d = Math.hypot(pos[k] - cx, pos[k + 1] - cy, pos[k + 2])
        dark[n] = mix(1, mix(0.3, 1.06, smooth((d / BALL - 0.5) / 0.5)), press)
      }
      shade.push(dark)
    }
    yield
  }
  return { frames, shade, cells, turn: hand.turn }
}

// ---------------------------------------------------------------------------
// The print
// ---------------------------------------------------------------------------

const PRINT_W = 720
const PRINT_H = Math.round(PRINT_W * TALL)

function drawMark(c: CanvasRenderingContext2D, mark: NonNullable<CrumpleNote["mark"]>, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.beginPath()
  if (mark === "heart") {
    c.moveTo(0, 0.92)
    c.bezierCurveTo(-0.5, 0.5, -1.05, 0.15, -1, -0.38)
    c.bezierCurveTo(-0.94, -0.9, -0.24, -0.98, 0, -0.45)
    c.bezierCurveTo(0.24, -0.98, 0.94, -0.9, 1, -0.38)
    c.bezierCurveTo(1.05, 0.15, 0.5, 0.5, 0, 0.92)
  } else if (mark === "star") {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + 0.08
      const d = i % 2 ? 0.44 : 1.05
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
  } else if (mark === "bolt") {
    for (const [px, py] of [[0.3, -1.1], [-0.66, 0.16], [-0.08, 0.14], [-0.34, 1.1], [0.68, -0.26], [0.08, -0.22]]) c.lineTo(px, py)
  } else if (mark === "moon") {
    c.arc(0, 0, 0.95, 0.5, Math.PI * 1.55)
    c.bezierCurveTo(-0.75, -0.55, -0.3, 0.75, 0.83, 0.46)
  } else {
    c.arc(0, 0, 0.98, 0, Math.PI * 2)
  }
  c.closePath()
  c.fill()
  if (mark === "smile") {
    c.globalCompositeOperation = "destination-out"
    c.beginPath()
    c.ellipse(-0.34, -0.24, 0.11, 0.2, 0, 0, 7)
    c.ellipse(0.34, -0.24, 0.11, 0.2, 0, 0, 7)
    c.fill()
    c.lineWidth = 0.13
    c.lineCap = "round"
    c.beginPath()
    c.arc(0, 0.08, 0.56, 0.35, Math.PI - 0.35)
    c.stroke()
  }
  c.restore()
}

/** Prints one sheet: rough marker lettering on worn coloured stock. */
function printSheet(note: CrumpleNote, ink: string, wear: number, fonts: { hand: string; plain: string }, seed: number) {
  const make = () => {
    const el = document.createElement("canvas")
    el.width = PRINT_W
    el.height = PRINT_H
    return el
  }
  const sheet = make()
  const c = sheet.getContext("2d")
  const plate = make()
  const p = plate.getContext("2d")
  if (!c || !p) return sheet
  const next = random(seed * 97 + 13)

  // Lettering goes on its own plate first, so wear can eat into it.
  p.fillStyle = p.strokeStyle = ink
  p.lineJoin = "round"
  p.textAlign = "center"
  p.textBaseline = "alphabetic"
  const hand = (text: string, x: number, y: number, want: number, width: number, lean: number, heavy: number) => {
    p.save()
    p.font = `700 ${want}px ${fonts.hand}`
    const size = Math.min(want, (want * width) / p.measureText(text).width)
    p.font = `700 ${size}px ${fonts.hand}`
    p.translate(x, y)
    p.rotate(lean)
    p.lineWidth = size * heavy
    p.strokeText(text, 0, 0)
    p.fillText(text, 0, 0)
    p.restore()
  }
  hand(note.title.toUpperCase(), PRINT_W / 2, PRINT_H * 0.235, 290, PRINT_W * 0.76, -0.05, 0.06)
  const words = (note.words ?? []).slice(0, 3)
  words.forEach((word, i) => {
    const x = words.length === 1 ? 0.5 : words.length === 2 ? 0.32 + i * 0.36 : 0.25 + i * 0.26
    const up = words.length === 3 ? [0.03, -0.012, 0.04][i] : i * 0.03
    hand(word, PRINT_W * x, PRINT_H * (0.35 + up), 84, PRINT_W * (words.length > 2 ? 0.26 : 0.42), i % 2 ? 0.02 : -0.05, 0.035)
  })
  if (note.mark) drawMark(p, note.mark, PRINT_W / 2, PRINT_H * 0.55, 72)
  if (note.line) hand(note.line, PRINT_W / 2, PRINT_H * 0.695, 74, PRINT_W * 0.76, -0.012, 0.035)
  // Small print is white on the darker stocks, or it would drown.
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(note.color.slice(at, at + 2), 16) / 255)
  if (red * 0.3 + green * 0.59 + blue * 0.11 < 0.6) p.fillStyle = "#fffafa"
  p.textAlign = "left"
  if (note.body) {
    p.font = `500 26px ${fonts.plain}`
    let line = ""
    let y = PRINT_H * 0.748
    const put = () => {
      p.fillText(line, PRINT_W * 0.1, y)
      y += 30
    }
    for (const word of note.body.split(" ")) {
      if (p.measureText(`${line} ${word}`).width > PRINT_W * 0.66) {
        put()
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    put()
  }
  if (note.tag) {
    p.font = `500 32px ${fonts.plain}`
    p.fillText(note.tag.toUpperCase(), PRINT_W * 0.1, PRINT_H * 0.965)
  }
  p.fillStyle = ink
  for (let x = PRINT_W * 0.74; x < PRINT_W * 0.95; ) {
    const w = 2 + Math.floor(next() * 3) * 2.4
    p.fillRect(x, PRINT_H * 0.93, w, 42)
    x += w + 2 + next() * 6
  }
  // Dry spots, where the marker skipped.
  p.globalCompositeOperation = "destination-out"
  for (let i = 0; i < 2600 * wear; i++) {
    p.globalAlpha = 0.3 + next() * 0.6
    p.beginPath()
    p.ellipse(next() * PRINT_W, next() * PRINT_H, 0.6 + next() ** 3 * 5, 0.5 + next() * 1.1, -0.5 + next() * 0.5, 0, 7)
    p.fill()
  }

  c.fillStyle = note.color
  c.fillRect(0, 0, PRINT_W, PRINT_H)
  c.globalAlpha = 0.88
  c.drawImage(plate, 0, 0)
  // Colour rubbed off, most of all along the edges and on the fold lines.
  c.fillStyle = c.strokeStyle = "#fff"
  const rub = (x: number, y: number, r: number, a: number) => {
    c.globalAlpha = a
    c.beginPath()
    c.ellipse(x, y, r * (0.7 + next()), r * (0.4 + next() * 0.6), next() * 3, 0, 7)
    c.fill()
  }
  for (let i = 0; i < 900 * wear; i++) {
    const along = next()
    const near = next() ** 2 * 26
    const [x, y] = i % 2 ? [i % 4 > 1 ? near : PRINT_W - near, along * PRINT_H] : [along * PRINT_W, i % 4 > 1 ? near : PRINT_H - near]
    rub(x, y, 6 + next() * 22, 0.035)
  }
  for (let i = 0; i < 15000 * wear; i++) {
    const deep = next() ** 3.4 * 96
    const side = Math.floor(next() * 4)
    const along = next()
    const x = side === 0 ? deep : side === 1 ? PRINT_W - deep : along * PRINT_W
    const y = side === 2 ? deep : side === 3 ? PRINT_H - deep : along * PRINT_H
    rub(x, y, 0.5 + next() ** 3 * 2.4, 0.12 + next() * 0.4)
  }
  for (let i = 0; i < 2400 * wear; i++) rub(next() * PRINT_W, next() * PRINT_H, 0.4 + next() * 1.1, 0.1 + next() * 0.35)
  for (let i = 0; i < 26 * wear; i++) {
    let x = next() * PRINT_W
    let y = next() * PRINT_H
    let a = next() * 6.28
    for (let s = 0; s < 14 + next() * 20; s++) {
      a += (next() - 0.5) * 0.5
      const [nx, ny] = [x + Math.cos(a) * 9, y + Math.sin(a) * 9]
      c.globalAlpha = 0.12 + next() * 0.38
      c.lineWidth = 0.5 + next() * 1.4
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(nx, ny)
      c.stroke()
      ;[x, y] = [nx, ny]
    }
  }
  c.globalAlpha = 1
  return sheet
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

type Stage = {
  /** Shows a sheet, `amount` of the way into a ball. */
  show: (index: number, amount: number) => void
  destroy: () => void
}

type StageOptions = { host: HTMLElement; prints: HTMLCanvasElement[]; colors: string[]; onReady: () => void }

function createStage({ host, prints, colors, onReady }: StageOptions): Stage | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  } catch {
    return null
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.domElement.className = "block size-full"
  host.append(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 20)
  // Lamp at the upper left. Together the lights show a flat sheet in exactly its printed colour.
  const lamp = new THREE.DirectionalLight("#ffffff", Math.PI * 0.82)
  lamp.position.set(-1.5, 1.9, 2.5)
  lamp.castShadow = true
  lamp.shadow.mapSize.set(1024, 1024)
  Object.assign(lamp.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 6 })
  lamp.shadow.bias = -0.0006
  lamp.shadow.normalBias = 0.006
  lamp.shadow.radius = 3.5
  const facing = lamp.position.z / lamp.position.length()
  const sky = new THREE.HemisphereLight("#ffffff", "#8d8894", Math.PI * 1.15 * (1 - 0.82 * facing))
  scene.add(lamp, sky)

  // Every triangle has its own corners, so creases can stay sharp.
  const corners = FACES.length
  const spots = new Float32Array(corners * 3)
  const normals = new Float32Array(corners * 3)
  const shades = new Float32Array(corners * 3)
  const uvs = new Float32Array(corners * 2)
  const geometry = new THREE.BufferGeometry()
  const attribute = (name: string, data: Float32Array, size: number) => {
    const a = new THREE.BufferAttribute(data, size)
    a.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const aSpot = attribute("position", spots, 3)
  const aNormal = attribute("normal", normals, 3)
  const aShade = attribute("color", shades, 3)
  const aUv = attribute("uv", uvs, 2)

  const textures = prints.map((print) => {
    const map = new THREE.CanvasTexture(print)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return map
  })
  const material = new THREE.MeshLambertMaterial({ map: textures[0], vertexColors: true, side: THREE.DoubleSide })
  // The back has no print: the same stock, paler where the colour has not soaked through.
  const back = { value: new THREE.Color() }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBack = back
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBack;")
      .replace("#include <map_fragment>", "#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = uBack;")
  }
  const paper = new THREE.Mesh(geometry, material)
  paper.castShadow = paper.receiveShadow = true
  paper.frustumCulled = false
  scene.add(paper)

  const films: (Film | undefined)[] = []
  let baking: { hand: number; run: Generator<void, Film> } | null = null
  const post = new MessageChannel()
  const flat = new Float32Array(COUNT * 3)
  for (let n = 0; n < COUNT; n++) {
    flat[n * 3] = (n % COLS) * GAP - 0.5
    flat[n * 3 + 1] = TALL / 2 - (Math.floor(n / COLS) * TALL) / (ROWS - 1)
  }
  const now = new Float32Array(COUNT * 3)
  const light = new Float32Array(COUNT)
  const faceNormals = new Float32Array(corners)
  const pointNormals = new Float32Array(COUNT * 3)
  let shown = { index: 0, amount: 0 }
  let reel: { index: number; film?: Film } = { index: -1 }

  let onScreen = true
  const draw = () => {
    if (!onScreen) return
    const { index, amount } = shown
    // Until its own film is ready a sheet borrows whichever there is, and only changes films lying flat.
    if (!reel.film || reel.index !== index || amount < 0.01) reel = { index, film: films[index % HANDS.length] ?? films.find(Boolean) }
    const film = reel.film
    const at = film ? clamp(amount) * (FRAMES - 1) : 0
    const i = Math.min(FRAMES - 2, Math.floor(at))
    const f = at - i
    const home = film ? film.frames[0] : flat
    const [a, b] = film ? [film.frames[i], film.frames[i + 1]] : [flat, flat]
    for (let k = 0; k < now.length; k++) now[k] = a[k] + (b[k] - a[k]) * f
    for (let n = 0; n < COUNT; n++) light[n] = film ? mix(film.shade[i][n], film.shade[i + 1][n], f) : 1

    pointNormals.fill(0)
    for (let k = 0; k < corners; k += 3) {
      const [p, q, r] = [FACES[k] * 3, FACES[k + 1] * 3, FACES[k + 2] * 3]
      const [ux, uy, uz] = [now[q] - now[p], now[q + 1] - now[p + 1], now[q + 2] - now[p + 2]]
      const [vx, vy, vz] = [now[r] - now[p], now[r + 1] - now[p + 1], now[r + 2] - now[p + 2]]
      let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      const len = Math.hypot(nx, ny, nz) || 1
      nx /= len
      ny /= len
      nz /= len
      faceNormals[k] = nx
      faceNormals[k + 1] = ny
      faceNormals[k + 2] = nz
      for (const m of [p, q, r]) {
        pointNormals[m] += nx
        pointNormals[m + 1] += ny
        pointNormals[m + 2] += nz
      }
    }
    for (let k = 0; k < corners; k++) {
      const n = FACES[k]
      const g = k - (k % 3)
      const m = n * 3
      const len = Math.hypot(pointNormals[m], pointNormals[m + 1], pointNormals[m + 2]) || 1
      // Mostly round inside a facet, mostly hard over a crease.
      const along = (pointNormals[m] * faceNormals[g] + pointNormals[m + 1] * faceNormals[g + 1] + pointNormals[m + 2] * faceNormals[g + 2]) / len
      const soft = smooth((along - 0.86) / 0.13) * 0.7
      for (let x = 0; x < 3; x++) {
        spots[k * 3 + x] = now[m + x]
        normals[k * 3 + x] = mix(faceNormals[g + x], pointNormals[m + x] / len, soft)
        shades[k * 3 + x] = light[n]
      }
      uvs[k * 2] = home[m] + 0.5
      uvs[k * 2 + 1] = home[m + 1] / TALL + 0.5
    }
    aSpot.needsUpdate = aNormal.needsUpdate = aShade.needsUpdate = aUv.needsUpdate = true
    material.map = textures[index]
    back.value.set(colors[index]).lerp(new THREE.Color("#ffffff"), 0.1)
    const turn = film ? film.turn * smooth(amount) : 0
    paper.rotation.set(turn * 0.25, turn * -0.3, turn)
    renderer.render(scene, camera)
  }

  const fit = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (w < 2 || h < 2) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // The sheet takes 90% of the height, or of the width when that is the tighter one.
    const tall = Math.max(TALL / 0.9, 1 / 0.8 / camera.aspect)
    camera.position.z = tall / 2 / Math.tan((camera.fov * Math.PI) / 360)
    camera.updateProjectionMatrix()
    draw()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(host)
  const seen = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    draw()
  })
  seen.observe(host)
  // A lost context comes back empty; three restores its own state, we only draw again.
  renderer.domElement.addEventListener("webglcontextrestored", () => window.setTimeout(draw, 0))

  /** Simulates one way of crumpling after another, 9 ms at a time. */
  const bake = () => {
    if (!baking) {
      const hand = HANDS.findIndex((_, i) => !films[i] && i < Math.max(1, prints.length))
      if (hand < 0) return
      baking = { hand, run: crumple(HANDS[hand]) }
    }
    const until = performance.now() + 9
    while (performance.now() < until) {
      const step = baking.run.next()
      if (step.done) {
        films[baking.hand] = step.value
        draw()
        if (baking.hand === Math.min(HANDS.length, prints.length) - 1) onReady()
        baking = null
        break
      }
    }
    // A message comes back sooner than a timer, which waits at least 4 ms.
    post.port2.postMessage(0)
  }
  post.port1.onmessage = bake
  fit()
  bake()

  return {
    show: (index, amount) => {
      if (shown.index === index && shown.amount === amount) return
      shown = { index, amount }
      draw()
    },
    destroy: () => {
      post.port1.close()
      resize.disconnect()
      seen.disconnect()
      geometry.dispose()
      material.dispose()
      for (const map of textures) map.dispose()
      lamp.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

/** A sheet lies open near its own mark, and is a ball half way to the next. */
function sheetAt(place: number, count: number) {
  const index = clamp(Math.round(place), 0, count - 1)
  return { index, amount: clamp((Math.abs(place - index) - 0.05) / 0.42) }
}

const TICKS = 10

/** Printed sheets that crumple into a ball and open into the next one as you scrub. */
export function CrumpleNotes({ notes, index, defaultIndex = 0, onIndexChange, inkColor = "#211d20", wear = 0.6, label = "Notes", className }: CrumpleNotesProps) {
  const last = notes.length - 1
  const [own, setOwn] = useState(defaultIndex)
  const chosen = clamp(index ?? own, 0, last)
  const [flat, setFlat] = useState<string[] | null>(null)

  const hostRef = useRef<HTMLDivElement>(null)
  const fontRef = useRef<HTMLSpanElement>(null)
  const rulerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage | null>(null)
  // Where the scrubber is, in sheets, and where it is going.
  const motion = useRef({ place: chosen, speed: 0, goal: chosen, held: false, raf: 0, last: 0 })
  const drag = useRef<{ id: number; x: number; from: number; per: number; moved: boolean } | null>(null)
  const data = JSON.stringify(notes)

  const paint = useCallback(() => {
    const { place } = motion.current
    const ruler = rulerRef.current
    if (ruler) {
      const count = Number(ruler.dataset.count)
      ruler.style.setProperty("--at", `${count > 1 ? (place / (count - 1)) * 100 : 0}%`)
      const ticks = ruler.querySelectorAll<HTMLElement>("[data-tick]")
      ticks.forEach((tick, i) => {
        const near = Math.exp(-(((i / TICKS - place) / 0.42) ** 2))
        const main = i % TICKS === 0
        tick.style.transform = `scaleY(${(main ? 0.62 : 0.3) + near * (main ? 0.38 : 0.42)})`
        tick.style.opacity = String(0.2 + near * 0.75)
      })
    }
    const { index: i, amount } = sheetAt(place, Number(ruler?.dataset.count ?? 1))
    stageRef.current?.show(i, amount)
  }, [])

  const run = useCallback(() => {
    const m = motion.current
    if (m.raf) return
    m.last = 0
    const step = (time: number) => {
      m.raf = 0
      const dt = clamp((time - (m.last || time - 16)) / 1000, 0, 0.05)
      m.last = time
      // The hand is followed closely; let go, the sheet unfolds at its own pace.
      const [pull, drag] = m.held ? [420, 41] : [15, 7.7]
      const steps = Math.max(1, Math.ceil(dt * 240))
      for (let i = 0; i < steps; i++) {
        m.speed += ((m.goal - m.place) * pull - m.speed * drag) * (dt / steps)
        m.place += m.speed * (dt / steps)
      }
      if (Math.abs(m.goal - m.place) < 0.0006 && Math.abs(m.speed) < 0.004) {
        m.place = m.goal
        m.speed = 0
      }
      paint()
      if (m.place !== m.goal) m.raf = requestAnimationFrame(step)
    }
    m.raf = requestAnimationFrame(step)
  }, [paint])

  const go = useCallback(
    (to: number) => {
      const m = motion.current
      m.goal = to
      if (!m.held && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        m.place = to
        m.speed = 0
        paint()
      } else run()
    },
    [paint, run],
  )

  useEffect(() => {
    if (!motion.current.held) go(chosen)
  }, [chosen, go])

  useEffect(() => {
    const host = hostRef.current
    const probe = fontRef.current
    if (!host || !probe) return
    const sheets: CrumpleNote[] = JSON.parse(data)
    let gone = false
    const print = () => {
      const fonts = { hand: getComputedStyle(probe).fontFamily, plain: getComputedStyle(host).fontFamily }
      return sheets.map((note, i) => printSheet(note, inkColor, clamp(wear), fonts, i + 1))
    }
    const open = () => {
      if (gone) return
      stageRef.current?.destroy()
      const prints = print()
      stageRef.current = createStage({ host, prints, colors: sheets.map((note) => note.color), onReady: () => host.setAttribute("data-ready", "") })
      // Without WebGL the sheets are shown flat.
      setFlat(stageRef.current ? null : prints.map((sheet) => sheet.toDataURL("image/webp", 0.8)))
      paint()
    }
    // The handwriting may still be loading, and canvas text cannot wait for it by itself.
    const fonts = [`700 40px ${getComputedStyle(probe).fontFamily}`, `500 26px ${getComputedStyle(host).fontFamily}`]
    if (document.fonts && fonts.some((font) => !document.fonts.check(font))) Promise.all(fonts.map((font) => document.fonts.load(font))).then(open, open)
    else open()
    const m = motion.current
    return () => {
      gone = true
      cancelAnimationFrame(m.raf)
      m.raf = 0
      stageRef.current?.destroy()
      stageRef.current = null
    }
  }, [data, inkColor, wear, paint])

  const choose = (to: number) => {
    const next = clamp(to, 0, last)
    if (index === undefined) setOwn(next)
    if (next !== chosen) onIndexChange?.(next)
    go(index === undefined ? next : chosen)
  }

  const start = (e: PointerEvent<HTMLElement>, onRuler: boolean) => {
    if (e.button !== 0 || !e.isPrimary || !rulerRef.current) return
    const box = rulerRef.current.getBoundingClientRect()
    const m = motion.current
    e.currentTarget.setPointerCapture(e.pointerId)
    const per = box.width / Math.max(1, last)
    const from = onRuler ? clamp((e.clientX - box.left) / per, 0, last) : m.place
    drag.current = { id: e.pointerId, x: e.clientX, from, per, moved: onRuler }
    if (onRuler) {
      m.held = true
      go(from)
    }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const by = e.clientX - d.x
    if (!d.moved && Math.abs(by) < 5) return
    d.moved = true
    motion.current.held = true
    go(clamp(d.from + by / d.per, 0, last))
  }
  const stop = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const m = motion.current
    m.held = false
    // A press on the sheet asks for the next one, after the last comes the first.
    if (!d.moved) choose(chosen === last ? 0 : chosen + 1)
    else choose(Math.round(m.goal))
  }

  const keys = (e: KeyboardEvent) => {
    const to: Record<string, number> = { ArrowRight: chosen + 1, ArrowUp: chosen + 1, ArrowLeft: chosen - 1, ArrowDown: chosen - 1, Home: 0, End: last }
    if (!(e.key in to)) return
    e.preventDefault()
    choose(to[e.key])
  }

  const note = notes[chosen]
  const read = note ? [note.title, note.words?.join(" "), note.line, note.body].filter(Boolean).join(". ") : ""

  return (
    <div className={cn("relative flex h-full w-full select-none flex-col items-center", className)}>
      <span ref={fontRef} aria-hidden className="hidden" style={{ fontFamily: 'var(--font-hand, "Marker Felt"), "Segoe Print", cursive' }} />
      <div
        ref={hostRef}
        className="relative min-h-0 w-full flex-1 cursor-grab touch-pan-y [filter:drop-shadow(16px_20px_14px_rgb(0_0_0/0.2))] active:cursor-grabbing dark:[filter:drop-shadow(16px_20px_14px_rgb(0_0_0/0.6))]"
        onPointerDown={(e) => start(e, false)}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {flat && <img alt="" src={flat[chosen]} className="absolute inset-0 m-auto h-[90%] object-contain" draggable={false} />}
      </div>
      <p className="sr-only" aria-live="polite">
        {read}
      </p>
      <div
        ref={rulerRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={notes.length}
        aria-valuenow={chosen + 1}
        aria-valuetext={note?.title}
        data-count={notes.length}
        className="relative h-9 w-[min(20rem,80%)] shrink-0 cursor-ew-resize touch-none rounded-md text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        onPointerDown={(e) => start(e, true)}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={keys}
      >
        {Array.from({ length: last * TICKS + 1 }, (_, i) => (
          <span key={i} data-tick className="absolute bottom-2 h-5 w-px origin-bottom bg-current" style={{ left: `${last ? (i / (last * TICKS)) * 100 : 0}%` }} />
        ))}
        <span className="absolute bottom-2 left-(--at) h-7 w-0.5 -translate-x-1/2 rounded-full bg-current before:absolute before:-top-1 before:left-1/2 before:size-1.5 before:-translate-x-1/2 before:rounded-full before:bg-current" />
      </div>
    </div>
  )
}
