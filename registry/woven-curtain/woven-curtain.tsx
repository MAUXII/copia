"use client"

// Rebuilt from the homepage hero woven into a rug by Egor (https://x.com/egorvert/status/2118372794568450289).

import { type KeyboardEvent, type PointerEvent, type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type WovenCurtainHandle = {
  /** Takes the cloth at a point (0 to 1 from the top left), carries it by some share of its size, holds it and lets go. */
  tug: (from: [x: number, y: number], by: [x: number, y: number], seconds?: number, hold?: number) => void
}

export type WovenCurtainProps = {
  /** Words woven into the cloth. Use \n for a new line. */
  text: string
  /** One small line woven in at the bottom. */
  caption?: string
  /** 0 hangs flat, 1 is fully gathered. Leave unset to let the piece keep its own. */
  gathered?: number
  /** Where it starts when uncontrolled. */
  defaultGathered?: number
  /** Called when a press, a key or a pull on the rail asks for another value. */
  onGatheredChange?: (gathered: number) => void
  /** Where the folds collect. */
  side?: "left" | "center" | "right"
  /** Yarns: the deep ground, the two middle greens, and the two light ones of the ribs and outlines. */
  groundColor?: string
  mossColor?: string
  oliveColor?: string
  sageColor?: string
  sandColor?: string
  /** Yarn of the words. */
  textColor?: string
  /** Rail and rings. */
  railColor?: string
  /** Something behind the curtain, seen when it is drawn. */
  children?: ReactNode
  ref?: Ref<WovenCurtainHandle>
  /** Extra classes. Give it a size; the curtain fits itself in. */
  className?: string
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// One unit is the height of the cloth.
const WIDE = 1.66
const PER_RING = 4
const RINGS = 21
const COLS = PER_RING * (RINGS - 1) + 1
const ROWS = 49
const COUNT = COLS * ROWS
const GX = WIDE / (COLS - 1)
const GY = 1 / (ROWS - 1)
// Width left of the full one when gathered.
const TIGHT = 0.64
const RAIL_Z = 0.05
const ENDS = { left: 0, center: 0.5, right: 1 }
const TOP = 0.5

const STEP = 1 / 240
const ROUNDS = 3
const GRAVITY = 4.4
const DRAG = 1.5

// Stitches across and down.
const SX = 372
const SY = Math.round(SX / WIDE)
const FINE = 2

// ---------------------------------------------------------------------------
// The cloth
// ---------------------------------------------------------------------------

/** Points held together by threads that do not stretch, hung from rings. */
function createCloth() {
  const pos = new Float32Array(COUNT * 3)
  const old = new Float32Array(COUNT * 3)
  const weight = new Float32Array(COUNT).fill(1)
  const links: number[] = []
  const rests: number[] = []
  const pulls: number[] = []
  const link = (a: number, b: number, pull: number) => {
    const dx = (a % COLS) - (b % COLS)
    const dy = Math.floor(a / COLS) - Math.floor(b / COLS)
    links.push(a, b)
    rests.push(Math.hypot(dx * GX, dy * GY))
    pulls.push(pull)
  }
  // Rows from the top down, so the rings' hold reaches the hem within a round.
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c
      if (r) link(i - COLS, i, 1)
      if (c) link(i - 1, i, 1)
      if (r && c) link(i - COLS - 1, i, 0.22)
      if (r && c < COLS - 1) link(i - COLS + 1, i, 0.22)
      // Threads two apart resist bending: that sets how wide the folds are.
      if (r > 1) link(i - 2 * COLS, i, 0.1)
      if (c > 1) link(i - 2, i, 0.07)
    }
  const A = Uint16Array.from(links)
  const rest = Float32Array.from(rests)
  const pull = Float32Array.from(pulls)

  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = ((i % COLS) / (COLS - 1) - 0.5) * WIDE
    pos[i * 3 + 1] = TOP - Math.floor(i / COLS) * GY
    pos[i * 3 + 2] = RAIL_Z
  }
  old.set(pos)
  for (let k = 0; k < RINGS; k++) weight[k * PER_RING] = 0

  const rings = new Float32Array(RINGS)
  for (let k = 0; k < RINGS; k++) rings[k] = (k / (RINGS - 1) - 0.5) * WIDE
  const held = new Map<number, [number, number, number]>()

  const step = (gather: number) => {
    const keep = Math.exp(-DRAG * STEP)
    const fall = GRAVITY * STEP * STEP
    // Every other gap is nudged forwards, the rest back, or the slack would not know which way to fold.
    const nudge = gather * 1.7 * STEP * STEP
    for (let i = 0; i < COUNT; i++) {
      if (!weight[i]) continue
      const o = i * 3
      const vx = (pos[o] - old[o]) * keep
      const vy = (pos[o + 1] - old[o + 1]) * keep
      const vz = (pos[o + 2] - old[o + 2]) * keep
      old[o] = pos[o]
      old[o + 1] = pos[o + 1]
      old[o + 2] = pos[o + 2]
      pos[o] += vx
      pos[o + 1] += vy - fall
      pos[o + 2] += vz + nudge * Math.sin(((i % COLS) / PER_RING) * Math.PI)
    }
    for (let k = 0; k < RINGS; k++) {
      const o = k * PER_RING * 3
      old[o] = pos[o] = rings[k]
      old[o + 1] = pos[o + 1] = TOP
      old[o + 2] = pos[o + 2] = RAIL_Z
    }
    for (const [i, at] of held) {
      const o = i * 3
      for (let x = 0; x < 3; x++) old[o + x] = pos[o + x] = at[x]
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (let n = 0; n < rest.length; n++) {
        const i = A[n * 2]
        const j = A[n * 2 + 1]
        const w = weight[i] + weight[j]
        if (!w) continue
        const p = i * 3
        const q = j * 3
        const dx = pos[q] - pos[p]
        const dy = pos[q + 1] - pos[p + 1]
        const dz = pos[q + 2] - pos[p + 2]
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const f = ((l - rest[n]) / l / w) * pull[n]
        const a = f * weight[i]
        const b = f * weight[j]
        pos[p] += dx * a
        pos[p + 1] += dy * a
        pos[p + 2] += dz * a
        pos[q] -= dx * b
        pos[q + 1] -= dy * b
        pos[q + 2] -= dz * b
      }
      // Nothing hangs lower under its ring than the cloth is long, and nothing goes through the wall.
      for (let i = COLS; i < COUNT; i++) {
        if (!weight[i]) continue
        const o = i * 3
        const c = i % COLS
        const long = Math.floor(i / COLS) * GY * 1.004
        const t = (c % PER_RING) / PER_RING
        const k = Math.floor(c / PER_RING)
        const top = t ? mix(rings[k], rings[k + 1], t) : rings[k]
        const dx = pos[o] - top
        const dy = pos[o + 1] - TOP
        const dz = pos[o + 2] - RAIL_Z
        const l = dx * dx + dy * dy + dz * dz
        if (l > long * long) {
          const f = long / Math.sqrt(l)
          pos[o] = top + dx * f
          pos[o + 1] = TOP + dy * f
          pos[o + 2] = RAIL_Z + dz * f
        }
        if (pos[o + 2] < 0.004) {
          pos[o + 2] = 0.004
          // The wall slows what slides along it.
          old[o] += (pos[o] - old[o]) * 0.04
          old[o + 1] += (pos[o + 1] - old[o + 1]) * 0.04
        }
      }
    }
  }
  const hold = (points: Map<number, [number, number, number]>) => {
    for (const i of held.keys()) weight[i] = 1
    held.clear()
    for (const [i, at] of points) {
      if (!Math.floor(i / COLS) && i % PER_RING === 0) continue
      held.set(i, at)
      weight[i] = 0
    }
  }
  /** Hangs it at rest from where the rings are now, its slack already in even folds. */
  const lay = () => {
    const long = GX * PER_RING
    for (let i = 0; i < COUNT; i++) {
      const c = i % COLS
      const k = Math.min(RINGS - 2, Math.floor(c / PER_RING))
      const wide = rings[k + 1] - rings[k]
      const deep = Math.min(RAIL_Z - 0.006, ((2 * wide) / Math.PI) * Math.sqrt(Math.max(0, long / wide - 1)))
      pos[i * 3] = rings[k] + (wide * (c - k * PER_RING)) / PER_RING
      pos[i * 3 + 1] = TOP - Math.floor(i / COLS) * GY
      pos[i * 3 + 2] = RAIL_Z + deep * Math.sin((c / PER_RING) * Math.PI)
    }
    old.set(pos)
  }
  return { pos, old, rings, step, hold, lay }
}

