"use client"

// Rebuilt from the embossed token coin by Harsh Sharma (https://x.com/imharshin/status/2123811084603973725).

import { type KeyboardEvent, type PointerEvent, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type EmbossedCoinHandle = {
  /** Turns the coin over by itself. Any whole number of half turns; negative goes the other way. */
  flip: (halfTurns?: number) => void
}

export type EmbossedCoinProps = {
  /** Words around the front. They repeat, with a dot between, until the ring is full. */
  ringText: string
  /** Big raised mark in the middle: a letter or two, or the `d` of an SVG path. */
  mark: string
  /** Words around the back. */
  backRingText?: string
  /** Up to three lines on the back, under a small copy of the mark. */
  backLines?: string[]
  /** Metal of the coin. */
  metalColor?: string
  /** How high the design stands out, 0 to 2. */
  relief?: number
  /** 0 is a mirror, 1 is sandblasted. */
  roughness?: number
  /** How much it rocks by itself while nobody touches it, 0 to 1. */
  sway?: number
  /** Called when the coin has settled on the other side. */
  onSide?: (side: "front" | "back") => void
  ref?: Ref<EmbossedCoinHandle>
  /** Extra classes. Give it a size; the coin fits itself in. */
  className?: string
}

// One unit is the coin's radius.
const LOBES = 18
const SCALLOP = 0.042
const HALF = 0.132
const FLOOR = 0.072
const RIM = 0.985
const RING_AT = 0.735
const RING_CAP = 0.088
// Texels across a face, and how far they reach.
const N = 1024
const REACH = 1.02

// Turning: a flick rolls out against friction, then a spring brings the nearest side round.
const FRICTION = 1.15
const CATCH = 3.4
const TURN_K = 21
const TURN_C = 5.4
const TILT_K = 70
const TILT_C = 11

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Distance to the scalloped edge in a direction. Lobes meet in sharp notches. */
const edgeAt = (angle: number) => 1 - SCALLOP + SCALLOP * Math.abs(Math.cos((angle * LOBES) / 2)) ** 0.9

/** Height of the rim's steps above the field, by share of the way to the edge. */
function rim(rho: number) {
  if (rho < 0.79) return 0
  return (
    0.034 * smooth(0.812, 0.836, rho) +
    0.034 * smooth(0.884, 0.9, rho) -
    // One fine groove runs round the top step, which leans outwards and so catches other light than the field.
    0.006 * Math.exp(-(((rho - 0.944) / 0.004) ** 2)) -
    0.16 * Math.max(0, rho - 0.9)
  )
}

// ---------------------------------------------------------------------------
// The die: what is struck into each face, as a field of heights
// ---------------------------------------------------------------------------

type Face = { ring: string; mark: string; lines?: string[] }
type Fonts = { ring: string; mark: string; mono: string }
type Die = { height: Float32Array; pixels: Uint8Array }

const isPath = (mark: string) => /^\s*[Mm]\s*-?[\d.]/.test(mark)
const px = (v: number) => (v / (2 * REACH)) * N

function sheet() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = N
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (ctx) {
    ctx.translate(N / 2, N / 2)
    ctx.fillStyle = "#fff"
    ctx.textAlign = "center"
    ctx.textBaseline = "alphabetic"
  }
  return ctx
}

/** Draws the mark `tall` high and `wide` wide at most, centred on a point. */
function drawMark(ctx: CanvasRenderingContext2D, mark: string, font: string, x: number, y: number, tall: number, wide: number) {
  ctx.save()
  ctx.translate(px(x), px(y))
  if (isPath(mark)) {
    // The browser measures the path for us.
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.style.cssText = "position:absolute;visibility:hidden"
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", mark)
    svg.append(path)
    document.body.append(svg)
    const box = path.getBBox()
    svg.remove()
    const scale = Math.min(px(tall) / (box.height || 1), px(wide) / (box.width || 1))
    ctx.scale(scale, scale)
    ctx.translate(-box.x - box.width / 2, -box.y - box.height / 2)
    ctx.fill(new Path2D(mark), "evenodd")
  } else {
    ctx.font = `italic 600 400px ${font}`
    ctx.textAlign = "left"
    const m = ctx.measureText(mark)
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 1
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 1
    const scale = Math.min(px(tall) / h, px(wide) / w)
    ctx.scale(scale, scale)
    ctx.fillText(mark, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2)
  }
  ctx.restore()
}

