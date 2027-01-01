"use client"

// Rebuilt from the Wrapped receipt printer by Ryan Putnam (https://x.com/RypeArts/status/2130093675137118521).
// The line feed, the resisting pull before the tear, its thresholds and the sounds come from
// Receipt Printer by Kokonut UI (https://kokonutui.com/docs/cards/receipt-printer), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { type CSSProperties, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

/** Loads a picture whose pixels can be read. A plain <img> may have cached a copy without the CORS header, so a failure asks the server once more. */
function loadReadable(img: HTMLImageElement, src: string) {
  const { onerror } = img
  img.crossOrigin = "anonymous"
  img.onerror = () => {
    img.onerror = onerror
    fetch(src, { cache: "reload" })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject()))
      .then((blob) => {
        img.src = URL.createObjectURL(blob)
      })
      .catch(() => onerror?.call(img, "error"))
  }
  img.src = src
}

// One unit is about 5 cm. The desk is y = 0 and the printer's front is z = 0, facing +z.
const PAPER_W = 1.56
const PAPER_L = 2.16
const BODY_W = 2.7
const BODY_D = 2.05
// Where the paper leaves the slot.
const SLOT_Y = 0.67
const SLOT_Z = -0.07

// The printer feeds a line at a time, with a short stop between lines.
const LINE = 0.15
const FEED_RATE = 60
const LINE_PAUSE = 0.02
const LINE_JITTER = 0.024
// On the slot, a pull stretches only this far, with growing resistance, and tears past this much drag.
const MAX_PULL = 0.16
const TEAR_DRAG = 0.46
// A sharp yank tears it too, in units per second.
const TEAR_SPEED = 7
// The next sheet starts this long after a tear, in seconds.
const NEXT_DELAY = 0.34

const STEP = 1 / 120
// Tilt of the sheet in the hand: a loose spring, so it swings past and comes back.
const TILT_K = 95
const TILT_C = 7.5
const DRAG = 19
// Friction on the desk, per second.
const SLIDE = 5.2
const SPIN = 4.6
const MAX_THROW = 15

// How far the camera stands, and half the height it sees at that distance (a tangent).
const VIEW = 11.6
const HALF_VIEW = 0.234
// Resting places for sheets: two on each side, none on top of another.
const PLACE_X = 2.6
const PLACES = [
  { side: 1, z: -1.12 },
  { side: -1, z: -1.12 },
  { side: 1, z: 1.32 },
  { side: -1, z: 1.32 },
]

const COLS = 12
const ROWS = 46

export type ReceiptPrint = {
  /** Photo to print. Same origin, or served with CORS headers. */
  src: string
  /** What the photo shows, for screen readers. */
  alt?: string
  /** Bold line under the photo. */
  title: string
  /** Quiet line under the title. */
  caption?: string
  /** Quiet text to the right of the title, such as a date. */
  date?: string
  /** Header, left and right. */
  header?: [string, string?]
  /** Which part of the photo to keep when it is cropped, 0 to 1. */
  focus?: [number, number]
}

export type ReceiptPrinterHandle = {
  /** Prints the next sheet. False while one is printing or hanging from the slot. */
  print: () => boolean
  /** Tears the hanging sheet off and tosses it to one side. False when nothing hangs from the slot. */
  tear: (side?: "left" | "right") => boolean
}

export type ReceiptPrinterProps = {
  /** What to print, one sheet each, in a loop. */
  prints: ReceiptPrint[]
  /** Keep printing: the first sheet when the printer scrolls into view, the next after each tear. */
  autoPrint?: boolean
  /** How many torn sheets stay on the desk, up to 4. The oldest fades out first. */
  keep?: number
  /** How photos become one-bit: error diffusion (soft grain) or an ordered matrix (regular pattern). */
  dither?: "diffusion" | "ordered"
  /** Motor ticks while it prints and a rip when it tears, made with Web Audio. */
  sound?: boolean
  /** Desk. Left out, it follows the theme. */
  deskColor?: string
  /** Printer housing. */
  printerColor?: string
  /** Paper. */
  paperColor?: string
  /** Everything printed on the paper, and the lines on the stickers. */
  inkColor?: string
  /** Status light when ready. */
  ledColor?: string
  /** Status light while it prints. */
  busyColor?: string
  /** Round "C" sticker. */
  badgeColor?: string
  /** Smiley sticker. */
  smileyColor?: string
  /** Paper label sticker. */
  labelColor?: string
  /** Square sticker with the halftone sun. */
  tileColor?: string
  /** First of the jelly shapes; the others turn around the colour wheel from it. */
  jellyColor?: string
  /** Called when a sheet starts printing. */
  onPrint?: (print: ReceiptPrint) => void
  /** Called when a sheet tears off. */
  onTear?: (print: ReceiptPrint) => void
  /** Print and tear from code. */
  ref?: Ref<ReceiptPrinterHandle>
  className?: string
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mixTo = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}
const damp = (distance: number, max: number) => max * (1 - Math.exp(-distance / max))

/** Desk point (x, z) turned by `angle`, clockwise as seen from above. */
function turn(x: number, z: number, angle: number): [number, number] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [x * cos - z * sin, x * sin + z * cos]
}

/** Small seeded generator, so everything looks the same each time it is drawn. */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

function haptic(ms: number) {
  // Browsers refuse, and log an error, before the first tap on the page.
  if ("vibrate" in navigator && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms)
}

/** A short burst of filtered noise: one motor tick, or the rip. */
function burst(ctx: AudioContext, seconds: number, hz: number, volume: number) {
  const length = Math.ceil(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = "bandpass"
  filter.frequency.value = hz
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
}

// ---------------------------------------------------------------------------
// The print
// ---------------------------------------------------------------------------

type Dither = "diffusion" | "ordered"

/** The photo as black dots: 1 where the print head burns. */
function ditherPhoto(image: HTMLImageElement, w: number, h: number, focus: [number, number], mode: Dither, seed: number) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  const fit = Math.min(image.naturalWidth / w, image.naturalHeight / h)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(image, (image.naturalWidth - w * fit) * focus[0], (image.naturalHeight - h * fit) * focus[1], w * fit, h * fit, 0, 0, w, h)
  let rgba: Uint8ClampedArray
  try {
    rgba = ctx.getImageData(0, 0, w, h).data
  } catch {
    return null // Another origin without CORS: its pixels cannot be read.
  }
  const grey = new Float32Array(w * h)
  for (let i = 0; i < grey.length; i++) grey[i] = (rgba[i * 4] * 0.35 + rgba[i * 4 + 1] * 0.5 + rgba[i * 4 + 2] * 0.15) / 255

  // Stretch the tones to the full range, then sharpen, as one bit eats soft detail.
  const sorted = Float32Array.from(grey).sort()
  const lo = sorted[Math.floor(sorted.length * 0.02)]
  const hi = sorted[Math.floor(sorted.length * 0.97)]
  const tone = grey.map((v) => clamp((v - lo) / (hi - lo || 1), 0, 1) ** 0.82)
  const out = new Float32Array(tone.length)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0
      let count = 0
      for (let j = Math.max(0, y - 3); j <= Math.min(h - 1, y + 3); j += 2) {
        for (let i = Math.max(0, x - 3); i <= Math.min(w - 1, x + 3); i += 2) {
          sum += tone[j * w + i]
          count++
        }
      }
      const v = tone[y * w + x]
      out[y * w + x] = v + (v - sum / count) * 1.1
    }
  }

  const dots = new Uint8Array(w * h)
  if (mode === "ordered") {
    // An 8 x 8 Bayer matrix, from the bits of x and y.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const q = x ^ y
        const level = ((q & 1) << 5) | ((y & 1) << 4) | ((q & 2) << 2) | ((y & 2) << 1) | ((q & 4) >> 1) | ((y & 4) >> 2)
        dots[y * w + x] = out[y * w + x] < (level + 0.5) / 64 ? 1 : 0
      }
    }
  } else {
    // Floyd-Steinberg, turning around at the end of every row.
    for (let y = 0; y < h; y++) {
      const dir = y % 2 ? -1 : 1
      for (let k = 0; k < w; k++) {
        const x = dir > 0 ? k : w - 1 - k
        const i = y * w + x
        const on = out[i] < 0.5
        dots[i] = on ? 1 : 0
        const e = out[i] - (on ? 0 : 1)
        const ahead = x + dir >= 0 && x + dir < w
        const behind = x - dir >= 0 && x - dir < w
        if (ahead) out[i + dir] += (e * 7) / 16
        if (y + 1 < h) {
          if (behind) out[i + w - dir] += (e * 3) / 16
          out[i + w] += (e * 5) / 16
          if (ahead) out[i + w + dir] += e / 16
        }
      }
    }
  }
  // A worn print head: some rows burn a little weak.
  const random = seeded(seed + 7)
  for (let y = 0; y < h; y++) {
    const miss = random() < 0.16 ? 0.06 + random() * 0.14 : 0
    if (miss) for (let x = 0; x < w; x++) if (random() < miss) dots[y * w + x] = 0
  }
  return dots
}

// Texels per 1/100 unit: a dot of the print is 6 texels, so its edges stay sharp up close.
const PRINT_SCALE = 8