// ---------------------------------------------------------------------------
// The weave
// ---------------------------------------------------------------------------

type Yarns = { ground: string; moss: string; olive: string; sage: string; sand: string; text: string }

const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const noise = (x: number, y: number) => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [smooth(0, 1, x - ix), smooth(0, 1, y - iy)]
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy)
}

/** Four texels per stitch, so outlines curve inside it: the colour of its yarn, and in alpha which way it lies. */
function chart(yarns: Yarns) {
  const rgb = (hex: string) => {
    const c = new THREE.Color(hex).getHex(THREE.SRGBColorSpace)
    return [(c >> 16) & 255, (c >> 8) & 255, c & 255]
  }
  const [ground, moss, olive, sage, sand] = [yarns.ground, yarns.moss, yarns.olive, yarns.sage, yarns.sand].map(rgb)
  // Pairs of yarns that share the ribs of a band.
  const bands = [
    [ground, moss],
    [sand, olive],
    [ground, olive],
    [sage, moss],
    [sand, moss],
    [ground, ground],
    [olive, sage],
    [moss, sand],
  ]
  const [w, h] = [SX * FINE, SY * FINE]
  const data = new Uint8Array(w * h * 4)
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const u = (px / w) * WIDE
      const v = py / h
      const [x, y] = [Math.floor(px / FINE), Math.floor(py / FINE)]
      // Long swells that lean over, crowd together and close into eyes, like combed sand.
      const lean = u + 0.17 * Math.sin(v * 4.3 + 0.3 + u * 0.8) + 0.06 * Math.sin(v * 8.6 - u * 2.2)
      const eye = (x: number, y: number, r: number) => Math.exp(-((u - x) ** 2 + (v - y) ** 2) / (r * r))
      const f = lean * (4.7 + 1.5 * Math.sin(v * 2.3 - u * 1.9 + 0.6)) + 4.2 * eye(1.22, 1.06, 0.36) - 3.4 * eye(0.12, 1.04, 0.42) - 1.7 * eye(0.86, 0.2, 0.26) + 0.35 * noise(u * 2.2 + 3, v * 2 + 8)
      const at = f + (hash(x, y >> 1) - 0.5) * 0.03
      const band = Math.floor(at)
      const within = at - band
      const [a, b] = bands[((band * 5) % bands.length + bands.length) % bands.length]
      const outline = within < 0.12
      const inner = within > 0.82 && hash(band, 7) > 0.4
      // Ribs alternate two yarns, and wear thin in long streaks.
      const streak = noise(x * 0.5, y * 0.035 + band * 13)
      const patch = noise(u * 7 + 20, v * 5)
      let yarn = x % 2 ? a : b
      if (hash(x + 91, y) < 0.035 + 0.62 * smooth(0.56, 0.86, streak) + 0.08 * smooth(0.55, 0.85, patch)) yarn = x % 2 ? b : a
      if (outline) yarn = y % 2 ? sand : hash(x, y) < 0.6 ? sage : olive
      else if (inner) yarn = y % 3 ? olive : moss
      const shade = 0.9 + 0.17 * hash(x * 3 + 1, y * 7) + 0.1 * (patch - 0.5)
      const o = ((h - 1 - py) * w + px) * 4
      for (let k = 0; k < 3; k++) data[o + k] = clamp(yarn[k] * shade, 0, 255)
      data[o + 3] = outline || inner ? 255 : 0
    }
  return data
}