/** Sets words along a circle, repeated as often as they fit and spaced out to close the ring. */
function drawRing(ctx: CanvasRenderingContext2D, words: string, font: string) {
  const text = words.trim().toUpperCase()
  if (!text) return
  ctx.font = `600 ${px(RING_CAP) / 0.71}px ${font}`
  const radius = px(RING_AT)
  const once = Array.from(`${text}\u2009\u00b7\u2009`)
  const widths = once.map((c) => (c === "\u2009" ? px(0.05) : ctx.measureText(c).width))
  const gap = px(0.021)
  const length = widths.reduce((a, b) => a + b + gap, 0)
  const times = Math.max(1, Math.round((radius * Math.PI * 2) / length))
  const fit = (radius * Math.PI * 2) / (length * times)
  // The first words sit centred on the top.
  let angle = -(((length - px(0.1) - widths[widths.length - 2]) / 2) * fit) / radius
  for (let n = 0; n < times; n++) {
    once.forEach((c, i) => {
      const step = ((widths[i] + gap) * fit) / radius
      ctx.save()
      ctx.rotate(angle + step / 2)
      ctx.translate(0, -radius + px(RING_CAP) / 2)
      // Too long a ring squeezes its letters rather than letting them touch.
      if (fit < 1) ctx.scale(fit, 1)
      if (c === "\u00b7") {
        ctx.beginPath()
        ctx.arc(0, -px(RING_CAP) / 2, px(0.0115), 0, 7)
        ctx.fill()
      } else ctx.fillText(c, 0, 0)
      ctx.restore()
      angle += step
    })
  }
}

/** Raises everything drawn on a sheet by `tall`, rounding its edges over `bevel`. */
function raise(height: Float32Array, ctx: CanvasRenderingContext2D, tall: number, bevel: number) {
  const data = ctx.getImageData(0, 0, N, N).data
  const far = px(bevel) + 1
  const d = new Float32Array(N * N)
  let top = N
  let bottom = 0
  for (let i = 0; i < d.length; i++) {
    const a = data[i * 4 + 3]
    if (!a) continue
    d[i] = a === 255 ? far : a / 255
    const y = (i / N) | 0
    if (y < top) top = y
    if (y > bottom) bottom = y
  }
  // Distance to the outline, swept down and back up.
  const from = Math.max(1, top)
  const to = Math.min(N - 2, bottom)
  const D = Math.SQRT2
  for (let y = from; y <= to; y++)
    for (let i = y * N + 1; i < y * N + N - 1; i++) if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - N] + 1, d[i - N - 1] + D, d[i - N + 1] + D)
  for (let y = to; y >= from; y--)
    for (let i = y * N + N - 2; i > y * N; i--) if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + N] + 1, d[i + N + 1] + D, d[i + N - 1] + D)
  const reach = px(bevel)
  for (let i = from * N; i < (to + 1) * N; i++) {
    if (!d[i]) continue
    const t = Math.min(1, d[i] / reach)
    height[i] += tall * Math.sqrt(1 - (1 - t) ** 2)
  }
}

/** Mean over a square window, twice, which is close to a soft round one. */
function blur(from: Float32Array, r: number) {
  const share = 1 / (2 * r + 1)
  const sum = new Float32Array(N)
  let a = from
  for (let pass = 0; pass < 2; pass++) {
    const across = new Float32Array(a.length)
    for (let y = 0; y < N; y++) {
      const at = y * N
      let run = 0
      for (let x = 0; x < r; x++) run += a[at + x]
      for (let x = 0; x < N; x++) {
        if (x + r < N) run += a[at + x + r]
        if (x > r) run -= a[at + x - r - 1]
        across[at + x] = run * share
      }
    }
    // Down the sheet a whole row at a time, which is far kinder to memory than column by column.
    const down = new Float32Array(a.length)
    sum.fill(0)
    for (let y = -r; y < N; y++) {
      const enter = (y + r) * N
      const leave = (y - r - 1) * N
      if (enter < a.length) for (let x = 0; x < N; x++) sum[x] += across[enter + x]
      if (leave >= 0) for (let x = 0; x < N; x++) sum[x] -= across[leave + x]
      if (y >= 0) for (let x = 0; x < N; x++) down[y * N + x] = sum[x] * share
    }
    a = down
  }
  return a
}

// How far towards the edge every texel is, and the rim's height there. The same on every coin.
let blank: { rho: Float32Array; rim: Float32Array } | null = null
// The last few dies, so a coin that comes back does not have to be cut again.
const dies = new Map<string, Die>()