/** Draws one whole sheet, torn at both ends. */
function drawSheet(print: ReceiptPrint, image: HTMLImageElement | undefined, look: { paper: string; ink: string; mono: string; dither: Dither }, seed: number) {
  const W = PAPER_W * 100
  const H = PAPER_L * 100
  const canvas = document.createElement("canvas")
  canvas.width = W * PRINT_SCALE
  canvas.height = H * PRINT_SCALE
  const ctx = canvas.getContext("2d")
  if (!ctx) return canvas
  ctx.scale(PRINT_SCALE, PRINT_SCALE)

  const tooth = W / 52
  ctx.beginPath()
  ctx.moveTo(0, 1.8)
  for (let i = 0; i < 52; i++) {
    ctx.lineTo((i + 0.5) * tooth, 0)
    ctx.lineTo((i + 1) * tooth, 1.8)
  }
  for (let i = 52; i > 0; i--) {
    ctx.lineTo(i * tooth, H - 1.8)
    ctx.lineTo((i - 0.5) * tooth, H)
  }
  ctx.lineTo(0, H - 1.8)
  ctx.closePath()
  ctx.fillStyle = look.paper
  ctx.fill()

  const left = 10
  const right = W - 10
  const size = right - left
  ctx.fillStyle = look.ink
  const text = (value: string, x: number, y: number, px: number, weight: number, align: "left" | "right" = "left", track = 0) => {
    ctx.font = `${weight} ${px}px ${look.mono}`
    ctx.textAlign = align
    ctx.letterSpacing = `${track}px`
    ctx.fillText(value, x, y, size)
  }
  if (print.header) {
    text(print.header[0], left, 20, 6.8, 600, "left", 0.4)
    if (print.header[1]) text(print.header[1], right, 20, 6.8, 600, "right", 0.4)
  }
  ctx.globalAlpha = 0.45
  ctx.fillRect(left, 25, size, 0.45)
  ctx.globalAlpha = 1
  ctx.fillRect(left, 27.4, size, 0.8)

  const top = 33
  const tall = 142
  if (image) {
    const dot = 6
    const w = Math.floor((size * PRINT_SCALE) / dot)
    const h = Math.floor((tall * PRINT_SCALE) / dot)
    const dots = ditherPhoto(image, w, h, print.focus ?? [0.5, 0.5], look.dither, seed)
    ctx.save()
    if (dots) {
      ctx.setTransform(1, 0, 0, 1, left * PRINT_SCALE, top * PRINT_SCALE)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!dots[y * w + x]) continue
          let run = 1
          while (x + run < w && dots[y * w + x + run]) run++
          ctx.fillRect(x * dot, y * dot, run * dot, dot)
          x += run
        }
      }
    }
    ctx.restore()
  }
  ctx.fillRect(left, top + tall + 4.5, size, 0.8)
  text(print.title, left, top + tall + 17.5, 9.4, 700)
  if (print.date) text(print.date, right, top + tall + 17.5, 6.8, 500, "right", 0.2)
  if (print.caption) {
    ctx.globalAlpha = 0.75
    text(print.caption, left, top + tall + 28, 6.8, 500)
    ctx.globalAlpha = 1
  }
  return canvas
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** A box with round edges and corners. Its faces only have vertices where it bends. UVs are in units. */
function roundBox(w: number, h: number, d: number, r: number, bend?: (p: THREE.Vector3, n: THREE.Vector3) => void, seg = 6) {
  const half = [w / 2, h / 2, d / 2]
  const steps = (size: number) => {
    const list: number[] = []
    for (let i = 0; i <= seg; i++) list.push(-size + r * (1 - Math.cos((i / seg) * (Math.PI / 2))))
    for (let i = 1; i < 6; i++) list.push(mixTo(-size + r, size - r, i / 6))
    for (let i = seg; i >= 0; i--) list.push(size - r * (1 - Math.cos((i / seg) * (Math.PI / 2))))
    return list
  }
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let axis = 0; axis < 3; axis++) {
    const a = (axis + 1) % 3
    const b = (axis + 2) % 3
    const as = steps(half[a])
    const bs = steps(half[b])
    for (const sign of [-1, 1]) {
      const base = position.length / 3
      for (const vb of bs) {
        for (const va of as) {
          p.setComponent(axis, sign * half[axis])
          p.setComponent(a, va)
          p.setComponent(b, vb)
          n.copy(p)
          for (let k = 0; k < 3; k++) {
            const inner = clamp(p.getComponent(k), -half[k] + r, half[k] - r)
            n.setComponent(k, n.getComponent(k) - inner)
            p.setComponent(k, inner)
          }
          n.normalize()
          p.addScaledVector(n, r)
          bend?.(p, n)
          position.push(p.x, p.y, p.z)
          normal.push(n.x, n.y, n.z)
          uv.push(va + axis * 0.31, vb + axis * 0.17)
        }
      }
      const row = as.length
      for (let j = 0; j < bs.length - 1; j++) {
        for (let i = 0; i < row - 1; i++) {
          const q = base + j * row + i
          if (sign > 0) index.push(q, q + 1, q + row + 1, q, q + row + 1, q + row)
          else index.push(q, q + row + 1, q + 1, q, q + row, q + row + 1)
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

function roundRect(path: THREE.Path, x: number, y: number, w: number, h: number, r: number) {
  path.moveTo(x + r, y)
  path.lineTo(x + w - r, y)
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  path.lineTo(x + w, y + h - r)
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  path.lineTo(x + r, y + h)
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(x, y + r)
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return path
}

/** Smooths normals between faces that meet at a shallow angle, so extruded bevels look round. */
function soften(geometry: THREE.BufferGeometry, limit = 0.72) {
  const position = geometry.attributes.position
  const faces: THREE.Vector3[] = []
  const meet = new Map<string, number[]>()
  const key = (i: number) => `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(position, i + 1).sub(a)
    c.fromBufferAttribute(position, i + 2).sub(a)
    // Longer than one for larger faces, which should count for more.
    faces.push(new THREE.Vector3().crossVectors(b, c))
    for (let k = 0; k < 3; k++) {
      const at = key(i + k)
      const list = meet.get(at)
      if (list) list.push(i / 3)
      else meet.set(at, [i / 3])
    }
  }
  const unit = faces.map((f) => f.clone().normalize())
  const out = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const own = unit[Math.floor(i / 3)]
    a.set(0, 0, 0)
    for (const f of meet.get(key(i)) ?? []) if (unit[f].dot(own) > limit) a.add(faces[f])
    a.normalize().toArray(out, i * 3)
  }
  geometry.setAttribute("normal", new THREE.BufferAttribute(out, 3))
  return geometry
}

/** A sticker lying at y = 0, its corner past `fold` rolled up around a cylinder. */
function stickerGeometry(w: number, h: number, fold: number, toward: number, radius: number, seed: number) {
  const n = 56
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const cos = Math.cos(toward)
  const sin = Math.sin(toward)
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const v = j / n
      let x = (u - 0.5) * w
      let z = (v - 0.5) * h
      const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2
      let y = 0.006 + 0.007 * smooth(0.72, 1, edge) * (1 + Math.sin((u + v * 1.7) * 11 + seed)) * 0.5
      const past = x * cos + z * sin - fold
      if (past > 0) {
        const roll = Math.min(past / radius, 2.75)
        const along = Math.sin(roll) * radius + Math.max(0, past - roll * radius) * Math.cos(roll) - past
        x += along * cos
        z += along * sin
        y += (1 - Math.cos(roll)) * radius + Math.max(0, past - roll * radius) * Math.sin(roll)
      }
      position.push(x, y, z)
      uv.push(u, 1 - v)
      if (i < n && j < n) {
        const q = j * (n + 1) + i
        index.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** A soft jelly: a dome whose outline is given as a radius per angle. Paler and brighter at the rim. */
function jellyGeometry(size: number, thick: number, outline: (angle: number) => number) {
  const geometry = new THREE.SphereGeometry(1, 72, 40)
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = -position.getZ(i)
    const up = position.getY(i)
    const r = Math.hypot(x, y)
    const reach = mixTo(1, outline(Math.atan2(y, x)), smooth(0, 0.75, r))
    // A squarer dome than a ball: fuller sides, flatter top.
    const full = r ** 0.72 / (r || 1)
    position.setXYZ(i, x * reach * full * size, y * reach * full * size, (Math.sign(up) * Math.abs(up) ** 0.8 + 0.72) * thick)
    // Light goes in at the top left and gathers at the far rim.
    const gather = smooth(0.25, 1, r) * (0.62 + 0.38 * ((x - y) / (r || 1)) * 0.7)
    const c = 0.5 + gather * 1.15
    colors[i * 3] = c
    colors[i * 3 + 1] = c
    colors[i * 3 + 2] = c
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  // The sphere's seam has two sets of vertices: give them one normal.
  const normal = geometry.attributes.normal
  for (let j = 0; j <= 40; j++) {
    const a = j * 73
    const b = a + 72
    const n = new THREE.Vector3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
  }
  return geometry
}

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

/** Tileable noise, blurred `radius` texels, from -1 to 1. */
function noiseField(size: number, radius: number, seed: number) {
  const random = seeded(seed)
  let field = Float32Array.from({ length: size * size }, () => random() * 2 - 1)
  for (let pass = 0; pass < (radius ? 2 : 0); pass++) {
    for (const dx of [1, 0]) {
      const next = new Float32Array(field.length)
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          let sum = 0
          for (let k = -radius; k <= radius; k++) sum += dx ? field[y * size + ((x + k + size) % size)] : field[((y + k + size) % size) * size + x]
          next[y * size + x] = sum / (radius * 2 + 1)
        }
      }
      field = next
    }
  }
  const peak = field.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6)
  return field.map((v) => v / peak)
}

function dataTexture(data: Uint8Array, size: number) {
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** A normal map from heights. */
function normalMap(height: Float32Array, size: number, strength: number) {
  const data = new Uint8Array(size * size * 4)
  const n = new THREE.Vector3()
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      n.set((at(x - 1, y) - at(x + 1, y)) * strength, (at(x, y - 1) - at(x, y + 1)) * strength, 1).normalize()
      data.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, (n.z * 0.5 + 0.5) * 255, 255], (y * size + x) * 4)
    }
  }
  return dataTexture(data, size)
}

/** Paper that was pressed down badly: creases that fade out, over soft waves. */
function wrinkleHeights(size: number, seed: number) {
  const random = seeded(seed)
  const height = noiseField(size, 14, seed + 3).map((v) => v * 1.1)
  for (let c = 0; c < 9; c++) {
    const angle = random() * Math.PI
    const cx = random() * size
    const cy = random() * size
    const long = size * (0.12 + random() * 0.3)
    const deep = (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const along = (x - cx) * Math.cos(angle) + (y - cy) * Math.sin(angle)
        const off = -(x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle) + Math.sin(along / 13) * 1.6
        const fade = 1 - Math.abs(along) / long
        if (fade > 0 && Math.abs(off) < 9) height[y * size + x] += deep * fade * Math.max(0, 1 - Math.abs(off) / (off > 0 ? 3 : 9))
      }
    }
  }
  return height
}

type Art = "badge" | "label" | "smiley" | "tile"
type Palette = Record<Art | "ink", string>

/** The four stickers, each with its white die-cut border. */
function drawSticker(ctx: CanvasRenderingContext2D, art: Art, palette: Palette, mono: string) {
  const S = 512
  ctx.clearRect(0, 0, S, S)
  ctx.save()
  ctx.lineCap = "round"
  ctx.fillStyle = "#f7f5f0"
  const disc = (r: number) => {
    ctx.beginPath()
    ctx.arc(256, 256, r, 0, 7)
    ctx.fill()
  }
  const block = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  if (art === "badge") {
    disc(252)
    ctx.fillStyle = palette.badge
    disc(230)
    ctx.strokeStyle = "#f7f5f0"
    ctx.lineCap = "butt"
    ctx.lineWidth = 64
    ctx.beginPath()
    ctx.arc(256, 256, 112, 0.78, Math.PI * 2 - 0.78)
    ctx.stroke()
  } else if (art === "smiley") {
    disc(252)
    ctx.fillStyle = palette.smiley
    disc(230)
    ctx.fillStyle = palette.ink
    for (const x of [192, 320]) {
      ctx.beginPath()
      ctx.ellipse(x, 200, 24, 44, 0, 0, 7)
      ctx.fill()
    }
    ctx.strokeStyle = palette.ink
    ctx.lineWidth = 30
    ctx.beginPath()
    ctx.arc(256, 238, 130, 0.35, Math.PI - 0.35)
    ctx.stroke()
  } else if (art === "label") {
    ctx.fillStyle = palette.label
    block(3, 3, 506, 506, 46)
    ctx.fillStyle = palette.ink
    // The mesh is wider than tall; draw as if it were square and let it stretch back.
    ctx.save()
    ctx.scale(1, 1.42)
    ctx.font = `800 138px ${mono}`
    ctx.textAlign = "center"
    ctx.letterSpacing = "-6px"
    ctx.fillText("1-BIT", 252, 176)
    ctx.restore()
    for (let i = 0; i < 22; i++) ctx.fillRect(58 + i * 18.4, 322, [11, 5, 8, 13][(i * 7) % 4], 112)
  } else {
    block(3, 3, 506, 506, 58)
    ctx.fillStyle = palette.tile
    block(26, 26, 460, 460, 40)
    ctx.fillStyle = palette.label
    for (let r = -5; r <= 5; r++) {
      for (let c = -5; c <= 5; c++) {
        const d = Math.hypot(r, c)
        if (d > 5.4) continue
        ctx.beginPath()
        ctx.arc(256 + c * 38, 256 + r * 38, 20 - d * 3, 0, 7)
        ctx.fill()
      }
    }
  }
  ctx.restore()
}

/** Where a sticker or a jelly sits. */
const STICKERS: { art: Art; w: number; h: number; x: number; z: number; angle: number; fold: number; toward: number; radius: number }[] = [
  { art: "badge", w: 0.768, h: 0.768, x: -0.694, z: -0.95, angle: 0.24, fold: 0.168, toward: 0.75, radius: 0.084 },
  { art: "smiley", w: 0.624, h: 0.624, x: 0.275, z: -0.718, angle: 0.16, fold: 0.156, toward: 2.4, radius: 0.066 },
  { art: "label", w: 0.912, h: 0.624, x: -0.061, z: -1.413, angle: -0.13, fold: 0.372, toward: 0.62, radius: 0.066 },
  { art: "tile", w: 0.624, h: 0.672, x: 0.806, z: -1.254, angle: -0.2, fold: 0.282, toward: 2.3, radius: 0.066 },
]
const lobes = (count: number, deep: number, phase = 0) => (a: number) => 1 - deep + deep * Math.cos((a - phase) * count)
const JELLIES: { on: "lid" | "face"; x: number; y: number; size: number; thick: number; hue: number; spin: number; outline: (a: number) => number }[] = [
  { on: "lid", x: -0.204, y: -0.718, size: 0.127, thick: 0.075, hue: 0, spin: 0.5, outline: lobes(2, 0.21) },
  { on: "lid", x: 0.428, y: -1.501, size: 0.121, thick: 0.085, hue: 0.61, spin: 0, outline: () => 1 },
  { on: "lid", x: 0.949, y: -0.674, size: 0.143, thick: 0.07, hue: 0.37, spin: 0.2, outline: lobes(5, 0.17) },
  { on: "face", x: -1.1, y: 0.42, size: 0.125, thick: 0.07, hue: 0.17, spin: 0.35, outline: lobes(3, 0.12, 0.5) },
]

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

type Mode = "feeding" | "hanging" | "held" | "loose" | "rest"

type Spot = { x: number; z: number; angle: number }

/** A sheet of paper. x and z are its centre on the desk; angle is clockwise from above. */
type Body = {
  id: number
  print: ReceiptPrint
  mode: Mode
  x: number
  z: number
  vx: number
  vz: number
  angle: number
  spin: number
  // The tilt the spring pulls back to while it is in the hand.
  home: number
  // On the slot: paper still inside, the next line's target, and the stretch.
  hidden: number
  target: number
  pause: number
  pull: number
  pullV: number
  // Off the slot: how far it is in the air (0 to 1), and the curl of its bottom end, in radians.
  lift: number
  liftV: number
  curl: number
  curlV: number
  flat: number
  // Grabbed point, from the sheet's centre, along its width and length.
  gu: number
  gv: number
  // The free place on the desk it was tossed to.
  goal?: Spot
  // From the hand to where the grabbed point really is; closes right after the tear.
  lagX: number
  lagZ: number
  // Shape it had on the slot, blended out after the tear.
  morph: number
  slot: { hidden: number; pull: number; angle: number }
  order: number
  base: number
  fade: number
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
  dirty: boolean
}

type Hand = {
  body: Body
  /** -1 when the printer moves the hand itself. */
  pointer: number
  // The pointer, in clip space. The hand is where its ray meets the hand's height.
  ndc?: THREE.Vector2
  startX: number
  startZ: number
  x: number
  z: number
  y: number
  vx: number
  vz: number
  script?: { t: number; side: number; reach: number; drop: number; goal: Spot }
}

type Phase = "idle" | "feeding" | "hanging"
type Settings = Required<Omit<ReceiptPrinterProps, "ref" | "className" | "deskColor" | "onPrint" | "onTear">> & Pick<ReceiptPrinterProps, "onPrint" | "onTear">

/** The slack paper's way from the slot down to the desk, by arc length. */
const PATH = (() => {
  const curve = new THREE.CubicBezierCurve(new THREE.Vector2(0, 0), new THREE.Vector2(0.3, -0.03), new THREE.Vector2(0.36, -SLOT_Y), new THREE.Vector2(0.98, -SLOT_Y))
  const count = 60
  const length = curve.getLength()
  return { length, points: Array.from({ length: count + 1 }, (_, i) => curve.getPointAt(i / count)), count }
})()

/** Point at distance q from the slot: [z, y]. `taut` straightens the hanging part. */
function along(q: number, taut: number, floor: number): [number, number] {
  if (q <= 0) return [Math.max(q, -0.3), SLOT_Y]
  if (q >= PATH.length) return [PATH.points[PATH.count].x + q - PATH.length, floor]
  const at = (q / PATH.length) * PATH.count
  const i = Math.min(PATH.count - 1, Math.floor(at))
  const a = PATH.points[i]
  const b = PATH.points[i + 1]
  const t = q / PATH.length
  const z = mixTo(a.x, b.x, at - i)
  const y = SLOT_Y + mixTo(a.y, b.y, at - i)
  // Pulled tight, it leaves the slot in nearly a straight line.
  const line = SLOT_Y * (1 - t) ** 1.25
  return [mixTo(z, PATH.points[PATH.count].x * t ** 0.92, taut * 0.8), mixTo(y, line, taut * 0.8) + floor * smooth(0.6, 1, t)]
}

type Stage = {
  print: () => boolean
  tear: (side?: "left" | "right") => boolean
  update: (settings: Settings) => void
  press: (down: boolean) => void
  dispose: () => void
}

type Report = {
  phase: (phase: Phase) => void
  sheets: (list: { id: number; label: string }[]) => void
  lost: () => void
}

/** Builds the scene inside `host` and runs it. Throws when WebGL is not available. */
function createStage(host: HTMLElement, button: HTMLElement, first: Settings, report: Report): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
  const canvas = renderer.domElement
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
  canvas.setAttribute("aria-hidden", "true")
  host.appendChild(canvas)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 0.82
  renderer.debug.checkShaderErrors = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  let settings = first
  let dark = false
  let mono = "monospace"
  let gone = false
  let ready = false
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  const trash = new Set<{ dispose: () => void }>()
  const keepFor = <T extends { dispose: () => void }>(item: T) => {
    trash.add(item)
    return item
  }

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 1.6, 1, 40)

  // --- Light: a small photo studio, seen only in reflections, plus one soft key light with shadows.
  const studio = new THREE.Scene()
  const panel = (w: number, h: number, x: number, y: number, z: number, power: number, tint = "#ffffff") => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }))
    mesh.position.set(x, y, z)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.17, 0.17, 0.172), side: THREE.BackSide }))
  studio.add(room)
  panel(9, 5, -5, 9, -3, 6.5, "#fffaf2")
  panel(3, 8, 9, 5, -2, 5, "#f4f7ff")
  panel(3, 8, -10, 3.5, 1, 3.5, "#fff4e6")
  panel(12, 2.2, 0, 4.5, -10, 9, "#ffffff")
  panel(8, 3, 1, 5, 9, 1.3, "#ffffff")
  panel(7, 0.8, 0, 6, 6.5, 7)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(studio)
  scene.environment = environment.texture
  pmrem.dispose()
  studio.traverse((item) => {
    if (item instanceof THREE.Mesh) {
      item.geometry.dispose()
      item.material.dispose()
    }
  })

  // Four lights close together: their shadows add up to one that softens with distance.
  const keys: THREE.DirectionalLight[] = []
  for (const [x, z] of [[-0.7, -0.4], [0.5, -0.7], [0.7, 0.5], [-0.5, 0.7]]) {
    const light = new THREE.DirectionalLight("#fffaf5", 0.45)
    light.position.set(-2.6 + x * 0.6, 7.2, 1.7 + z * 0.6)
    light.target.position.set(0, 0.3, 0.2)
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    const view = light.shadow.camera
    view.left = -4.2
    view.right = 4.2
    view.top = 3.6
    view.bottom = -3.6
    view.near = 2
    view.far = 13
    light.shadow.radius = 13
    light.shadow.bias = -0.0004
    light.shadow.normalBias = 0.02
    scene.add(light, light.target)
    keys.push(light)
    keepFor(light)
  }
  // From behind: draws the outline of the printer on a dark desk.
  const rimLeft = new THREE.DirectionalLight("#dfe8ff", 0)
  rimLeft.position.set(-6, 3, -5)
  const rimRight = new THREE.DirectionalLight("#dfe8ff", 0)
  rimRight.position.set(6, 2.5, -4)
  scene.add(rimLeft, rimRight)
  // A weak one from the camera side opens the front, which the key light only grazes.
  const fill = new THREE.DirectionalLight("#ffffff", 2.1)
  fill.position.set(1.5, 2.2, 7)
  scene.add(fill)

  // --- Materials
  const GRAIN = 256
  const fine = noiseField(GRAIN, 1, 11)
  const coarse = noiseField(GRAIN, 4, 23)
  const grain = keepFor(normalMap(fine, GRAIN, 1.15))
  const roughData = new Uint8Array(GRAIN * GRAIN * 4)
  for (let i = 0; i < fine.length; i++) {
    const v = clamp(214 + coarse[i] * 8 + fine[i] * 14, 0, 255)
    roughData.set([255, v, 0, 255], i * 4)
  }
  const rough = keepFor(dataTexture(roughData, GRAIN))
  // Fine enough to read as moulded plastic; any larger and it looks like leather.
  grain.repeat.set(5, 5)
  rough.repeat.set(5, 5)
  // Every solid part shares one shader, and all paper another: fewer programs, so it starts sooner.
  const matter = (options: THREE.MeshPhysicalMaterialParameters, bumps = 0) =>
    keepFor(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughnessMap: rough, normalMap: grain, normalScale: new THREE.Vector2(bumps, bumps), clearcoat: 0.01, clearcoatRoughness: 0.4, ...options }))
  const plastic = matter({ roughness: 0.52 }, 0.07)
  const base = matter({ roughness: 0.56 }, 0.07)
  const inside = matter({ color: "#050506", roughness: 0.95, envMapIntensity: 0.12 })
  const steel = matter({ color: "#d5d6d9", metalness: 1, roughness: 0.34, envMapIntensity: 1.5 })
  const rubber = matter({ color: "#161618", roughness: 0.8, envMapIntensity: 0.25 }, 0.1)
  const sheet = (options: THREE.MeshPhysicalMaterialParameters) =>
    new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, transparent: true, alphaTest: 0.05, clearcoat: 0.01, clearcoatRoughness: 0.3, ...options })
  const white = (geometry: THREE.BufferGeometry) => {
    if (!geometry.attributes.color) geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3))
    return geometry
  }

  const printer = new THREE.Group()
  scene.add(printer)
  const solid: THREE.Object3D[] = []
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = printer) => {
    const mesh = new THREE.Mesh(keepFor(white(geometry)), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    solid.push(mesh)
    return mesh
  }

  // --- Printer. A dark core shows through the gaps between the parts.
  add(roundBox(BODY_W - 0.1, 1.15, BODY_D - 0.5, 0.05), inside, 0, 0.66, -BODY_D / 2 - 0.2)
  for (const x of [-0.95, 0.95]) for (const z of [-0.3, -BODY_D + 0.3]) add(roundBox(0.42, 0.08, 0.3, 0.03, undefined, 3), rubber, x, 0.035, z)
  add(roundBox(BODY_W - 0.09, 0.2, BODY_D - 0.08, 0.07), base, 0, 0.155, -BODY_D / 2)
  add(roundBox(BODY_W, 0.76, BODY_D - 0.46, 0.09), plastic, 0, 0.655, -BODY_D / 2 - 0.23)

  // Front: one block with the slot cut through it.
  const face = new THREE.Shape()
  const FACE_H = 0.76
  const bevel = 0.055
  roundRect(face, -BODY_W / 2 + bevel, 0.275 + bevel, BODY_W - bevel * 2, FACE_H - bevel * 2, 0.05)
  face.holes.push(roundRect(new THREE.Path(), -0.99, 0.5, 1.98, 0.4, 0.075))
  const front = add(soften(new THREE.ExtrudeGeometry(face, { depth: 0.36, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 7, curveSegments: 10 })), plastic, 0, 0, -0.36 - bevel)
  front.name = "front"

  // Inside the slot: a dark well, the rubber roller, and the cutter with its teeth.
  add(new THREE.BoxGeometry(2.05, 0.5, 0.02), inside, 0, 0.7, -0.44)
  const roller = new THREE.CylinderGeometry(0.075, 0.075, 1.8, 28)
  roller.rotateZ(Math.PI / 2)
  add(roller, rubber, 0, SLOT_Y - 0.085, -0.2)
  add(roundBox(1.9, 0.045, 0.07, 0.014, undefined, 3), steel, 0, 0.775, -0.045)
  const saw = new THREE.Shape()
  saw.moveTo(-0.92, 0.05)
  for (let i = 0; i < 92; i++) {
    saw.lineTo(-0.92 + i * 0.02, 0.018)
    saw.lineTo(-0.91 + i * 0.02, 0)
  }
  saw.lineTo(0.92, 0.018)
  saw.lineTo(0.92, 0.05)
  add(new THREE.ExtrudeGeometry(saw, { depth: 0.012, bevelEnabled: false }), steel, 0, 0.712, -0.022)

  // Top cover, higher at the back, and the lid let into it.
  const RISE = 0.075
  const CAP = 1.42
  const cover = roundBox(BODY_W + 0.05, 0.4, BODY_D + 0.05, 0.12, (p, n) => {
    if (p.y > -0.05) {
      p.y -= RISE * (p.z - BODY_D / 2)
      n.z += RISE * n.y
      n.normalize()
    }
  }, 9)
  add(cover, plastic, 0, CAP - 0.2 - 0.004, -BODY_D / 2)
  const lid = new THREE.Group()
  lid.position.set(0, CAP, 0)
  lid.rotation.x = Math.atan(RISE)
  printer.add(lid)
  add(roundBox(2.2, 0.02, 1.56, 0.009, undefined, 3), inside, 0, -0.004, -1.08, lid)
  add(roundBox(2.15, 0.06, 1.51, 0.028), plastic, 0, 0.004, -1.08, lid)
  // Lid release
  const latch = new THREE.Group()
  latch.position.set(BODY_W / 2 + 0.02, CAP + 0.02, -0.72)
  latch.rotation.x = Math.atan(RISE)
  printer.add(latch)
  add(roundBox(0.3, 0.14, 0.34, 0.045), plastic, 0, 0, 0, latch)
  for (let i = 0; i < 5; i++) add(roundBox(0.2, 0.03, 0.024, 0.011, undefined, 3), plastic, 0, 0.072, -0.096 + i * 0.048, latch)

  // Button in its well, and three lights.
  const well = add(roundBox(0.27, 0.27, 0.03, 0.013, undefined, 3), inside, 1.15, 0.445, -0.01)
  well.castShadow = false
  const key = add(roundBox(0.22, 0.22, 0.1, 0.032), plastic, 1.15, 0.445, -0.006)
  const lamps: THREE.MeshPhysicalMaterial[] = []
  for (let i = 0; i < 3; i++) {
    const y = 0.9 - i * 0.118
    const ring = new THREE.CylinderGeometry(0.044, 0.044, 0.012, 32)
    ring.rotateX(Math.PI / 2)
    add(ring, inside, 1.15, y, 0.001).castShadow = false
    const dome = new THREE.SphereGeometry(0.03, 24, 16)
    dome.scale(1, 1, 0.65)
    const glass = matter({ color: "#5c5e63", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 })
    add(dome, glass, 1.15, y, 0.006).castShadow = false
    lamps.push(glass)
  }
  const glow = new THREE.PointLight("#ffffff", 0, 0.7, 2)
  glow.position.set(1.15, 0.9, 0.09)
  printer.add(glow)
  const halo = document.createElement("canvas")
  halo.width = halo.height = 64
  const haloCtx = halo.getContext("2d")
  if (haloCtx) {
    const g = haloCtx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, "rgba(255,255,255,.75)")
    g.addColorStop(0.25, "rgba(255,255,255,.22)")
    g.addColorStop(1, "rgba(255,255,255,0)")
    haloCtx.fillStyle = g
    haloCtx.fillRect(0, 0, 64, 64)
  }
  const shine = new THREE.Sprite(keepFor(new THREE.SpriteMaterial({ map: keepFor(new THREE.CanvasTexture(halo)), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })))
  shine.position.set(1.15, 0.9, 0.05)
  shine.scale.setScalar(0.3)
  printer.add(shine)

  // --- Stickers and jellies
  const stickers = STICKERS.map((spec, i) => {
    const art = document.createElement("canvas")
    art.width = art.height = 512
    const back = document.createElement("canvas")
    back.width = back.height = 512
    const prepare = (source: HTMLCanvasElement) => {
      const texture = keepFor(new THREE.CanvasTexture(source))
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 16
      return texture
    }
    const map = prepare(art)
    const backMap = prepare(back)
    const wrinkles = keepFor(normalMap(wrinkleHeights(128, i * 13 + 5), 128, 0.75))
    const geometry = keepFor(white(stickerGeometry(spec.w, spec.h, spec.fold, spec.toward, spec.radius, i * 2.1)))
    // The underside: the same sheet turned inside out, a hair behind.
    const reverse = keepFor(geometry.clone())
    const [at, normal] = [reverse.attributes.position, reverse.attributes.normal]
    for (let k = 0; k < at.count; k++) {
      at.setXYZ(k, at.getX(k) - normal.getX(k) * 0.003, at.getY(k) - normal.getY(k) * 0.003, at.getZ(k) - normal.getZ(k) * 0.003)
    }
    const bumps = { normalMap: wrinkles, normalScale: new THREE.Vector2(0.75, 0.75) }
    const top = new THREE.Mesh(geometry, keepFor(sheet({ ...bumps, map, color: "#d6d6d6", roughness: 0.55, clearcoat: 0.22, envMapIntensity: 0.42 })))
    const under = new THREE.Mesh(reverse, keepFor(sheet({ ...bumps, map: backMap, roughness: 0.8, envMapIntensity: 0.6 })))
    for (const mesh of [under, top]) {
      mesh.position.set(spec.x, 0.034 + i * 0.006, spec.z)
      mesh.rotation.y = spec.angle
      mesh.receiveShadow = true
      mesh.renderOrder = i
      lid.add(mesh)
    }
    top.castShadow = true
    return { art, back, map, backMap, name: spec.art }
  })
  const jellies = JELLIES.map((spec) => {
    const material = matter({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 })
    const mesh = new THREE.Mesh(keepFor(jellyGeometry(spec.size, spec.thick, spec.outline)), material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (spec.on === "lid") {
      mesh.position.set(spec.x, 0.045, spec.y)
      mesh.rotation.set(-Math.PI / 2, 0, spec.spin)
      lid.add(mesh)
    } else {
      mesh.position.set(spec.x, spec.y, 0)
      mesh.rotation.z = spec.spin
      printer.add(mesh)
    }
    return { material, hue: spec.hue }
  })

  // --- Desk: only its shadows and a faint dot grid are drawn, the colour is the page's.
  const ground = new THREE.Mesh(keepFor(new THREE.PlaneGeometry(24, 24)), keepFor(new THREE.ShadowMaterial({ opacity: 0.3 })))
  ground.rotation.x = -Math.PI / 2
  // Average the four shadows; the stock material multiplies them into one hard shape.
  ground.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <shadowmask_pars_fragment>",
      THREE.ShaderChunk.shadowmask_pars_fragment.replace("float shadow = 1.0;", "float shadow = 0.0;").replace("shadow *= receiveShadow ? getShadow( directionalShadowMap", "shadow += receiveShadow ? getShadow( directionalShadowMap").replace("return shadow;", "return shadow / 4.0;"),
    )
  }
  ground.receiveShadow = true
  scene.add(ground)
  const contact = document.createElement("canvas")
  contact.width = 256
  contact.height = 256
  const contactCtx = contact.getContext("2d")
  if (contactCtx) {
    contactCtx.filter = "blur(13px)"
    contactCtx.fillStyle = "#000"
    contactCtx.fillRect(46, 46, 164, 164)
  }
  const pool = new THREE.Mesh(
    keepFor(new THREE.PlaneGeometry((BODY_W * 256) / 158, (BODY_D * 256) / 156)),
    keepFor(new THREE.MeshBasicMaterial({ map: keepFor(new THREE.CanvasTexture(contact)), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false })),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.set(0, 0.001, -BODY_D / 2 + 0.03)
  scene.add(pool)
  const dotCanvas = document.createElement("canvas")
  dotCanvas.width = dotCanvas.height = 128
  const dotCtx = dotCanvas.getContext("2d")
  if (dotCtx) {
    dotCtx.fillStyle = "#fff"
    dotCtx.beginPath()
    dotCtx.arc(64, 64, 6, 0, 7)
    dotCtx.fill()
  }
  const dotMap = keepFor(new THREE.CanvasTexture(dotCanvas))
  dotMap.wrapS = dotMap.wrapT = THREE.RepeatWrapping
  dotMap.repeat.set(24 / 0.17, 24 / 0.17)
  dotMap.anisotropy = 16
  const dots = new THREE.Mesh(ground.geometry, keepFor(new THREE.MeshBasicMaterial({ map: dotMap, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false })))
  dots.rotation.x = -Math.PI / 2
  dots.position.y = 0.0005
  dots.renderOrder = -1
  scene.add(dots)

  // --- Paper
  const bodies: Body[] = []
  const images = new Map<string, HTMLImageElement | "loading" | "failed">()
  let hand: Hand | null = null
  let live: Body | null = null
  let count = 0
  let order = 1
  let wait = 0
  let side = -1
  let raf = 0
  let last = 0
  let carry = 0
  let visible = false
  let still = 0
  let edge = 2.6
  let pressed = 0
  let pressTo = 0
  let rock = 0
  let rockV = 0

  const audio = { ctx: null as AudioContext | null }
  const play = (seconds: number, hz: number, volume: number) => {
    // Browsers only allow sound after the first tap or key press.
    if (!settings.sound || !navigator.userActivation?.hasBeenActive) return
    audio.ctx ??= new AudioContext()
    if (audio.ctx.state === "suspended") void audio.ctx.resume()
    burst(audio.ctx, seconds, hz, volume)
  }

  const describe = () => report.sheets(bodies.filter((b) => b.fade === 1).map((b) => ({ id: b.id, label: `Printed photo: ${b.print.alt ?? b.print.title}` })))

  const paperGeometry = () => {
    const geometry = new THREE.BufferGeometry()
    const total = (COLS + 1) * (ROWS + 1)
    const uv = new Float32Array(total * 2)
    const index: number[] = []
    for (let j = 0; j <= ROWS; j++) {
      for (let i = 0; i <= COLS; i++) {
        const k = j * (COLS + 1) + i
        uv[k * 2] = i / COLS
        uv[k * 2 + 1] = 1 - j / ROWS
        if (i < COLS && j < ROWS) index.push(k, k + COLS + 1, k + 1, k + 1, k + COLS + 1, k + COLS + 2)
      }
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(total * 3).fill(1), 3))
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    geometry.setIndex(index)
    return geometry
  }

  const paintSheet = (body: Body) => {
    const image = images.get(body.print.src)
    const drawn = drawSheet(body.print, image instanceof HTMLImageElement ? image : undefined, { paper: settings.paperColor, ink: settings.inkColor, mono, dither: settings.dither }, body.id)
    const material = body.mesh.material
    material.map?.dispose()
    const texture = new THREE.CanvasTexture(drawn)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
    material.map = texture
  }

  const scrap = (body: Body) => {
    scene.remove(body.mesh)
    body.mesh.geometry.dispose()
    body.mesh.material.map?.dispose()
    body.mesh.material.dispose()
    bodies.splice(bodies.indexOf(body), 1)
  }

  const fibre = keepFor(dataTexture(grain.image.data as Uint8Array, GRAIN))
  fibre.repeat.set(3, 4.4)
  const rowZ = new Float32Array(ROWS + 1)
  const rowY = new Float32Array(ROWS + 1)
  const PRINTER_TOP = CAP + 0.35

  /** Half of the sheet's reach along x and z, turned as it is. */
  const reach = (body: Spot) => {
    const c = Math.abs(Math.cos(body.angle))
    const s = Math.abs(Math.sin(body.angle))
    return [(c * PAPER_W + s * PAPER_L) / 2, (s * PAPER_W + c * PAPER_L) / 2]
  }
  /** How far it is over the printer, 0 to 1. */
  const over = (body: Body) => {
    const [ex, ez] = reach(body)
    const x = BODY_W / 2 + 0.12 + ex - Math.abs(body.x)
    // In the hand it goes up early, to clear the cover.
    const z = (body.mode === "held" ? 0.42 : 0.12) + ez - body.z
    return clamp(Math.min(x, z) / 0.3, 0, 1)
  }
  /** Whether it leaves the printer sideways, when that is nearer and still on screen, or towards the front. */
  const aside = (ex: number, x: number, z: number) => x * 0.7 < z && BODY_W / 2 + ex < edge + 0.6
  /** Too low to pass over the printer: it stays in front or beside it. */
  const blocked = (body: Body) => {
    if (heightOf(body) > CAP + 0.1) return
    const [ex, ez] = reach(body)
    const x = BODY_W / 2 + 0.06 + ex - Math.abs(body.x)
    const z = 0.09 + ez - body.z
    if (x <= 0 || z <= 0) return
    if (aside(ex, x, z)) {
      const way = Math.sign(body.x || 1) * x
      body.x += way
      body.lagX += way
      if (body.vx * way < 0) body.vx = 0
    } else {
      body.z += z
      body.lagZ += z
      if (body.vz < 0) body.vz = 0
    }
  }
  const heightOf = (body: Body) => body.lift * mixTo(0.42, PRINTER_TOP, smooth(0, 1, over(body)))

  /** Bends the mesh into the shape of the moment. */
  const shape = (body: Body) => {
    const position = body.mesh.geometry.attributes.position
    const color = body.mesh.geometry.attributes.color
    const onSlot = body.mode === "feeding" || body.mode === "hanging"
    const morph = onSlot ? 1 : body.morph
    const floor = body.base
    // Off the slot: turn each row a little more than the last, starting at the middle.
    if (morph < 1) {
      const slope = (v: number) =>
        body.curl * smooth(PAPER_L * 0.12, PAPER_L * 0.5, v) - (0.26 + body.curl * 0.2) * smooth(PAPER_L * 0.26, PAPER_L * 0.5, -v) * (1 - body.flat) - body.lift * 0.34 * (v - body.gv)
      const mid = ROWS / 2
      const dv = PAPER_L / ROWS
      rowZ[mid] = 0
      rowY[mid] = 0
      for (let j = mid + 1; j <= ROWS; j++) {
        const a = slope((j - 0.5) * dv - PAPER_L / 2)
        rowZ[j] = rowZ[j - 1] + Math.cos(a) * dv
        rowY[j] = rowY[j - 1] + Math.sin(a) * dv
      }
      for (let j = mid - 1; j >= 0; j--) {
        const a = slope((j + 0.5) * dv - PAPER_L / 2)
        rowZ[j] = rowZ[j + 1] - Math.cos(a) * dv
        rowY[j] = rowY[j + 1] - Math.sin(a) * dv
      }
      const low = Math.min(...rowY)
      const grabbed = rowY[clamp(Math.round((body.gv / PAPER_L + 0.5) * ROWS), 0, ROWS)]
      const height = heightOf(body)
      const air = smooth(0, 0.6, body.lift)
      for (let j = 0; j <= ROWS; j++) rowY[j] = Math.max(floor, mixTo(rowY[j] - low + floor, rowY[j] - grabbed + height + floor, air))
    }
    const from = onSlot ? { hidden: body.hidden, pull: body.pull, angle: body.angle } : body.slot
    const taut = clamp(from.pull / MAX_PULL, 0, 1)
    for (let j = 0; j <= ROWS; j++) {
      const v = (j / ROWS) * PAPER_L
      const q = v - from.hidden + from.pull * smooth(0, 0.24, v)
      const [pz, py] = morph > 0 ? along(q, taut, floor) : [0, 0]
      // The slot's lip keeps the light off the paper just below it.
      const shade = onSlot || morph > 0 ? 1 - 0.72 * morph * Math.exp(-Math.max(0, q) / 0.085) : 1
      for (let i = 0; i <= COLS; i++) {
        const k = j * (COLS + 1) + i
        const u = (i / COLS - 0.5) * PAPER_W
        let x = 0
        let y = 0
        let z = 0
        if (morph > 0) {
          const [tx, tz] = turn(u, Math.max(0, pz), from.angle)
          x = tx
          y = py + smooth(0.5, 1.6, q) * 0.05 * (2 * (u / PAPER_W)) ** 4
          z = tz + Math.min(0, pz) + SLOT_Z
        }
        if (morph < 1) {
          const [tx, tz] = turn(u, rowZ[j], body.angle)
          const w = Math.abs((2 * u) / PAPER_W)
          x = mixTo(tx + body.x, x, morph)
          y = mixTo(rowY[j] + (0.045 + body.lift * 0.05) * w ** 3 * (1 - body.flat), y, morph)
          z = mixTo(tz + body.z, z, morph)
        }
        position.setXYZ(k, x, y, z)
        color.setXYZ(k, shade, shade, shade)
      }
    }
    position.needsUpdate = true
    color.needsUpdate = true
    body.mesh.geometry.computeVertexNormals()
  }

  /** The centre and tilt of a sheet on the slot. */
  const seat = (body: Body) => {
    const [z] = along(PAPER_L / 2 - body.hidden + body.pull, clamp(body.pull / MAX_PULL, 0, 1), 0)
    const [x, dz] = turn(0, Math.max(0, z), body.angle)
    body.x = x
    body.z = dz + SLOT_Z
  }

  const setPhase = (phase: Phase) => {
    report.phase(phase)
    const busy = phase === "feeding"
    const tint = new THREE.Color(busy ? settings.busyColor : settings.ledColor)
    lamps[0].color.copy(tint)
    lamps[0].emissive.copy(tint)
    lamps[0].emissiveIntensity = 1.9
    glow.color.copy(tint)
    glow.intensity = 0.07
    shine.material.color.copy(tint)
    still = 0
  }

  const load = (src: string) => {
    if (images.has(src)) return
    images.set(src, "loading")
    const image = new Image()
    new Promise((done, fail) => {
      image.onload = done
      image.onerror = fail
      loadReadable(image, src)
    }).then(
      () => {
        images.set(src, image)
        for (const body of bodies) if (body.print.src === src) paintSheet(body)
        begin()
      },
      () => {
        images.set(src, "failed")
        begin()
      },
    )
  }

  const start = () => {
    const { prints } = settings
    if (live || !prints.length || gone || !ready) return false
    const id = count++
    const print = prints[id % prints.length]
    const mesh = new THREE.Mesh(paperGeometry(), sheet({ normalMap: fibre, normalScale: new THREE.Vector2(0.1, 0.1), roughness: 0.78, envMapIntensity: 0.62 }))
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    const body: Body = {
      id, print, mesh,
      mode: reduced ? "hanging" : "feeding",
      x: 0, z: 0, vx: 0, vz: 0, angle: 0, spin: 0, home: 0,
      hidden: reduced ? 0 : PAPER_L, target: PAPER_L, pause: 0.05, pull: 0, pullV: 0,
      lift: 0, liftV: 0, curl: 0.2, curlV: 0, flat: 0, gu: 0, gv: 0, lagX: 0, lagZ: 0,
      morph: 1, slot: { hidden: 0, pull: 0, angle: 0 }, order: ++order, base: 0.006, fade: 1, dirty: true,
    }
    scene.add(mesh)
    bodies.push(body)
    paintSheet(body)
    seat(body)
    shape(body)
    live = body
    wait = 0
    load(prints[(id + 1) % prints.length].src)
    settings.onPrint?.(print)
    setPhase(reduced ? "hanging" : "feeding")
    // The oldest ones make room.
    const loose = bodies.filter((b) => b !== live && b !== hand?.body && b.fade === 1)
    for (const old of loose.slice(0, Math.max(0, loose.length - settings.keep))) {
      old.fade = 0.999
    }
    describe()
    return true
  }

  const rip = (body: Body) => {
    body.slot = { hidden: body.hidden, pull: body.pull, angle: body.angle }
    body.morph = 1
    body.mode = "held"
    body.order = ++order
    body.home = 0
    body.curlV += 5
    live = null
    wait = settings.autoPrint ? NEXT_DELAY : 0
    haptic(14)
    play(0.24, 3400, 0.35)
    rockV = reduced ? 0 : 1
    settings.onTear?.(body.print)
    setPhase("idle")
  }

  const grab = (body: Body, u: number, v: number, x: number, z: number, y: number, pointer: number): Hand => {
    body.gu = u
    body.gv = v
    body.goal = undefined
    if (body.mode === "loose" || body.mode === "rest") {
      body.mode = "held"
      body.home = body.angle
      body.morph = 0
      body.order = ++order
      const [ox, oz] = turn(u, v, body.angle)
      body.lagX = body.x + ox - x
      body.lagZ = body.z + oz - z
    }
    body.dirty = true
    hand = { body, pointer, startX: x, startZ: z, x, z, y, vx: 0, vz: 0 }
    return hand
  }

  const checkTear = () => {
    if (hand?.body.mode !== "hanging") return
    const { body } = hand
    const dx = hand.x - hand.startX
    const dz = Math.max(0, hand.z - hand.startZ)
    if (Math.hypot(dx * 0.8, dz) <= TEAR_DRAG) return
    // It rips at the slot and jumps the last bit into the hand.
    const [ox, oz] = turn(body.gu, body.gv, body.angle)
    body.lagX = body.x + ox - hand.x
    body.lagZ = body.z + oz - hand.z
    rip(body)
  }

  const letGo = () => {
    if (!hand) return
    const { body, vx, vz, script } = hand
    hand = null
    if (body.mode === "feeding") return
    if (body.mode === "hanging") {
      if (vz < TEAR_SPEED) return // It springs back up to the slot.
      rip(body)
    }
    const speed = Math.hypot(vx, vz)
    const limit = speed > MAX_THROW ? MAX_THROW / speed : 1
    body.mode = "loose"
    body.vx = vx * limit
    body.vz = vz * limit
    body.spin = clamp(body.spin, -2.6, 2.6) * (script ? 0.35 : 1)
    const end = landing(body)
    body.goal = script?.goal ?? (end.clear ? undefined : placeFor(body, end))
  }

  /** Whether two sheets share some desk, judged by the boxes around them. */
  const touching = (a: Spot, b: Spot) => {
    const [ax, az] = reach(a)
    const [bx, bz] = reach(b)
    return Math.abs(a.x - b.x) < ax + bx && Math.abs(a.z - b.z) < az + bz
  }
  const covered = (body: Body) => body !== live && body.mode !== "held" && bodies.some((other) => other !== body && other.order > body.order && other.fade === 1 && touching(body, other))

  /** The nearest free place, or the one whose sheet has lain longest; that sheet then makes room. */
  const placeFor = (body: Body, near: { x: number; z: number }, toward?: number): Spot => {
    const wobble = Math.sin((body.id + 1) * 7.3)
    const lying = bodies.filter((b) => b !== live && b !== body && b.fade === 1)
    const spots = PLACES.filter((place) => !toward || place.side === toward).map((place) => {
      const spot = { x: place.side * (PLACE_X + wobble * 0.05), z: place.z + wobble * 0.05, angle: place.side * (0.055 + wobble * 0.035) }
      const there = lying.filter((b) => touching(b.goal ?? b, spot))
      return { spot, there, age: Math.max(0, ...there.map((b) => b.order)), away: Math.hypot(spot.x - near.x, spot.z - near.z) }
    })
    const { spot, there } = spots.reduce((best, next) => (next.age < best.age || (next.age === best.age && next.away < best.away) ? next : best))
    for (const old of there) old.fade = 0.999
    return spot
  }
  /** Where a toss will end, and whether the sheet would cover the printer, its next print or another sheet there. */
  const landing = (body: Body) => {
    const spot = { x: body.x + body.vx / SLIDE, z: body.z + body.vz / SLIDE, angle: body.angle + body.spin / SPIN }
    const [ex, ez] = reach(spot)
    const x = clamp(spot.x, -edge, edge)
    const z = clamp(spot.z, -1.3, 1.9)
    const blocks = [
      [0, -BODY_D / 2, BODY_W / 2, BODY_D / 2],
      [0, PAPER_L / 2, PAPER_W / 2, PAPER_L / 2],
    ]
    const clear =
      !blocks.some(([bx, bz, w, h]) => Math.abs(x - bx) < ex + w && Math.abs(z - bz) < ez + h) &&
      !bodies.some((b) => b !== body && b !== live && b.fade === 1 && touching(b.goal ?? b, { ...spot, x, z }))
    return { x, z, clear }
  }

  const step = (body: Body, dt: number) => {
    const held = hand?.body === body ? hand : null
    if (body.mode === "feeding") {
      // A thermal printer moves in short bursts: feed a line, stop, feed.
      if (body.pause > 0) body.pause -= dt
      else if (body.target > 0) {
        body.target = Math.max(0, body.target - LINE)
        body.pause = LINE_PAUSE + Math.random() * LINE_JITTER
        play(0.04, 2200, 0.12)
      }
      body.hidden += (body.target - body.hidden) * Math.min(1, FEED_RATE * dt)
      if (body.target === 0 && body.hidden < 0.001) {
        body.hidden = 0
        body.mode = "hanging"
        setPhase("hanging")
        if (held) {
          // Grabbed while it printed: the pull starts now.
          held.startX = held.x
          held.startZ = held.z
          body.gv = clamp(held.z + 0.4 - PAPER_L / 2, -PAPER_L / 2, PAPER_L / 2)
        }
      }
      seat(body)
    } else if (body.mode === "hanging") {
      if (held) {
        const pull = damp(Math.max(0, held.z - held.startZ), MAX_PULL)
        const tilt = clamp(-Math.atan2(held.x - held.startX, Math.max(body.gv + PAPER_L / 2, 0.5)) * 0.4, -0.18, 0.18)
        body.pull += (pull - body.pull) * Math.min(1, 40 * dt)
        body.spin = (tilt - body.angle) * 30
        body.angle += body.spin * dt
      } else {
        body.pullV += (-420 * body.pull - 20 * body.pullV) * dt
        body.pull += body.pullV * dt
        body.spin += (-240 * body.angle - 9 * body.spin) * dt
        body.angle += body.spin * dt
      }
      seat(body)
    } else if (body.mode === "held" && held) {
      // The sheet trails the grabbed point: air drags on its middle.
      const [rx, rz] = turn(-body.gu, -body.gv, body.angle)
      const drag = clamp((rz * held.vx - rx * held.vz) * DRAG, -46, 46) * (held.script ? 0.42 : 1)
      body.spin += (drag - TILT_K * (body.angle - body.home) - TILT_C * body.spin) * dt
      body.angle += body.spin * dt
      body.home += (body.angle - body.home) * Math.min(1, 1.6 * dt)
      const close = Math.exp(-20 * dt)
      body.lagX *= close
      body.lagZ *= close
      const [ox, oz] = turn(body.gu, body.gv, body.angle)
      body.x = held.x + body.lagX - ox
      body.z = held.z + body.lagZ - oz
      blocked(body)
    } else if (body.mode === "loose") {
      const { goal } = body
      if (goal) {
        body.vx += ((goal.x - body.x) * 46 - 8 * body.vx) * dt
        body.vz += ((goal.z - body.z) * 46 - 8 * body.vz) * dt
        body.spin += ((goal.angle - body.angle) * 40 - 5 * body.spin) * dt
      }
      const slow = Math.exp(-SLIDE * dt)
      body.vx *= slow
      body.vz *= slow
      body.spin *= Math.exp(-SPIN * dt)
      // Enough of the sheet stays in reach, and none of it ends on the printer.
      const cover = over(body)
      const [ex, ez] = reach(body)
      const outX = BODY_W / 2 + 0.12 + ex - Math.abs(body.x)
      const outZ = 0.12 + ez - body.z
      const sideways = aside(ex, outX, outZ)
      const wall = sideways ? Math.max(edge, BODY_W / 2 + 0.16 + ex) : edge
      if (!goal) {
        body.vx += (clamp(body.x, -wall, wall) - body.x) * 90 * dt
        body.vz += (clamp(body.z, -1.3, 1.9) - body.z) * 90 * dt
      }
      if (cover > 0) {
        // The small constant carries it all the way out, not just nearly.
        if (sideways) body.vx += Math.sign(body.x || 1) * (Math.min(outX, 0.6) * 60 + 1.5) * dt
        else body.vz += (Math.min(outZ, 0.6) * 60 + 1.5) * dt
      }
      body.x += body.vx * dt
      body.z += body.vz * dt
      if (cover < 1 || body.lift < 0.5) blocked(body)
      body.angle += body.spin * dt
    }

    const free = body.mode === "held" || body.mode === "loose" || body.mode === "rest"
    const speed = held ? Math.hypot(held.vx, held.vz) : Math.hypot(body.vx, body.vz)
    const wanted = body.mode === "held" ? 1 : body.mode === "loose" ? Math.max(Math.min(0.6, speed / 9), over(body)) : 0
    body.liftV += ((wanted - body.lift) * 260 - 28 * body.liftV) * dt
    body.lift = Math.max(0, body.lift + body.liftV * dt)
    // A sheet on top presses it flat, or its curled ends would poke through.
    const press = covered(body) ? 1 : 0
    body.flat += (press - body.flat) * Math.min(1, 16 * dt)
    const bend = press ? 0 : body.mode === "held" || body.mode === "loose" ? 0.3 + Math.min(0.9, speed * 0.09) : 0.24 + (body.id % 3) * 0.05
    body.curlV += ((bend - body.curl) * 210 - 12 * body.curlV) * dt
    body.curl += body.curlV * dt
    if (free) body.morph = body.morph < 0.004 ? 0 : body.morph * Math.exp(-17 * dt)

    // It rests on whatever lies under it.
    let under = 0
    for (const other of bodies) {
      if (other === body || other.order > body.order || other === live) continue
      if (touching(body, other)) under = Math.max(under, other.base + 0.03)
    }
    body.base += (Math.max(0.006, under) - body.base) * Math.min(1, 14 * dt)
    if (body.fade < 1) body.fade = Math.max(0, body.fade - dt * 3.2)

    if (body.mode === "loose" && speed < 0.03 && Math.abs(body.spin) < 0.02 && Math.abs(body.curlV) < 0.02 && Math.abs(press - body.flat) < 0.01 && body.lift < 0.004 && body.morph === 0) {
      body.mode = "rest"
      body.lift = 0
      body.liftV = 0
    }
  }

  // --- Camera
  const target = new THREE.Vector3(0, 0.3, 0.12)
  const AWAY = new THREE.Vector3(0, Math.sin(0.88), Math.cos(0.88)).multiplyScalar(VIEW)
  const corner = new THREE.Vector3()
  const aim = () => {
    camera.position.copy(target).add(AWAY)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    // The real button lies over the drawn one.
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    corner.set(1.15, 0.445, 0.05).project(camera)
    const x = ((corner.x + 1) / 2) * w
    const y = ((1 - corner.y) / 2) * h
    corner.set(1.29, 0.445, 0.05).project(camera)
    const size = Math.max(24, (((corner.x + 1) / 2) * w - x) * 2)
    button.style.transform = `translate(${(x - size / 2).toFixed(1)}px,${(y - size / 2).toFixed(1)}px)`
    button.style.width = button.style.height = `${size.toFixed(1)}px`
  }

  const ray = new THREE.Raycaster()
  const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const spot = new THREE.Vector3()
  /** Where the pointer's ray meets the height `y`. */
  const reachFor = (ndc: THREE.Vector2, y: number) => {
    ray.setFromCamera(ndc, camera)
    flat.constant = -y
    return ray.ray.intersectPlane(flat, spot)
  }

  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!(w && h)) return
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Always at least this much of the desk, whichever side is short.
    const wide = 1.42
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(HALF_VIEW * Math.max(1, wide / camera.aspect)))
    camera.updateProjectionMatrix()
    edge = Math.max(1.5, Math.min(3.6, HALF_VIEW * Math.max(1, wide / camera.aspect) * camera.aspect * VIEW) - 0.45)
    aim()
    still = 0
    wake()
  }

  const draw = () => {
    for (const body of bodies) {
      if (!body.dirty && body.mode === "rest") continue
      shape(body)
      body.dirty = false
      body.mesh.material.opacity = body.fade
      body.mesh.renderOrder = 10 + body.order
      body.mesh.castShadow = body.fade > 0.5
    }
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
  }

  function frame(now: number) {
    raf = 0
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : STEP
    last = now
    carry += dt
    if (wait > 0) {
      wait -= dt
      if (wait <= 0) start()
    }
    while (carry >= STEP) {
      carry -= STEP
      if (hand) {
        const fromX = hand.x
        const fromZ = hand.z
        hand.y += ((hand.body.mode === "held" ? heightOf(hand.body) + hand.body.base : hand.y) - hand.y) * 0.12
        if (hand.script) {
          // The printer's own hand: down until it rips, then out to one side.
          const act = hand.script
          act.t += STEP
          const down = clamp(act.t / 0.2, 0, 1) ** 2
          const out = clamp((act.t - 0.13) / 0.36, 0, 1)
          const swing = out * out * (2.2 - 1.2 * out)
          hand.x = hand.startX + act.side * act.reach * swing
          hand.z = hand.startZ + 0.55 * down - act.drop * swing
          // It leans the way it is thrown, a little more or less each time.
          hand.body.home = act.side * (0.05 + (act.drop - 0.6) * 0.3)
        } else if (hand.ndc) {
          const at = reachFor(hand.ndc, hand.y)
          if (at) {
            hand.x = clamp(at.x, -5, 5)
            hand.z = clamp(at.z, -3, 4)
          }
        }
        hand.vx += ((hand.x - fromX) / STEP - hand.vx) * 0.12
        hand.vz += ((hand.z - fromZ) / STEP - hand.vz) * 0.12
        checkTear()
        if (hand.script && hand.script.t > 0.44) letGo()
      }
      for (const body of bodies) {
        if (body.mode === "rest" && covered(body) !== body.flat > 0.5) body.mode = "loose"
        if (body.mode !== "rest" || body.fade < 1) step(body, STEP)
      }
      rockV += (-420 * rock - 19 * rockV) * STEP
      rock += rockV * STEP
      pressed += (pressTo - pressed) * 0.2
    }
    for (const body of [...bodies]) if (body.fade === 0) scrap(body)

    // The housing buzzes while the motor runs, and rocks back when the paper rips.
    printer.position.x = live?.mode === "feeding" ? Math.sin(now / 9) * 0.0035 : 0
    printer.rotation.x = rock * 0.9
    key.position.z = -0.006 - pressed * 0.03
    draw()

    let busy = wait > 0 || !!hand || Math.abs(rockV) > 0.004 || Math.abs(pressTo - pressed) > 0.01
    for (const body of bodies) {
      if (body.mode === "hanging") busy ||= Math.abs(body.spin) + Math.abs(body.pullV) + Math.abs(body.pull) > 0.006
      else if (body.mode !== "rest" || body.fade < 1) busy = true
    }
    // A few extra frames, so the last small changes land.
    still = busy ? 0 : still + 1
    if (visible && still < 4) raf = requestAnimationFrame(frame)
    else last = 0
  }
  function wake() {
    if (!raf && visible && ready && !gone) {
      still = 0
      raf = requestAnimationFrame(frame)
    }
  }

  /** The first sheet waits for its photo, and for the printer to be on screen. */
  function begin() {
    const src = settings.prints[0]?.src
    if (ready && visible && settings.autoPrint && count === 0 && src && images.get(src) !== "loading") start()
    wake()
  }

  // --- Pointer
  const pointer = new THREE.Vector2()
  const locate = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.getBoundingClientRect()
    return pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2)
  }
  /** The sheet under the pointer, unless the printer is in front of it. */
  const pick = (event: { clientX: number; clientY: number }) => {
    ray.setFromCamera(locate(event), camera)
    for (const body of bodies) body.mesh.geometry.computeBoundingSphere()
    const meshes = bodies.filter((b) => b.fade === 1).map((b) => b.mesh)
    const hit = ray.intersectObjects([...meshes, ...solid], false)[0]
    const body = hit && bodies.find((b) => b.mesh === hit.object)
    return body && hit.uv ? { body, uv: hit.uv, point: hit.point } : null
  }
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || (hand && !hand.script)) return
    const hit = pick(event)
    if (!hit) return
    // A real hand takes over from the printer's own.
    letGo()
    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    canvas.style.cursor = "grabbing"
    const taken = grab(hit.body, (hit.uv.x - 0.5) * PAPER_W, (0.5 - hit.uv.y) * PAPER_L, hit.point.x, hit.point.z, hit.point.y, event.pointerId)
    taken.ndc = locate(event).clone()
    wake()
  }
  const onMove = (event: PointerEvent) => {
    const ndc = locate(event)
    if (hand?.pointer === event.pointerId) hand.ndc?.copy(ndc)
    else if (!hand || hand.script) canvas.style.cursor = event.pointerType === "mouse" && pick(event) ? "grab" : ""
    wake()
  }
  const onUp = (event: PointerEvent) => {
    if (hand?.pointer !== event.pointerId) return
    letGo()
    canvas.style.cursor = "grab"
    wake()
  }
  const onLeave = () => {
    wake()
  }
  // Only a finger that lands on paper stops the page from scrolling.
  const onTouch = (event: TouchEvent) => {
    if (event.touches.length === 1 && pick(event.touches[0])) event.preventDefault()
  }
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onUp)
  canvas.addEventListener("lostpointercapture", onUp)
  canvas.addEventListener("pointerleave", onLeave)
  canvas.addEventListener("touchstart", onTouch, { passive: false })
  const onLost = (event: Event) => {
    event.preventDefault()
    if (!gone) report.lost()
  }
  canvas.addEventListener("webglcontextlost", onLost)

  // --- Theme, colours, size and visibility
  const recolor = () => {
    const body = new THREE.Color(settings.printerColor)
    plastic.color.copy(body)
    base.color.copy(body).multiplyScalar(0.62)
    const palette: Palette = { badge: settings.badgeColor, label: settings.labelColor, smiley: settings.smileyColor, tile: settings.tileColor, ink: settings.inkColor }
    for (const sticker of stickers) {
      const art = sticker.art.getContext("2d")
      const back = sticker.back.getContext("2d")
      if (!(art && back)) continue
      drawSticker(art, sticker.name, palette, mono)
      back.globalCompositeOperation = "source-over"
      back.clearRect(0, 0, 512, 512)
      back.drawImage(sticker.art, 0, 0)
      back.globalCompositeOperation = "source-in"
      back.fillStyle = "#efece6"
      back.fillRect(0, 0, 512, 512)
      sticker.map.needsUpdate = true
      sticker.backMap.needsUpdate = true
    }
    const hsl = { h: 0, s: 0, l: 0 }
    for (const jelly of jellies) {
      new THREE.Color(settings.jellyColor).getHSL(hsl)
      jelly.material.color.setHSL((hsl.h + jelly.hue) % 1, hsl.s, hsl.l)
      jelly.material.emissive.copy(jelly.material.color)
      jelly.material.emissiveIntensity = 0.1
    }
    setPhase(live ? (live.mode === "feeding" ? "feeding" : "hanging") : "idle")
  }
  const theme = () => {
    // Light text means a dark page.
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    if (probe) {
      probe.fillStyle = getComputedStyle(host).color
      probe.fillRect(0, 0, 1, 1)
      dark = probe.getImageData(0, 0, 1, 1).data[1] > 128
    }
    ground.material.opacity = dark ? 0.62 : 0.3
    pool.material.opacity = dark ? 0.85 : 0.5
    dots.material.color.set(dark ? "#ffffff" : "#000000")
    dots.material.opacity = dark ? 0.13 : 0.16
    rimLeft.intensity = dark ? 3.2 : 0.6
    rimRight.intensity = dark ? 2.6 : 0.5
    wake()
  }
  // The host's text colour changes in a 1 ms transition, which tells when the theme does.
  const onTheme = (event: TransitionEvent) => {
    if (event.target === host && event.propertyName === "color") theme()
  }
  host.addEventListener("transitionend", onTheme)

  let shown = false
  const watch = () => {
    visible = shown && !document.hidden
    if (visible) begin()
    else {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
    }
  }
  const seen = new IntersectionObserver(([entry]) => {
    shown = entry.isIntersecting
    watch()
  }, { threshold: 0.25 })
  seen.observe(host)
  document.addEventListener("visibilitychange", watch)
  const sized = new ResizeObserver(resize)
  sized.observe(host)

  recolor()
  theme()
  resize()
  settings.prints.slice(0, 2).forEach((p) => load(p.src))
  void document.fonts.ready.then(() => {
    if (gone) return
    mono = getComputedStyle(host).getPropertyValue("--rp-mono") || mono
    bodies.forEach(paintSheet)
    recolor()
    wake()
  })

  // Shaders are built off the main thread where the browser can; then the scene fades in.
  canvas.style.opacity = "0"
  canvas.style.transition = "opacity .25s"
  void renderer.compileAsync(scene, camera).then(() => {
    if (gone) return
    ready = true
    canvas.style.opacity = "1"
    begin()
  })

  let repaint: ReturnType<typeof setTimeout> | undefined
  return {
    print() {
      const done = start()
      wake()
      return done
    },
    tear(to) {
      const body = live
      if (body?.mode !== "hanging" || hand) return false
      side = to ? (to === "left" ? -1 : 1) : -side
      const goal = placeFor(body, { x: side * PLACE_X, z: -1.12 }, side)
      if (reduced) {
        rip(body)
        Object.assign(body, { mode: "rest", ...goal, morph: 0, lift: 0, curl: 0.28, curlV: 0, dirty: true })
        wake()
        return true
      }
      const v = -0.42
      const [z] = along(v + PAPER_L / 2, 0, 0)
      grab(body, -side * 0.2, v, -side * 0.2, z + SLOT_Z, 0.3, -1).script = { t: 0, side, reach: 1.6, drop: goal.z < 0 ? 1.1 : 0.1, goal }
      wake()
      return true
    },
    press(down) {
      pressTo = down ? 1 : 0
      wake()
    },
    update(next) {
      const old = settings
      settings = next
      next.prints.slice(0, 2).forEach((p) => load(p.src))
      clearTimeout(repaint)
      const paper = (["paperColor", "inkColor", "dither"] as const).some((name) => old[name] !== next[name])
      // Colour pickers send many values a second.
      repaint = setTimeout(() => {
        if (paper) bodies.forEach(paintSheet)
        recolor()
        wake()
      }, 40)
      begin()
    },
    dispose() {
      gone = true
      clearTimeout(repaint)
      cancelAnimationFrame(raf)
      seen.disconnect()
      sized.disconnect()
      document.removeEventListener("visibilitychange", watch)
      host.removeEventListener("transitionend", onTheme)
      canvas.remove()
      void audio.ctx?.close()
      for (const body of [...bodies]) scrap(body)
      for (const item of trash) item.dispose()
      environment.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * A thermal photo printer on a desk, in 3D. Each photo is dithered to one bit and fed out line by
 * line; pull the paper and it tears at the slot, swings in your hand and stays where you toss it.
 */
export function ReceiptPrinter({
  prints,
  autoPrint = true,
  keep = 4,
  dither = "diffusion",
  sound = false,
  deskColor,
  printerColor = "#3c3c3e",
  paperColor = "#f6f6f1",
  inkColor = "#1d1d1b",
  ledColor = "#3df08a",
  busyColor = "#ffb020",
  badgeColor = "#ff5a2e",
  smileyColor = "#ffd23f",
  labelColor = "#ece6db",
  tileColor = "#2b62e3",
  jellyColor = "#f0246e",
  onPrint,
  onTear,
  ref,
  className,
}: ReceiptPrinterProps) {
  const [phase, setPhase] = useState<Phase>("idle")
  const [sheets, setSheets] = useState<{ id: number; label: string }[]>([])
  // Goes up when the browser takes the WebGL context away: the scene is built again.
  const [life, setLife] = useState(0)
  const [failed, setFailed] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const stage = useRef<Stage | null>(null)

  const settings: Settings = { prints, autoPrint, keep, dither, sound, printerColor, paperColor, inkColor, ledColor, busyColor, badgeColor, smileyColor, labelColor, tileColor, jellyColor, onPrint, onTear }
  const latest = useRef(settings)
  useEffect(() => {
    latest.current = settings
  })
  const key = JSON.stringify({ ...settings, onPrint: undefined, onTear: undefined })

  useEffect(() => {
    if (!(host.current && button.current)) return
    const [room, control] = [host.current, button.current]
    // One tick later, so StrictMode's trial mount never builds a scene.
    let timer = setTimeout(() => {
      try {
        stage.current = createStage(room, control, latest.current, {
          phase: setPhase,
          sheets: setSheets,
          lost: () => {
            timer = setTimeout(() => setLife((n) => n + 1), 300)
          },
        })
      } catch {
        setFailed(true)
      }
    }, 0)
    return () => {
      clearTimeout(timer)
      stage.current?.dispose()
      stage.current = null
    }
  }, [life])

  useEffect(() => {
    stage.current?.update(latest.current)
  }, [key])

  useImperativeHandle(
    ref,
    () => ({
      print: () => stage.current?.print() ?? false,
      tear: (side) => stage.current?.tear(side) ?? false,
    }),
    [],
  )

  const vars = { "--rp-mono": "var(--font-geist-mono, ui-monospace, monospace)", backgroundColor: deskColor } as CSSProperties
  const shown = prints[0]

  return (
    <div
      role="group"
      aria-label="Photo printer"
      className={cn("relative h-full w-full select-none overflow-hidden bg-muted text-foreground dark:bg-background", className)}
      style={vars}
    >
      {/* Light falling on a dark desk */}
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-[radial-gradient(62%_85%_at_50%_38%,color-mix(in_oklab,var(--foreground)_17%,transparent),transparent)] dark:block"
      />
      <div ref={host} className="absolute inset-0 text-foreground transition-colors duration-[1ms]" />
      {failed && shown && (
        // No WebGL: the first photo, as it is.
        <figure className="absolute inset-0 grid place-content-center gap-2 text-center text-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown.src} alt={shown.alt ?? shown.title} className="mx-auto max-h-56 rounded-md grayscale" />
          <figcaption>{shown.title}</figcaption>
        </figure>
      )}
      <button
        ref={button}
        type="button"
        hidden={failed}
        aria-label={phase === "hanging" ? "Tear off this photo" : "Print the next photo"}
        aria-disabled={phase === "feeding"}
        onPointerDown={() => stage.current?.press(true)}
        onPointerUp={() => stage.current?.press(false)}
        onPointerLeave={() => stage.current?.press(false)}
        onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && stage.current?.press(true)}
        onKeyUp={() => stage.current?.press(false)}
        onBlur={() => stage.current?.press(false)}
        onClick={() => {
          if (!stage.current?.tear()) stage.current?.print()
        }}
        className="absolute left-0 top-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <ul className="sr-only">
        {sheets.map((sheet) => (
          <li key={sheet.id}>{sheet.label}</li>
        ))}
      </ul>
      <span aria-live="polite" className="sr-only">
        {phase === "hanging" ? "Photo printed. Pull it to tear it off." : phase === "feeding" ? "Printing" : ""}
      </span>
    </div>
  )
}