type Words = { text: string; caption?: string; serif: string; sans: string }

/** The words as a mask, in the cloth's own proportions. */
function lettering({ text, caption, serif, sans }: Words) {
  const canvas = document.createElement("canvas")
  canvas.width = 2048
  canvas.height = Math.round(2048 / WIDE)
  const ctx = canvas.getContext("2d")
  if (!ctx) return canvas
  const [w, h] = [canvas.width, canvas.height]
  ctx.fillStyle = "#000"
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = "#fff"
  const lines = text.split("\n")
  let size = h * 0.15
  const set = () => (ctx.font = `italic 500 ${size}px ${serif}`)
  set()
  size *= Math.min(1, (w * 0.82) / Math.max(...lines.map((line) => ctx.measureText(line).width)))
  set()
  const top = h * 0.44 - ((lines.length - 1) * size * 1.02) / 2
  lines.forEach((line, i) => ctx.fillText(line, w * 0.075, top + i * size * 1.02))
  if (caption) {
    ctx.font = `600 ${h * 0.043}px ${sans}`
    ctx.fillText(caption, w * 0.078, h * 0.9)
  }
  return canvas
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

type Grab = { id: number; x: number; y: number; target: [number, number]; lift: number }
type Stage = {
  weave: (yarns: Yarns, rail: string) => void
  words: (words: Words) => void
  gather: (to: number, side: "left" | "center" | "right") => void
  /** What is under a point of the host, in pixels: the cloth, its rail, or nothing. */
  under: (x: number, y: number) => "cloth" | "rail" | null
  grab: (x: number, y: number) => boolean
  move: (x: number, y: number) => void
  drop: () => void
  /** How far gathered the curtain is with its loose end under this point. */
  along: (x: number) => number
  tug: (from: [number, number], by: [number, number], seconds: number, hold: number) => void
  destroy: () => void
}

function createStage(host: HTMLElement, reduced: boolean, onLost: () => void): Stage | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  } catch {
    return null
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement
  canvas.className = "pointer-events-none absolute inset-0 size-full"
  host.append(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(16, 1, 0.5, 20)
  const lamp = new THREE.DirectionalLight("#fffaf0", Math.PI * 0.84)
  lamp.position.set(-1.15, 1.25, 2.3)
  lamp.castShadow = true
  lamp.shadow.mapSize.set(1536, 1024)
  Object.assign(lamp.shadow.camera, { left: -1.3, right: 1.3, top: 1, bottom: -1.15, near: 0.5, far: 5 })
  lamp.shadow.bias = -0.0008
  lamp.shadow.normalBias = 0.006
  lamp.shadow.radius = 5
  const facing = lamp.position.z / lamp.position.length()
  scene.add(lamp, new THREE.HemisphereLight("#ffffff", "#7d7f74", Math.PI * 1.12 * (1 - 0.84 * facing)))

  const cloth = createCloth()
  const spots = new THREE.BufferAttribute(cloth.pos, 3).setUsage(THREE.DynamicDrawUsage)
  const normals = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const uvs = new Float32Array(COUNT * 2)
  const index: number[] = []
  for (let i = 0; i < COUNT; i++) {
    const [c, r] = [i % COLS, Math.floor(i / COLS)]
    uvs[i * 2] = c / (COLS - 1)
    uvs[i * 2 + 1] = 1 - r / (ROWS - 1)
    if (r && c) {
      const [a, b, d] = [i - COLS - 1, i - COLS, i - 1]
      if ((r + c) % 2) index.push(a, d, b, b, d, i)
      else index.push(a, d, i, a, i, b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", spots)
  geometry.setAttribute("normal", normals)
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(index)

  const uniforms = {
    uChart: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture },
    uWords: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture },
    uThread: { value: new THREE.Color() },
  }
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vCloth;\nvarying float vOut;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCloth = uv;\nvOut = position.z;")
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCloth;\nvarying float vOut;\nuniform sampler2D uChart, uWords;\nuniform vec3 uThread;")
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec2 grid = vCloth * vec2(${SX}.0, ${SY}.0);
        vec2 size = fwidth(grid);
        float near = 1.0 - smoothstep(0.55, 1.25, max(size.x, size.y));
        // Which way the thread lies, then every other thread is shifted by half a stitch.
        float across = step(0.5, texture2D(uChart, (floor(grid) + 0.5) / vec2(${SX}.0, ${SY}.0)).a);
        vec3 knot = texture2D(uChart, (floor(grid * ${FINE}.0) + 0.5) / vec2(${SX * FINE}.0, ${SY * FINE}.0)).rgb;
        vec2 q = mix(grid, grid.yx, across);
        float thread = floor(q.x);
        vec2 cell = vec2(fract(q.x), fract(q.y + mod(thread, 2.0) * 0.5));
        // A plump stitch: round across, tapering at its ends, with a lean like twisted wool.
        float lean = cell.x + (cell.y - 0.5) * 0.35 - 0.5;
        float plump = (1.0 - 3.4 * lean * lean) * (1.0 - 1.5 * pow(abs(cell.y - 0.5) * 2.0, 4.0) * 0.5);
        float fibre = sin((cell.y * 2.0 + cell.x * 1.6) * 9.0) * 0.045;
        vec3 far = texture2D(uChart, vCloth).rgb;
        vec3 yarn = mix(far * 0.97, knot * (0.54 + 0.68 * clamp(plump, 0.0, 1.0) + fibre), near);
        // The words are embroidered: their edge steps with the threads, and the stitches show in them.
        vec2 stitch = (floor(grid * vec2(1.0, 2.0)) + 0.5) / vec2(${SX}.0, ${SY * 2}.0);
        float word = mix(texture2D(uWords, vCloth).r, texture2D(uWords, vec2(vCloth.x, stitch.y)).r, near * 0.8);
        float satin = 0.8 + 0.2 * sin(grid.y * 6.28318 * 2.0) * near + 0.12 * (plump - 0.5) * near;
        yarn = mix(yarn * (1.0 - (gl_FrontFacing ? 0.35 : 0.0) * smoothstep(0.0, 0.5, texture2D(uWords, vCloth + vec2(-0.0016, 0.0026)).r)), uThread * satin, smoothstep(0.3, 0.7, word) * (gl_FrontFacing ? 0.94 : 0.0));
        // The back shows the loose ends: the same picture, greyer.
        if (!gl_FrontFacing) {
          float grey = dot(yarn, vec3(0.3, 0.59, 0.11));
          yarn = mix(vec3(grey), yarn, 0.5) * 0.92 + 0.014;
        }
        // Less light finds its way into the bottom of a fold.
        diffuseColor.rgb = yarn * mix(0.6, 1.0, smoothstep(0.0, 0.045, vOut));`,
      )
  }
  const sheet = new THREE.Mesh(geometry, material)
  sheet.castShadow = sheet.receiveShadow = true
  sheet.frustumCulled = false
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.ShadowMaterial({ opacity: 0.26 }))
  wall.position.z = -0.012
  wall.receiveShadow = true
  scene.add(wall, sheet)

  // A slim rail with a ring for every hold.
  const metal = new THREE.MeshPhongMaterial({ shininess: 60, specular: "#8c7f66" })
  const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, WIDE + 0.06, 4, 12).rotateZ(Math.PI / 2), metal)
  rail.position.set(0, TOP + 0.019, RAIL_Z)
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0135, 0.0034, 8, 20).rotateY(Math.PI / 2.6), metal, RINGS)
  rings.frustumCulled = false
  rail.castShadow = rings.castShadow = true
  scene.add(rail, rings)
  const place = new THREE.Matrix4()

  let raf = 0
  let last = 0
  let spare = 0
  let quiet = 0
  let onScreen = true
  let dead = false
  let gone = false
  let ready = 0
  // Where the folds collect, from the left end (0) to the right one (1), moves on the same spring.
  const pullIn = { at: 0, speed: 0, goal: 0, end: 0.5, endSpeed: 0, side: "center", told: false }
  let hand: (Grab & { points: [number, number, number][] }) | null = null
  let ghost: { from: [number, number]; by: [number, number]; seconds: number; hold: number; at: number } | null = null
  const view = { w: 1, h: 1, scale: 1 }

  const layRings = () => {
    const width = WIDE * (1 - (1 - TIGHT) * pullIn.at)
    const start = -WIDE / 2 + (WIDE - width) * pullIn.end
    for (let k = 0; k < RINGS; k++) cloth.rings[k] = start + (k / (RINGS - 1)) * width
  }
  const placeHand = () => {
    if (!hand) return
    const points = new Map<number, [number, number, number]>()
    const [c, r] = [hand.id % COLS, Math.floor(hand.id / COLS)]
    // The hand reaches no further than the cloth does.
    const k = c / PER_RING
    const top = mix(cloth.rings[Math.floor(k)], cloth.rings[Math.min(RINGS - 1, Math.ceil(k))], k % 1)
    let [x, y] = hand.target
    const far = Math.hypot(x - top, y - TOP, hand.lift)
    const long = Math.max(GY * 2, r * GY) * 0.985
    if (far > long) {
      x = top + ((x - top) * long) / far
      y = TOP + ((y - TOP) * long) / far
    }
    hand.x += (x - hand.x) * 0.16
    hand.y += (y - hand.y) * 0.16
    for (const [dc, dr, dz] of hand.points) {
      const [cc, rr] = [c + dc, r + dr]
      if (cc < 0 || cc >= COLS || rr < 1 || rr >= ROWS) continue
      points.set(rr * COLS + cc, [hand.x + dc * GX * 0.7, hand.y - dr * GY * 0.7, RAIL_Z + hand.lift + dz])
    }
    cloth.hold(points)
  }
  const letGo = () => {
    hand = null
    cloth.hold(new Map())
  }

  const draw = () => {
    if (dead || ready < 2) return
    const p = cloth.pos
    const n = normals.array as Float32Array
    for (let i = 0; i < COUNT; i++) {
      const c = i % COLS
      const l = (c ? i - 1 : i) * 3
      const r = (c < COLS - 1 ? i + 1 : i) * 3
      const u = (i >= COLS ? i - COLS : i) * 3
      const d = (i < COUNT - COLS ? i + COLS : i) * 3
      const [ax, ay, az] = [p[r] - p[l], p[r + 1] - p[l + 1], p[r + 2] - p[l + 2]]
      const [bx, by, bz] = [p[u] - p[d], p[u + 1] - p[d + 1], p[u + 2] - p[d + 2]]
      n[i * 3] = ay * bz - az * by
      n[i * 3 + 1] = az * bx - ax * bz
      n[i * 3 + 2] = ax * by - ay * bx
      const s = 1 / (Math.sqrt(n[i * 3] ** 2 + n[i * 3 + 1] ** 2 + n[i * 3 + 2] ** 2) || 1)
      n[i * 3] *= s
      n[i * 3 + 1] *= s
      n[i * 3 + 2] *= s
    }
    spots.needsUpdate = normals.needsUpdate = true
    for (let k = 0; k < RINGS; k++) rings.setMatrixAt(k, place.makeTranslation(cloth.rings[k], TOP + 0.011, RAIL_Z))
    rings.instanceMatrix.needsUpdate = true
    renderer.render(scene, camera)
  }
  const wake = () => {
    quiet = 0
    if (raf || !onScreen || dead) return
    last = 0
    raf = requestAnimationFrame(frame)
  }
  const advance = (h: number) => {
    // Heavy cloth: the rail answers at once, but not in a snap.
    pullIn.speed += ((pullIn.goal - pullIn.at) * 46 - pullIn.speed * 12) * h
    pullIn.at += pullIn.speed * h
    pullIn.endSpeed += ((ENDS[pullIn.side as keyof typeof ENDS] - pullIn.end) * 46 - pullIn.endSpeed * 12) * h
    pullIn.end += pullIn.endSpeed * h
    layRings()
    placeHand()
    cloth.step(clamp(pullIn.at))
  }
  function frame(now: number) {
    raf = 0
    const dt = clamp((now - (last || now - 16)) / 1000, 0.001, 0.034)
    last = now
    if (ghost) {
      ghost.at += dt
      const t = ghost.at / ghost.seconds
      if (!hand) take((ghost.from[0] - 0.5) * WIDE, TOP - ghost.from[1])
      if (hand) {
        const e = smooth(0, 1, t)
        const swing = Math.sin(Math.min(1, t) * Math.PI) * 0.05
        hand.target = [(ghost.from[0] - 0.5) * WIDE + ghost.by[0] * WIDE * e - swing, TOP - ghost.from[1] - ghost.by[1] * e]
        hand.lift = 0.02 + 0.15 * smooth(0, 0.35, t)
      }
      if (ghost.at > ghost.seconds + ghost.hold) {
        ghost = null
        letGo()
      }
    }
    spare += dt
    let steps = 0
    while (spare >= STEP && steps < 9) {
      advance(STEP)
      spare -= STEP
      steps++
    }
    if (steps === 9) spare = 0
    draw()
    // Goes to sleep once nothing has moved for a third of a second.
    let most = 0
    for (let i = 0; i < cloth.pos.length; i += 7) most = Math.max(most, Math.abs(cloth.pos[i] - cloth.old[i]))
    quiet = most < 0.00004 && Math.abs(pullIn.speed) + Math.abs(pullIn.endSpeed) < 0.001 && !hand ? quiet + 1 : 0
    if (quiet < 20 && onScreen) raf = requestAnimationFrame(frame)
  }

  const take = (x: number, y: number) => {
    const p = cloth.pos
    let best = 0.05 ** 2
    let id = -1
    for (let i = COLS; i < COUNT; i++) {
      const o = i * 3
      // Of layers lying over each other the front one is taken.
      const d = (p[o] - x) ** 2 + (p[o + 1] - y) ** 2 - p[o + 2] * 0.004
      if (d < best) [best, id] = [d, i]
    }
    if (id < 0) return false
    const points: [number, number, number][] = []
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) points.push([dc, dr, dr || dc ? -0.004 : 0.004])
    hand = { id, x: p[id * 3], y: p[id * 3 + 1], target: [x, y], lift: 0.02, points }
    return true
  }
  /** Host pixels to the plane the curtain hangs in. */
  const reach = (x: number, y: number): [number, number] => [(x - view.w / 2) * view.scale, camera.position.y - (y - view.h / 2) * view.scale]

  const fit = () => {
    const [w, h] = [host.clientWidth, host.clientHeight]
    if (w < 2 || h < 2) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5))
    renderer.setSize(w, h, false)
    // Room for the rail above, and for shadows and swinging around.
    const tall = Math.max(1.19, (WIDE + 0.16) / (w / h))
    camera.aspect = w / h
    camera.position.set(0, -0.016, tall / 2 / Math.tan((camera.fov * Math.PI) / 360) + RAIL_Z)
    camera.updateProjectionMatrix()
    Object.assign(view, { w, h, scale: tall / h })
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
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault()
    dead = true
  })
  canvas.addEventListener("webglcontextrestored", () => {
    if (!gone) onLost()
  })
  fit()

  return {
    weave: (yarns, railColor) => {
      const map = new THREE.DataTexture(chart(yarns), SX * FINE, SY * FINE)
      map.colorSpace = THREE.SRGBColorSpace
      map.magFilter = THREE.LinearFilter
      map.minFilter = THREE.LinearMipmapLinearFilter
      map.generateMipmaps = true
      map.anisotropy = 4
      map.needsUpdate = true
      uniforms.uChart.value.dispose()
      uniforms.uChart.value = map
      uniforms.uThread.value.set(yarns.text)
      metal.color.set(railColor)
      ready |= 1
      ready = ready === 3 ? 3 : ready
      draw()
    },
    words: (words) => {
      const map = new THREE.CanvasTexture(lettering(words))
      map.generateMipmaps = true
      map.minFilter = THREE.LinearMipmapLinearFilter
      map.anisotropy = 8
      uniforms.uWords.value.dispose()
      uniforms.uWords.value = map
      ready |= 2
      draw()
    },
    gather: (to, side) => {
      const first = !pullIn.told
      if (!first && pullIn.goal === to && pullIn.side === side) return
      Object.assign(pullIn, { goal: to, side, told: true })
      if (first || reduced) {
        Object.assign(pullIn, { at: to, speed: 0, end: ENDS[side], endSpeed: 0 })
        layRings()
        cloth.lay()
        // Settled out of sight: nobody has to watch it fall into place.
        if (to) for (let i = 0; i < 90; i++) advance(STEP)
        cloth.old.set(cloth.pos)
        draw()
        if (reduced) return
      }
      wake()
    },
    under: (x, y) => {
      const [wx, wy] = reach(x, y)
      if (Math.abs(wy - TOP) < 0.055) return wx > cloth.rings[0] - 0.04 && wx < cloth.rings[RINGS - 1] + 0.04 ? "rail" : null
      const p = cloth.pos
      for (let i = COLS; i < COUNT; i++) if ((p[i * 3] - wx) ** 2 + (p[i * 3 + 1] - wy) ** 2 < 0.0009) return "cloth"
      return null
    },
    grab: (x, y) => {
      ghost = null
      letGo()
      const ok = take(...reach(x, y))
      wake()
      return ok
    },
    move: (x, y) => {
      if (!hand) return
      hand.target = reach(x, y)
      // It comes off the wall as it is pulled.
      hand.lift = Math.min(0.17, hand.lift + 0.012)
      wake()
    },
    drop: () => {
      letGo()
      wake()
    },
    along: (x) => {
      const [wx] = reach(x, 0)
      const width = pullIn.side === "left" ? wx + WIDE / 2 : pullIn.side === "right" ? WIDE / 2 - wx : Math.abs(wx) * 2
      return clamp((1 - width / WIDE) / (1 - TIGHT))
    },
    tug: (from, by, seconds, hold) => {
      if (reduced) return
      letGo()
      ghost = { from, by, seconds, hold, at: 0 }
      wake()
    },
    destroy: () => {
      gone = true
      cancelAnimationFrame(raf)
      resize.disconnect()
      sight.disconnect()
      canvas.remove()
      if (dead) return
      for (const mesh of [sheet, wall, rail, rings]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      rings.dispose()
      uniforms.uChart.value.dispose()
      uniforms.uWords.value.dispose()
      lamp.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

/** Without WebGL: the same chart and words, laid flat. */
function photograph(yarns: Yarns, words: Words) {
  const small = document.createElement("canvas")
  const [w, h] = [SX * FINE, SY * FINE]
  small.width = w
  small.height = h
  const data = chart(yarns)
  const image = small.getContext("2d")?.createImageData(w, h)
  if (!image) return ""
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [from, to] = [((h - 1 - y) * w + x) * 4, (y * w + x) * 4]
      for (let k = 0; k < 3; k++) image.data[to + k] = data[from + k]
      image.data[to + 3] = 255
    }
  small.getContext("2d")?.putImageData(image, 0, 0)
  const mask = lettering(words)
  const ink = mask.getContext("2d")
  const canvas = document.createElement("canvas")
  canvas.width = mask.width
  canvas.height = mask.height
  const ctx = canvas.getContext("2d")
  if (!ctx || !ink) return ""
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height)
  const letters = ink.getImageData(0, 0, mask.width, mask.height)
  const color = new THREE.Color(yarns.text).getHex(THREE.SRGBColorSpace)
  for (let i = 0; i < letters.data.length; i += 4) {
    letters.data[i + 3] = letters.data[i]
    letters.data[i] = (color >> 16) & 255
    letters.data[i + 1] = (color >> 8) & 255
    letters.data[i + 2] = color & 255
  }
  ink.putImageData(letters, 0, 0)
  ctx.drawImage(mask, 0, 0)
  return canvas.toDataURL("image/webp", 0.85)
}

/** A heavy woven curtain with words in the weave. Lift a corner, or draw it into folds along its rail. */
export function WovenCurtain({
  text,
  caption,
  gathered,
  defaultGathered = 0,
  onGatheredChange,
  side = "center",
  groundColor = "#33503f",
  mossColor = "#56663a",
  oliveColor = "#7b8045",
  sageColor = "#98a067",
  sandColor = "#b5ab83",
  textColor = "#f4f0e2",
  railColor = "#a98a58",
  children,
  ref,
  className,
}: WovenCurtainProps) {
  const [own, setOwn] = useState(defaultGathered)
  const drawn = clamp(gathered ?? own)
  const [epoch, setEpoch] = useState(0)
  const [flat, setFlat] = useState<string | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const serifRef = useRef<HTMLSpanElement>(null)
  const stage = useRef<Stage | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; on: "cloth" | "rail" | null; moved: boolean } | null>(null)

  useImperativeHandle(ref, () => ({ tug: (from, by, seconds = 0.9, hold = 0.5) => stage.current?.tug(from, by, seconds, hold) }), [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    stage.current = createStage(host, window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => setEpoch((n) => n + 1))
    return () => {
      stage.current?.destroy()
      stage.current = null
    }
  }, [epoch])

  const yarns = JSON.stringify({ ground: groundColor, moss: mossColor, olive: oliveColor, sage: sageColor, sand: sandColor, text: textColor })
  useEffect(() => {
    stage.current?.weave(JSON.parse(yarns), railColor)
  }, [yarns, railColor, epoch])

  useEffect(() => {
    const [host, probe] = [hostRef.current, serifRef.current]
    if (!host || !probe) return
    let gone = false
    const words = { text, caption, serif: getComputedStyle(probe).fontFamily, sans: getComputedStyle(host).fontFamily }
    const set = () => {
      if (gone) return
      if (stage.current) stage.current.words(words)
      else setFlat(photograph(JSON.parse(yarns), words))
    }
    // Canvas text cannot wait for a web font by itself.
    const wanted = [`italic 500 40px ${words.serif}`, `600 20px ${words.sans}`]
    const missing = wanted.filter((font) => !document.fonts?.check(font))
    if (missing.length && document.fonts) Promise.all(missing.map((font) => document.fonts.load(font))).then(set, set)
    else set()
    return () => {
      gone = true
    }
  }, [text, caption, yarns, epoch])

  useEffect(() => {
    stage.current?.gather(drawn, side)
  }, [drawn, side, epoch])

  const ask = (to: number) => {
    const next = clamp(to)
    if (gathered === undefined) setOwn(next)
    if (next !== drawn) onGatheredChange?.(next)
  }
  const toggle = () => ask(drawn > 0.5 ? 0 : 1)

  const at = (e: PointerEvent<HTMLElement>): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  const start = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const on = stage.current?.under(...at(e)) ?? null
    // What stands behind the curtain stays usable where the curtain is not.
    if (!on && (e.target as Element).closest("a,button,input,select,textarea")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on, moved: false }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) {
      if (e.pointerType !== "touch") e.currentTarget.style.cursor = { cloth: "grab", rail: "ew-resize", none: "" }[stage.current?.under(...at(e)) ?? "none"]
      return
    }
    if (d.id !== e.pointerId) return
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
      d.moved = true
      if (d.on === "cloth") {
        const box = e.currentTarget.getBoundingClientRect()
        stage.current?.grab(d.x - box.left, d.y - box.top)
        e.currentTarget.style.cursor = "grabbing"
      }
    }
    const [x, y] = at(e)
    if (d.on === "cloth") stage.current?.move(x, y)
    else if (d.on === "rail" && stage.current) ask(stage.current.along(x))
  }
  const stop = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    e.currentTarget.style.cursor = ""
    if (d.moved) stage.current?.drop()
    else if (e.type === "pointerup") toggle()
  }
  const keys = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const to: Record<string, number> = { ArrowRight: drawn + 0.1, ArrowUp: drawn + 0.1, ArrowLeft: drawn - 0.1, ArrowDown: drawn - 0.1, Home: 0, End: 1, Enter: drawn > 0.5 ? 0 : 1, " ": drawn > 0.5 ? 0 : 1 }
    if (!(e.key in to)) return
    e.preventDefault()
    ask(to[e.key])
  }

  const shut = 1 - (1 - TIGHT) * drawn
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`Curtain: ${text.replace(/\n/g, " ")}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(drawn * 100)}
      aria-valuetext={drawn ? `${Math.round(drawn * 100)}% gathered` : "Hanging flat"}
      className={cn("relative size-full touch-pan-y select-none overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={keys}
    >
      <span ref={serifRef} aria-hidden className="hidden" style={{ fontFamily: 'var(--font-fraunces, "Iowan Old Style"), Georgia, serif' }} />
      {children && (
        <div className="absolute inset-0" inert={drawn < 0.5}>
          {children}
        </div>
      )}
      <div ref={hostRef} className="pointer-events-none absolute inset-0">
        {flat && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            src={flat}
            draggable={false}
            className="absolute inset-0 m-auto max-h-[88%] max-w-[92%] shadow-lg transition-transform duration-500 motion-reduce:transition-none"
            style={{ transform: `scaleX(${shut})`, transformOrigin: side === "center" ? "50%" : side }}
          />
        )}
      </div>
    </div>
  )
}