function cutDie(face: Face, fonts: Fonts): Die {
  if (!blank) {
    blank = { rho: new Float32Array(N * N), rim: new Float32Array(N * N) }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = ((x + 0.5) / N - 0.5) * 2 * REACH
        const v = (0.5 - (y + 0.5) / N) * 2 * REACH
        const r = Math.sqrt(u * u + v * v)
        const i = y * N + x
        blank.rho[i] = r > 0.7 ? r / edgeAt(Math.atan2(v, u)) : r
        blank.rim[i] = rim(blank.rho[i])
      }
  }
  let height: Float32Array = blank.rim.slice()
  const ink = new Float32Array(N * N)
  const add = (draw: (ctx: CanvasRenderingContext2D) => void, tall: number, bevel: number) => {
    const ctx = sheet()
    if (!ctx) return
    draw(ctx)
    raise(ink, ctx, tall, bevel)
  }
  add((ctx) => drawRing(ctx, face.ring, fonts.ring), 0.024, 0.011)
  if (face.lines) {
    const lines = face.lines.slice(0, 3)
    add((ctx) => drawMark(ctx, face.mark, fonts.mark, 0, -0.27, 0.24, 0.34), 0.026, 0.018)
    add(
      (ctx) => {
        ctx.lineWidth = px(0.011)
        ctx.strokeStyle = "#fff"
        ctx.beginPath()
        ctx.arc(0, 0, px(0.555), 0, 7)
        ctx.stroke()
        lines.forEach((line, i) => {
          const small = i === lines.length - 1 && i > 0
          let size = px(small ? 0.075 : 0.135)
          const set = () => (ctx.font = `${small ? 500 : 700} ${size}px ${small ? fonts.mono : fonts.ring}`)
          set()
          size *= Math.min(1, px(small ? 0.7 : 0.86) / (ctx.measureText(line).width || 1))
          set()
          ctx.fillText(line, 0, px(small ? 0.385 : 0.045 + i * 0.155))
        })
        if (lines.length > 1) {
          const y = px(0.045 + (lines.length - 2) * 0.155 + 0.085)
          ctx.fillRect(px(-0.17), y - px(0.004), px(0.14), px(0.008))
          ctx.fillRect(px(0.03), y - px(0.004), px(0.14), px(0.008))
          ctx.beginPath()
          ctx.arc(0, y, px(0.012), 0, 7)
          ctx.fill()
        }
      },
      0.016,
      0.01,
    )
  } else add((ctx) => drawMark(ctx, face.mark, fonts.mark, 0, 0, 0.74, 0.78), 0.062, 0.036)

  for (let i = 0; i < height.length; i++) height[i] += ink[i]
  height = blur(height, 1)
  // Low ground next to high ground sees less light.
  const around = blur(height, 10)
  const inkNear = blur(ink, 7)

  const pixels = new Uint8Array(N * N * 4)
  const scale = N / (2 * REACH) / 2
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      const i = y * N + x
      const nx = (height[i - 1] - height[i + 1]) * scale
      const ny = (height[i + N] - height[i - N]) * scale
      const rho = blank.rho[i]
      const l = 1 / Math.sqrt(nx * nx + ny * ny + 1)
      // Rows are stored bottom up, the way textures are read.
      const o = ((N - 1 - y) * N + x) * 4
      pixels[o] = (nx * l * 0.5 + 0.5) * 255
      pixels[o + 1] = (ny * l * 0.5 + 0.5) * 255
      pixels[o + 2] = clamp(1 - Math.max(0, around[i] - height[i]) * 34) * 255
      // The fine grain only covers bare field: it stops short of letters, mark and rim.
      let field = inkNear[i] > 0.0022 || rho > 0.79 ? 0 : (1 - smooth(0.0002, 0.0022, inkNear[i])) * (1 - smooth(0.765, 0.79, rho))
      if (face.lines && field) field *= smooth(0.565, 0.58, rho)
      pixels[o + 3] = field * 255
    }
  return { height, pixels }
}

const nameOf = (face: Face, fonts: Fonts) => JSON.stringify([face, fonts])

function dieFor(face: Face, fonts: Fonts) {
  const name = nameOf(face, fonts)
  const die = dies.get(name) ?? cutDie(face, fonts)
  dies.delete(name)
  dies.set(name, die)
  if (dies.size > 4) dies.delete(dies.keys().next().value as string)
  return die
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

type Settings = { metalColor: string; relief: number; roughness: number; sway: number }
type Stage = {
  set: (settings: Settings) => void
  strike: (faces: [Face, Face], fonts: Fonts) => void
  flip: (halfTurns: number) => void
  hold: (on: boolean) => void
  turn: (dx: number, dy: number) => void
  release: (speed: number) => void
  look: (x: number, y: number) => void
  destroy: () => void
}

const SEGMENTS = LOBES * 26

/** A face as rings and spokes. Rings crowd where the rim steps. */
function faceGeometry() {
  const rings: number[] = []
  for (let r = 0.0075; r < 0.79; r += 0.0075) rings.push(r)
  for (let r = 0.79; r < RIM; r += 0.005) rings.push(r)
  rings.push(RIM)
  const spots = [0, 0, 0]
  const index: number[] = []
  for (const r of rings)
    for (let s = 0; s < SEGMENTS; s++) {
      const a = (s / SEGMENTS) * Math.PI * 2
      // Scallops fade out towards the middle, where the design is.
      const reach = r * (1 + (edgeAt(a) - 1) * smooth(0.6, 0.78, r))
      spots.push(Math.cos(a) * reach, Math.sin(a) * reach, 0)
    }
  for (let s = 0; s < SEGMENTS; s++) index.push(0, 1 + s, 1 + ((s + 1) % SEGMENTS))
  for (let k = 0; k < rings.length - 1; k++)
    for (let s = 0; s < SEGMENTS; s++) {
      const a = 1 + k * SEGMENTS + s
      const b = 1 + k * SEGMENTS + ((s + 1) % SEGMENTS)
      index.push(a, a + SEGMENTS, b, b, a + SEGMENTS, b + SEGMENTS)
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(spots.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
  geometry.setAttribute("aHeight", new THREE.Float32BufferAttribute(new Float32Array(spots.length / 3), 1))
  geometry.setIndex(index)
  return geometry
}

/** The scalloped edge, with a small rounded shoulder on both sides and a crease in every notch. */
function edgeGeometry() {
  const top = HALF
  const profile = [
    [RIM, top, 0.35],
    [0.992, top - 0.003, 0.75],
    [0.998, top - 0.01, 1.2],
    [1, top - 0.022, 1.571],
  ]
  const rows = [...profile, ...profile.map(([s, z, t]) => [s, -z, Math.PI - t]).reverse()]
  const spots: number[] = []
  const normals: number[] = []
  const index: number[] = []
  const e = 0.002
  for (let s = 0; s < SEGMENTS; s++) {
    const base = spots.length / 3
    for (const side of [0, 1]) {
      const a = ((s + side) / SEGMENTS) * Math.PI * 2
      // Slope just inside this strip, so both sides of a notch keep their own.
      const at = a + (side ? -e : e)
      const [r0, r1] = [edgeAt(at - e / 2), edgeAt(at + e / 2)]
      const tx = Math.cos(at + e / 2) * r1 - Math.cos(at - e / 2) * r0
      const ty = Math.sin(at + e / 2) * r1 - Math.sin(at - e / 2) * r0
      const l = Math.hypot(tx, ty)
      const r = edgeAt(a)
      for (const [k, z, tilt] of rows) {
        spots.push(Math.cos(a) * r * k, Math.sin(a) * r * k, z)
        normals.push((ty / l) * Math.sin(tilt), (-tx / l) * Math.sin(tilt), Math.cos(tilt))
      }
    }
    for (let k = 0; k < rows.length - 1; k++) {
      const a = base + k
      const b = a + rows.length
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geometry.setIndex(index)
  return geometry
}

/** The room the metal reflects: soft boxes in the dark, painted straight onto a sphere of directions. */
function studio() {
  const [w, h] = [256, 128]
  const data = new Float32Array(w * h * 4)
  // Direction in degrees (0, 0 is the viewer), half size, softness, power.
  const boxes = [
    [-42, 16, 19, 32, 10, 2.3],
    [54, -4, 13, 44, 9, 1.9],
    [6, 62, 50, 13, 10, 2.5],
    [0, -56, 60, 10, 12, 1.3],
    [118, 10, 14, 50, 9, 2.4],
    [-120, 0, 20, 50, 12, 1.9],
    [180, 25, 30, 26, 14, 1.4],
  ]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const lon = (x / w) * 360 - 180
      const lat = (y / h) * 180 - 90
      let v = 0.035 + 0.05 * smooth(-50, 70, lat) + 0.24 * Math.exp(-((lon / 30) ** 2) - (lat / 30) ** 2)
      for (const [bx, by, bw, bh, soft, power] of boxes) {
        const dx = Math.abs(((lon - bx + 540) % 360) - 180) - bw
        const dy = Math.abs(lat - by) - bh
        v += power * (1 - smooth(-soft, soft, dx)) * (1 - smooth(-soft, soft, dy))
      }
      const o = (y * w + x) * 4
      data[o] = v * 1.02
      data[o + 1] = v
      data[o + 2] = v * 0.98
      data[o + 3] = 1
    }
  const map = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  map.mapping = THREE.EquirectangularReflectionMapping
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

type StageOptions = { host: HTMLElement; reduced: boolean; onSide: (back: boolean) => void; onLost: () => void }

function createStage({ host, reduced, onSide, onLost }: StageOptions): Stage | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  } catch {
    return null
  }
  const canvas = renderer.domElement
  canvas.className = "pointer-events-none absolute inset-0 size-full"
  host.append(canvas)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.12

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(19, 1, 0.1, 40)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = studio()
  const env = pmrem.fromEquirectangular(room)
  scene.environment = env.texture
  room.dispose()
  pmrem.dispose()

  const strikeAt = { value: 0 }
  const relief = { value: 1 }
  const edgeMaterial = new THREE.MeshStandardMaterial({ metalness: 1 })
  const coin = new THREE.Group()
  scene.add(coin)
  const edge = new THREE.Mesh(edgeGeometry(), edgeMaterial)
  coin.add(edge)

  const base = faceGeometry()
  const sides = [0, 1].map((side) => {
    const map = new THREE.DataTexture(new Uint8Array(4), 1, 1)
    const uMap = { value: map }
    const material = new THREE.MeshStandardMaterial({ metalness: 1 })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uMap, uStrike: strikeAt, uRelief: relief })
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aHeight;\nuniform float uStrike;\nuniform float uRelief;\nvarying vec2 vFace;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvFace = position.xy / ${(2 * REACH).toFixed(3)} + 0.5;\ntransformed.z = ${FLOOR.toFixed(3)} + aHeight * uStrike * mix(uRelief, 1.0, smoothstep(0.75, 0.8, length(position.xy)));`)
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uMap;\nuniform float uStrike;\nuniform float uRelief;\nuniform mat3 normalMatrix;\nvarying vec2 vFace;")
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          vec4 die = texture2D(uMap, vFace);
          // A knurl of tiny pyramids. Once they get smaller than a pixel they turn into plain satin.
          vec2 cell = vec2(vFace.x + vFace.y, vFace.x - vFace.y) * 104.0;
          float grain = die.a * uStrike;
          vec2 size = fwidth(cell);
          float seen = 1.0 - smoothstep(0.22, 0.5, max(size.x, size.y));
          roughnessFactor += grain * mix(0.2, 0.05, seen);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `vec2 slope = die.xy * 2.0 - 1.0;
          slope /= sqrt(max(0.02, 1.0 - dot(slope, slope)));
          float outside = smoothstep(0.75, 0.8, length(vFace - 0.5) * ${(2 * REACH).toFixed(3)});
          slope *= uStrike * mix(uRelief, 1.0, outside);
          vec2 wave = cos(cell * 6.28318) * 0.15 * grain * seen;
          slope += vec2(wave.x + wave.y, wave.x - wave.y);
          normal = normalize(normalMatrix * vec3(slope, 1.0));`,
        )
        .replace("#include <aomap_fragment>", "float shade = mix(1.0, die.b, uStrike);\nreflectedLight.indirectSpecular *= shade;\nreflectedLight.indirectDiffuse *= shade;")
    }
    const geometry = side ? base.clone() : base
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    if (side) mesh.rotation.y = Math.PI
    coin.add(mesh)
    return { material, geometry, uMap, struck: "" }
  })

  let settings: Settings = { metalColor: "#ffffff", relief: 1, roughness: 0.3, sway: 1 }
  const s = { yaw: reduced ? 0 : -2.5, spin: 0, goal: 0, tip: 0, tipSpeed: 0, tipGoal: 0, lean: 0, leanSpeed: 0, leanGoal: 0, strike: reduced ? 1 : 0, strikeSpeed: 0, press: 1, pressSpeed: 0, held: false, rolling: false, near: false, back: false, clock: 0 }
  let raf = 0
  let last = 0
  let onScreen = true
  let ready = false
  let later = 0

  const draw = () => {
    if (!ready) return
    strikeAt.value = s.strike
    coin.rotation.set(s.tip, s.yaw + s.lean, 0)
    coin.scale.setScalar(s.press)
    // The lamps lean against the coin, so light runs over the relief faster than it turns.
    scene.environmentRotation.set(s.tip * 0.5, s.lean * -0.55, 0)
    renderer.render(scene, camera)
  }
  const wake = () => {
    if (raf || !onScreen || !ready) return
    last = 0
    raf = requestAnimationFrame(step)
  }
  const spring = (at: number, speed: number, goal: number, k: number, c: number, dt: number) => {
    const v = speed + ((goal - at) * k - speed * c) * dt
    return [at + v * dt, v]
  }
  function step(time: number) {
    raf = 0
    const dt = clamp((time - (last || time - 16)) / 1000, 0.001, 0.05)
    last = time
    s.clock += dt
    const rocking = !reduced && !s.near && !s.held && settings.sway > 0
    const tipGoal = s.tipGoal + (rocking ? Math.sin(s.clock * 1.5 + 0.6) * 0.13 * settings.sway : 0)
    const leanGoal = s.leanGoal + (rocking ? Math.sin(s.clock * 1.1) * 0.34 * settings.sway : 0)
    const n = 4
    for (let i = 0; i < n; i++) {
      const h = dt / n
      if (!s.held) {
        if (s.rolling) {
          s.spin *= Math.exp(-FRICTION * h)
          s.yaw += s.spin * h
          if (Math.abs(s.spin) < CATCH) {
            s.rolling = false
            // Whichever side it would have coasted to.
            s.goal = Math.round((s.yaw + s.spin * 0.42) / Math.PI) * Math.PI
          }
        } else [s.yaw, s.spin] = spring(s.yaw, s.spin, s.goal, TURN_K, TURN_C, h)
      }
      ;[s.tip, s.tipSpeed] = spring(s.tip, s.tipSpeed, tipGoal, TILT_K, TILT_C, h)
      ;[s.lean, s.leanSpeed] = spring(s.lean, s.leanSpeed, leanGoal, TILT_K, TILT_C, h)
      ;[s.strike, s.strikeSpeed] = spring(s.strike, s.strikeSpeed, 1, 130, 15, h)
      ;[s.press, s.pressSpeed] = spring(s.press, s.pressSpeed, s.held ? 0.97 : 1, 420, 26, h)
    }
    const calm =
      !s.held && !s.rolling && Math.abs(s.goal - s.yaw) + Math.abs(s.spin) + Math.abs(tipGoal - s.tip) + Math.abs(s.tipSpeed) + Math.abs(leanGoal - s.lean) + Math.abs(s.leanSpeed) + Math.abs(1 - s.strike) + Math.abs(1 - s.press) < 0.002
    if (!s.held && !s.rolling && Math.abs(s.goal - s.yaw) < 0.12) {
      const back = Math.abs(Math.round(s.goal / Math.PI)) % 2 === 1
      if (back !== s.back) onSide((s.back = back))
    }
    draw()
    if (!calm || rocking) wake()
  }

  const fit = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (w < 2 || h < 2) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Room for the edge swinging towards the viewer.
    camera.position.z = (1.12 / Math.tan((camera.fov * Math.PI) / 360)) * Math.max(1, h / w)
    camera.updateProjectionMatrix()
    draw()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(host)
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    if (onScreen) wake()
    else {
      cancelAnimationFrame(raf)
      raf = 0
    }
  })
  sight.observe(host)
  let gone = false
  let dead = false
  const lost = (e: Event) => {
    e.preventDefault()
    dead = true
    cancelAnimationFrame(raf)
    raf = 0
    ready = false
  }
  const restored = () => {
    if (!gone) onLost()
  }
  canvas.addEventListener("webglcontextlost", lost)
  canvas.addEventListener("webglcontextrestored", restored)
  fit()

  return {
    set: (next) => {
      settings = next
      relief.value = clamp(next.relief, 0, 2)
      for (const material of [edgeMaterial, ...sides.map((side) => side.material)]) {
        material.color.set(next.metalColor)
        material.roughness = 0.1 + 0.55 * clamp(next.roughness)
      }
      draw()
      wake()
    },
    strike: (faces, fonts) => {
      window.clearTimeout(later)
      const cut = (i: number) => {
        const side = sides[i]
        const key = nameOf(faces[i], fonts)
        if (side.struck === key) return false
        side.struck = key
        const die = dieFor(faces[i], fonts)
        side.uMap.value.dispose()
        const map = new THREE.DataTexture(die.pixels, N, N)
        map.generateMipmaps = true
        map.minFilter = THREE.LinearMipmapLinearFilter
        map.magFilter = THREE.LinearFilter
        map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
        map.needsUpdate = true
        side.uMap.value = map
        const spots = side.geometry.getAttribute("position")
        const heights = side.geometry.getAttribute("aHeight") as THREE.BufferAttribute
        for (let k = 0; k < spots.count; k++) {
          const x = Math.round(N / 2 + px(spots.getX(k)))
          const y = Math.round(N / 2 - px(spots.getY(k)))
          heights.setX(k, die.height[clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)])
        }
        heights.needsUpdate = true
        return true
      }
      const show = (changed: boolean) => {
        ready = true
        // A new design is pressed into blank metal.
        if (changed && !reduced) {
          s.strike = 0
          s.strikeSpeed = 0
        }
        draw()
        wake()
      }
      // One side at a time, so the page never waits for both at once.
      const back = cut(1)
      later = window.setTimeout(() => {
        const front = cut(0)
        show(back || front)
      }, 0)
    },
    flip: (halfTurns) => {
      const n = Math.trunc(halfTurns)
      if (!n) return
      s.goal = (Math.round((s.rolling || s.held ? s.yaw : s.goal) / Math.PI) + n) * Math.PI
      s.rolling = false
      if (reduced) s.yaw = s.goal
      wake()
    },
    hold: (on) => {
      s.held = on
      if (on) {
        s.rolling = false
        s.spin = 0
      }
      wake()
    },
    turn: (dx, dy) => {
      const reach = Math.min(host.clientWidth, host.clientHeight) * 0.36
      s.yaw += dx / reach
      s.tipGoal = clamp(s.tipGoal + dy / reach, -0.9, 0.9)
      s.tip = s.tipGoal
      wake()
    },
    release: (speed) => {
      s.held = false
      s.tipGoal = 0
      s.spin = reduced ? 0 : clamp(speed, -26, 26)
      s.rolling = Math.abs(s.spin) >= CATCH
      if (!s.rolling) s.goal = Math.round((s.yaw + s.spin * 0.42) / Math.PI) * Math.PI
      if (reduced) s.yaw = s.goal
      wake()
    },
    look: (x, y) => {
      s.near = x !== 0 || y !== 0
      if (reduced) return
      s.leanGoal = x * 0.42
      s.tipGoal = y * 0.38
      wake()
    },
    destroy: () => {
      gone = true
      cancelAnimationFrame(raf)
      window.clearTimeout(later)
      resize.disconnect()
      sight.disconnect()
      canvas.remove()
      // After a lost context there is nothing left on the GPU to free.
      if (dead) return
      for (const side of sides) {
        side.geometry.dispose()
        side.material.dispose()
        side.uMap.value.dispose()
      }
      edge.geometry.dispose()
      edgeMaterial.dispose()
      env.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

/** Without WebGL: the same die, lit once by a lamp at the upper left. */
function photograph(face: Face, fonts: Fonts, metal: string) {
  const die = dieFor(face, fonts)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = N
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""
  const color = new THREE.Color(metal)
  const [r, g, b] = [color.r, color.g, color.b]
  const image = ctx.createImageData(N, N)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = ((N - 1 - y) * N + x) * 4
      const o = (y * N + x) * 4
      const u = (x / N - 0.5) * 2 * REACH
      const v = (0.5 - y / N) * 2 * REACH
      const nx = die.pixels[i] / 127.5 - 1
      const ny = die.pixels[i + 1] / 127.5 - 1
      const light = clamp(0.34 + 0.16 * (v - u) - nx * 0.42 + ny * 0.5, 0.03, 1.1) * (die.pixels[i + 2] / 255)
      const to = (c: number) => 255 * clamp(c * light * 1.25) ** (1 / 2.2)
      image.data[o] = to(r)
      image.data[o + 1] = to(g)
      image.data[o + 2] = to(b)
      image.data[o + 3] = 255 * clamp((edgeAt(Math.atan2(v, u)) - Math.hypot(u, v)) * px(1))
    }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL("image/webp", 0.9)
}

/** A scalloped metal medal with struck words and a raised mark. Drag or flick it round; it settles face on. */
export function EmbossedCoin({
  ringText,
  mark,
  backRingText = ringText,
  backLines = [],
  metalColor = "#e2a78f",
  relief = 1,
  roughness = 0.3,
  sway = 1,
  onSide,
  ref,
  className,
}: EmbossedCoinProps) {
  const hostRef = useRef<HTMLButtonElement>(null)
  const markFont = useRef<HTMLSpanElement>(null)
  const monoFont = useRef<HTMLSpanElement>(null)
  const stage = useRef<Stage | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; at: number; speed: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)
  const [epoch, setEpoch] = useState(0)
  const [back, setBack] = useState(false)
  const [flat, setFlat] = useState<string[] | null>(null)
  const report = useRef(onSide)
  useEffect(() => {
    report.current = onSide
  })

  useImperativeHandle(ref, () => ({ flip: (n = 1) => stage.current?.flip(n) }), [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    stage.current = createStage({
      host,
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onSide: (next) => {
        setBack(next)
        report.current?.(next ? "back" : "front")
      },
      onLost: () => setEpoch((n) => n + 1),
    })
    return () => {
      stage.current?.destroy()
      stage.current = null
    }
  }, [epoch])

  useEffect(() => {
    stage.current?.set({ metalColor, relief, roughness, sway })
  }, [metalColor, relief, roughness, sway, epoch])

  const design = JSON.stringify([
    { ring: ringText, mark },
    { ring: backRingText, mark, lines: backLines },
  ])
  useEffect(() => {
    const host = hostRef.current
    if (!host || !markFont.current || !monoFont.current) return
    const faces: [Face, Face] = JSON.parse(design)
    const fonts = { ring: getComputedStyle(host).fontFamily, mark: getComputedStyle(markFont.current).fontFamily, mono: getComputedStyle(monoFont.current).fontFamily }
    let gone = false
    const strike = () => {
      if (gone) return
      if (stage.current) stage.current.strike(faces, fonts)
      else setFlat(faces.map((face) => photograph(face, fonts, metalColor)))
    }
    // Canvas text cannot wait for a web font by itself.
    const wanted = [`600 40px ${fonts.ring}`, `italic 600 40px ${fonts.mark}`, `500 20px ${fonts.mono}`]
    const missing = wanted.filter((font) => !document.fonts?.check(font))
    if (missing.length && document.fonts) Promise.all(missing.map((font) => document.fonts.load(font))).then(strike, strike)
    else strike()
    return () => {
      gone = true
    }
  }, [design, epoch, metalColor])

  const start = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    skipClick.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, speed: 0, moved: false }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) {
      if (e.pointerType === "touch") return
      const box = e.currentTarget.getBoundingClientRect()
      const half = Math.min(box.width, box.height) / 2
      stage.current?.look(clamp((e.clientX - box.left - box.width / 2) / half, -1, 1), clamp((e.clientY - box.top - box.height / 2) / half, -1, 1))
      return
    }
    if (d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return
      d.moved = true
      skipClick.current = true
      stage.current?.hold(true)
    }
    stage.current?.turn(dx, dy)
    const dt = Math.max(1, e.timeStamp - d.at) / 1000
    const reach = Math.min(e.currentTarget.clientWidth, e.currentTarget.clientHeight) * 0.36
    d.speed += (dx / reach / dt - d.speed) * 0.4
    Object.assign(d, { x: e.clientX, y: e.clientY, at: e.timeStamp })
  }
  const stop = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.moved) stage.current?.release(e.timeStamp - d.at > 90 ? 0 : d.speed)
  }
  const flip = (n: number) => {
    if (stage.current) stage.current.flip(n)
    else setBack(!back)
  }
  const keys = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0
    if (!way) return
    e.preventDefault()
    flip(way)
  }

  const words = isPath(mark) ? "" : `${mark}. `
  const read = back ? [backRingText, ...backLines].join(", ") : `${words}${ringText}`

  return (
    <button
      ref={hostRef}
      type="button"
      aria-label={`Coin, ${back ? "back" : "front"}: ${read}`}
      className={cn(
        "relative block size-72 cursor-grab touch-pan-y select-none rounded-full [filter:drop-shadow(0_18px_18px_rgb(0_0_0/0.22))] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring dark:[filter:none]",
        className,
      )}
      onClick={() => {
        if (!skipClick.current) flip(1)
        skipClick.current = false
      }}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={() => !drag.current && stage.current?.look(0, 0)}
      onKeyDown={keys}
    >
      <span ref={markFont} aria-hidden className="hidden" style={{ fontFamily: 'var(--font-fraunces, "Bodoni 72"), "Bodoni MT", Didot, Georgia, serif' }} />
      <span ref={monoFont} aria-hidden className="hidden font-mono" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {flat && <img alt="" src={flat[back ? 1 : 0]} draggable={false} className="absolute inset-0 m-auto size-[92%] object-contain" />}
    </button>
  )
}
