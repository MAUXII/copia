"use client"

// Rebuilt from the responsive type frame by Zeh Fernandes (https://x.com/zehf/status/2120937176938766346).

import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

/** Width and height of the frame, as shares of the room it has (0 to 1). */
export type TypeFrameSize = [width: number, height: number]

export type TypeFrameProps = {
  /** The words that run round the frame. They repeat as often as they fit. */
  text: string
  /** Size of the frame. Leave unset to let the piece keep its own. */
  size?: TypeFrameSize
  /** Size it starts with when uncontrolled. */
  defaultSize?: TypeFrameSize
  /** Called while the frame is being resized. */
  onSizeChange?: (size: TypeFrameSize) => void
  /** Height of the letters, as a share of the frame's shorter side. */
  letterSize?: number
  /** How deep the letters go, 0 to 1. */
  depth?: number
  /** How fast the words drift round, in pixels per second. Negative goes the other way. */
  speed?: number
  /** Colours of the foil, in the order they follow each other. */
  skyColor?: string
  mintColor?: string
  goldColor?: string
  roseColor?: string
  violetColor?: string
  /** Something to put inside the frame. */
  children?: ReactNode
  /** Extra classes. Give it a size: that is the room the frame can grow into. */
  className?: string
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const MIN_W = 128
const MIN_H = 104
// The frame follows a hand closely and takes its time when it is told a size.
const HAND = [620, 46]
const TOLD = [74, 12.5]
// Copies of the words come and go on a spring of their own.
const COPIES = [70, 13]
const FRICTION = 1.7
// Longest straight piece of an outline, in em. Shorter pieces bend round corners more smoothly.
const PIECE = 0.09
// Gap between letters, in em, on top of the font's own.
const TRACKING = 0.02

// ---------------------------------------------------------------------------
// Letters: traced from whatever font the page uses, then given sides
// ---------------------------------------------------------------------------

type Point = [number, number]
type Glyph = { width: number; geometry: THREE.InstancedBufferGeometry | null }

/** Outlines of a filled shape, in pixels, by walking the half-way line of its soft edge. */
function trace(alpha: Uint8ClampedArray, w: number, h: number) {
  const at = (x: number, y: number) => alpha[(y * w + x) * 4 + 3] / 255 - 0.5
  // Every cell's piece of outline, keyed by where it starts. Inside stays on the left.
  const next = new Map<number, { to: number; x: number; y: number }>()
  const key = (x: number, y: number, side: number) => (y * w + x) * 2 + side // side 0: along the top of a cell, 1: along its left
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const [a, b, c, d] = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]
      const bits = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0)
      if (bits === 0 || bits === 15) continue
      const cut = (p: number, q: number) => p / (p - q)
      const edges = [
        { k: key(x, y, 0), x: x + cut(a, b), y },
        { k: key(x + 1, y, 1), x: x + 1, y: y + cut(b, c) },
        { k: key(x, y + 1, 0), x: x + cut(d, c), y: y + 1 },
        { k: key(x, y, 1), x, y: y + cut(a, d) },
      ]
      const link = (from: number, to: number) => next.set(edges[from].k, { to: edges[to].k, x: edges[from].x, y: edges[from].y })
      // Corners set, clockwise from the top left, to the sides the outline enters and leaves by.
      const ways: Record<number, Point[]> = {
        1: [[0, 3]], 2: [[1, 0]], 3: [[1, 3]], 4: [[2, 1]], 5: [[0, 3], [2, 1]], 6: [[2, 0]], 7: [[2, 3]],
        8: [[3, 2]], 9: [[0, 2]], 10: [[1, 0], [3, 2]], 11: [[1, 2]], 12: [[3, 1]], 13: [[0, 1]], 14: [[3, 0]],
      }
      for (const [from, to] of ways[bits]) link(from, to)
    }
  const loops: Point[][] = []
  while (next.size) {
    const [first] = next.keys()
    const loop: Point[] = []
    let k = first
    for (let piece = next.get(k); piece; piece = next.get(k)) {
      loop.push([piece.x, piece.y])
      next.delete(k)
      k = piece.to
    }
    if (loop.length > 8) loops.push(loop)
  }
  return loops
}

/** Drops points that lie within `slack` of a straight line. */
function straighten(loop: Point[], slack: number) {
  const keep = new Uint8Array(loop.length)
  // Start from two far apart points, so the loop has two honest halves.
  let far = 0
  let best = 0
  loop.forEach((p, i) => {
    const d = Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1])
    if (d > best) [best, far] = [d, i]
  })
  const n = loop.length
  const work: Point[] = [
    [0, far],
    [far, n],
  ]
  keep[0] = keep[far] = 1
  for (let job = work.pop(); job; job = work.pop()) {
    const [from, to] = job
    const p = loop[from]
    const q = loop[to % n]
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    let worst = slack
    let at = -1
    for (let i = from + 1; i < to; i++) {
      const d = Math.abs((q[0] - p[0]) * (loop[i][1] - p[1]) - (q[1] - p[1]) * (loop[i][0] - p[0])) / l
      if (d > worst) [worst, at] = [d, i]
    }
    if (at < 0) continue
    keep[at] = 1
    work.push([from, at], [at, to])
  }
  return loop.filter((_, i) => keep[i])
}

const area = (loop: Point[]) => loop.reduce((sum, p, i) => sum + p[0] * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * p[1], 0) / 2

function inside(p: Point, loop: Point[]) {
  let is = false
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = [loop[i], loop[j]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) is = !is
  }
  return is
}

/** Cuts one letter: its front, and the walls that run back from its outline. Units are the height of a capital. */
function cutGlyph(char: string, font: string): Glyph {
  const EM = 260
  const canvas = document.createElement("canvas")
  let ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return { width: 0.6, geometry: null }
  ctx.font = `900 ${EM}px ${font}`
  const cap = ctx.measureText("H").actualBoundingBoxAscent || EM * 0.72
  const m = ctx.measureText(char)
  const width = m.width / cap
  if (!char.trim()) return { width: Math.min(width, 0.34), geometry: null }
  const pad = 40
  canvas.width = Math.ceil(m.width) + pad * 2
  canvas.height = Math.ceil(EM * 1.5)
  ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return { width, geometry: null }
  ctx.font = `900 ${EM}px ${font}`
  const base = Math.round(EM * 1.1)
  ctx.fillText(char, pad, base)
  const loops = trace(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    .map((loop) => straighten(loop, 0.55).map(([x, y]): Point => [(x - pad) / cap, (base - y) / cap]))
    .filter((loop) => loop.length > 2)

  const spots: number[] = []
  const normals: number[] = []
  const index: number[] = []
  const fine = (loop: Point[]) =>
    loop.flatMap((p, i) => {
      const q = loop[(i + 1) % loop.length]
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / PIECE))
      return Array.from({ length: n }, (_, k): Point => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
    })

  const solid = loops.filter((loop) => !loops.some((other) => other !== loop && Math.abs(area(other)) > Math.abs(area(loop)) && inside(loop[0], other)))
  for (const outline of solid) {
    const holes = loops.filter((loop) => loop !== outline && !solid.includes(loop) && inside(loop[0], outline))
    const face = [outline, ...holes].map(fine)
    const start = spots.length / 3
    for (const loop of face) for (const [x, y] of loop) {
      spots.push(x, y, 0)
      normals.push(0, 0, 1)
    }
    const [shape, ...gaps] = face.map((loop) => loop.map(([x, y]) => new THREE.Vector2(x, y)))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, gaps)) index.push(start + a, start + b, start + c)
  }
  for (const rough of loops) {
    const loop = fine(rough)
    const n = loop.length
    const hole = !solid.includes(rough)
    const sign = area(loop) > 0 !== hole ? 1 : -1
    const wall = loop.map((p, i): Point => {
      const q = loop[(i + 1) % n]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      return [((q[1] - p[1]) / l) * sign, (-(q[0] - p[0]) / l) * sign]
    })
    // Round where the outline bends gently, sharp where it turns a corner.
    const soften = (a: Point, b: Point): Point => {
      if (a[0] * b[0] + a[1] * b[1] < 0.8) return a
      const l = Math.hypot(a[0] + b[0], a[1] + b[1])
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]
    }
    for (let i = 0; i < n; i++) {
      const [p, q] = [loop[i], loop[(i + 1) % n]]
      const from = soften(wall[i], wall[(i + n - 1) % n])
      const to = soften(wall[i], wall[(i + 1) % n])
      const o = spots.length / 3
      spots.push(p[0], p[1], 0, q[0], q[1], 0, p[0], p[1], 1, q[0], q[1], 1)
      normals.push(from[0], from[1], 0, to[0], to[1], 0, from[0], from[1], 0, to[0], to[1], 0)
      index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3)
    }
  }
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geometry.setIndex(index)
  return { width, geometry }
}

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const VERTEX = /* glsl */ `
  attribute vec2 aPlace; // where the letter starts along the frame, and how much of it there is
  uniform vec2 uSize;
  uniform float uRadius, uInset, uLetter, uStretch, uBack;
  varying vec3 vNormal2;
  varying vec2 vAt;
  varying float vDeep;

  // A point on the frame's rounded border and the way outwards there, clockwise from the top left.
  void border(float s, out vec2 p, out vec2 n) {
    vec2 h = uSize * 0.5 - uInset;
    vec2 flat2 = max(h * 2.0 - uRadius * 2.0, 0.0);
    float bend = uRadius * 1.5707963;
    s = mod(s, (flat2.x + flat2.y + bend * 2.0) * 2.0);
    n = vec2(0.0, 1.0);
    vec2 inner = h - uRadius;
    vec2 corner = vec2(-inner.x, inner.y);
    for (int i = 0; i < 4; i++) {
      vec2 way = vec2(n.y, -n.x);
      float len = mod(float(i), 2.0) < 0.5 ? flat2.x : flat2.y;
      if (s < len) { p = corner + way * s + n * uRadius; return; }
      s -= len;
      corner += way * len;
      if (s < bend) {
        float a = s / uRadius;
        n = n * cos(a) + way * sin(a);
        p = corner + n * uRadius;
        return;
      }
      s -= bend;
      n = way;
    }
    p = corner + n * uRadius;
  }

  void main() {
    vec2 p, n;
    border(aPlace.x + position.x * uLetter * uStretch * aPlace.y, p, n);
    vec2 way = vec2(n.y, -n.x);
    // Letters stand with their heads out. In a corner their feet meet in a point, never past it.
    p -= n * (1.0 - position.y) * uLetter;
    vNormal2 = vec3(way * normal.x + n * normal.y, normal.z);
    vAt = p;
    vDeep = position.z;
    // One vanishing point, in the middle of the frame.
    p *= mix(1.0, uBack, position.z);
    gl_Position = vec4(p / (uSize * 0.5), position.z * 0.9 - 0.45, 1.0);
  }
`

const FRAGMENT = /* glsl */ `
  uniform vec3 uInk[5];
  uniform float uTime, uLetter, uDark;
  uniform vec2 uGlint[3];
  uniform vec2 uSize;
  varying vec3 vNormal2;
  varying vec2 vAt;
  varying float vDeep;

  vec3 foil(float t) {
    t = fract(t) * 5.0;
    int i = int(t);
    vec3 a = i == 0 ? uInk[0] : i == 1 ? uInk[1] : i == 2 ? uInk[2] : i == 3 ? uInk[3] : uInk[4];
    vec3 b = i == 0 ? uInk[1] : i == 1 ? uInk[2] : i == 2 ? uInk[3] : i == 3 ? uInk[4] : uInk[0];
    float f = fract(t);
    return mix(a, b, f * f * (3.0 - 2.0 * f));
  }

  void main() {
    vec3 n = normalize(vNormal2);
    vec2 u = vAt / uLetter;
    // Slow, wide waves of colour, as on a sheet of foil that is not quite flat.
    float drift = sin(u.x * 0.55 + uTime * 0.35 + sin(u.y * 0.7) * 0.8) * 0.5 + sin(u.y * 0.8 - u.x * 0.23 - uTime * 0.27) * 0.5;
    float front = step(0.5, n.z);
    float low = -vAt.y / uSize.y;
    // Fronts are pale and hover between mint and sky, warming towards the bottom of the frame.
    float face = 0.09 + drift * 0.15 + smoothstep(0.1, 0.5, low) * 0.42 * (0.6 + 0.4 * sin(u.x * 0.45 + uTime * 0.2));
    vec3 pale = mix(foil(face), vec3(0.93, 0.95, 0.94), 0.3 + 0.12 * uDark);
    // Walls take their colour from the way they look: sky above, gold at the sides, violet and rose underneath.
    float turn = atan(n.y, abs(n.x)) / 3.14159265 + 0.5;
    float hue = mix(0.66, 0.36, smoothstep(0.08, 0.5, turn));
    hue = mix(hue, 0.0, smoothstep(0.62, 0.9, turn));
    vec3 wall = foil(hue + drift * 0.085 + vDeep * 0.11);
    wall *= mix(1.02, 0.8, vDeep) * (0.9 + 0.1 * n.y);
    vec3 color = mix(wall, pale, front);
    // Light sources wander along the frame and burn out what is under them.
    float hot = 0.0;
    for (int i = 0; i < 3; i++) {
      vec2 d = (vAt - uGlint[i]) / uLetter;
      hot += exp(-dot(d, d) * 14.0) + 0.34 * exp(-dot(d, d) * 2.2);
    }
    color += hot * mix(0.35, 0.7, front) * mix(0.6, 1.0, uDark);
    // On a light page the foil needs more body to stand off it.
    float grey = dot(color, vec3(0.3, 0.59, 0.11));
    color = mix(mix(vec3(grey), color, 1.35) * 0.93, color, uDark);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`

const SCREEN = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

// The lens: colours part a little towards the edges, and bright spots spill over.
const LENS = /* glsl */ `
  uniform sampler2D uPicture;
  uniform vec2 uSize;
  uniform vec2 uGlint[3];
  uniform float uLetter, uDark;
  varying vec2 vUv;
  void main() {
    vec2 out2 = (vUv - 0.5) * 2.0;
    vec2 part = normalize(out2 + 1e-4) * dot(out2, out2) * 0.9 / uSize;
    vec4 r = texture2D(uPicture, vUv + part);
    vec4 g = texture2D(uPicture, vUv);
    vec4 b = texture2D(uPicture, vUv - part);
    float a = max(g.a, max(r.a, b.a));
    vec3 color = vec3(r.r, g.g, b.b);
    vec2 at = (vUv - 0.5) * uSize;
    float glow = 0.0;
    for (int i = 0; i < 3; i++) glow += exp(-length(at - uGlint[i]) / uLetter * 2.6);
    glow *= 0.36 * uDark * min(1.0, textureLod(uPicture, vUv, 5.0).a * 1.6);
    color += glow;
    gl_FragColor = vec4(min(color, 1.0), max(a, min(1.0, glow)));
  }
`

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

type Look = { letterSize: number; depth: number; speed: number; colors: string[]; dark: boolean }
type Stage = {
  words: (text: string, font: string) => void
  look: (look: Look) => void
  /** Frame size in pixels. `how` is the spring it gets there with. */
  resize: (w: number, h: number, how: "hand" | "told" | "now") => void
  push: (by: number) => void
  fling: (speed: number) => void
  hold: (on: boolean) => void
  point: (at: Point | null) => void
  destroy: () => void
}

type StageOptions = { frame: HTMLElement; mount: HTMLElement; reduced: boolean; onLost: () => void }

function createStage({ frame, mount, reduced, onLost }: StageOptions): Stage | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true })
  } catch {
    return null
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const canvas = renderer.domElement
  canvas.className = "block size-full"
  mount.append(canvas)

  const glints = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()]
  const shared = { uSize: { value: new THREE.Vector2(1, 1) }, uGlint: { value: glints }, uLetter: { value: 40 }, uDark: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      uRadius: { value: 40 },
      uInset: { value: 8 },
      uStretch: { value: 1 },
      uBack: { value: 0.85 },
      uTime: { value: 0 },
      uInk: { value: Array.from({ length: 5 }, () => new THREE.Color()) },
    },
  })
  const picture = new THREE.WebGLRenderTarget(2, 2, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const lens = new THREE.ShaderMaterial({ vertexShader: SCREEN, fragmentShader: LENS, uniforms: { ...shared, uPicture: { value: picture.texture } }, depthTest: false, blending: THREE.NoBlending })
  const letters = new THREE.Scene()
  const screen = new THREE.Scene()
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lens)
  pane.frustumCulled = false
  screen.add(pane)
  const camera = new THREE.Camera()

  let glyphs = new Map<string, Glyph>()
  let phrase: { char: string; at: number; width: number }[] = []
  let length = 1
  let look: Look = { letterSize: 0.17, depth: 0.5, speed: 14, colors: [], dark: true }
  const size = { w: 0, h: 0, vw: 0, vh: 0, toW: 0, toH: 0, spring: TOLD }
  const run = { flow: 0, extra: 0, copies: 0, speed: 0, goal: 0, time: 0, held: false }
  let pointer: Point | null = null
  let raf = 0
  let last = 0
  let onScreen = true
  let ready = false
  let gone = false
  let dead = false

  /** A place along the frame, in pixels from its middle, y up. Same walk as in the shader, half way up the letters. */
  const along = (s: number): Point => {
    const { uRadius, uInset } = material.uniforms
    const r = uRadius.value
    const [hx, hy] = [size.w / 2 - uInset.value, size.h / 2 - uInset.value]
    const flat = [Math.max(0, hx * 2 - r * 2), Math.max(0, hy * 2 - r * 2)]
    const bend = (r * Math.PI) / 2
    const around = (flat[0] + flat[1] + bend * 2) * 2
    s = ((s % around) + around) % around
    let [nx, ny] = [0, 1]
    let [cx, cy] = [-(hx - r), hy - r]
    const deep = r - shared.uLetter.value * 0.5
    for (let i = 0; i < 4; i++) {
      const [wx, wy] = [ny, -nx]
      const len = flat[i % 2]
      if (s < len) return [cx + wx * s + nx * deep, cy + wy * s + ny * deep]
      s -= len
      cx += wx * len
      cy += wy * len
      if (s < bend) {
        const a = s / r
        return [cx + (nx * Math.cos(a) + wx * Math.sin(a)) * deep, cy + (ny * Math.cos(a) + wy * Math.sin(a)) * deep]
      }
      s -= bend
      ;[nx, ny] = [wx, wy]
    }
    return [cx, cy]
  }

  const draw = () => {
    if (!ready || dead || size.w < 2) return
    const { w, h } = size
    frame.style.width = `${w.toFixed(1)}px`
    frame.style.height = `${h.toFixed(1)}px`
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5)
    const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)]
    if (canvas.width !== pw || canvas.height !== ph) {
      renderer.setSize(pw, ph, false)
      picture.setSize(pw, ph)
    }
    const letter = shared.uLetter.value
    const { uRadius, uInset, uStretch, uBack, uTime } = material.uniforms
    shared.uSize.value.set(w, h)
    uInset.value = Math.max(5, letter * 0.16)
    uRadius.value = Math.min(letter * 1.04, w / 2 - uInset.value, h / 2 - uInset.value)
    uBack.value = 1 - 0.34 * clamp(look.depth)
    uTime.value = run.time
    const around = (w + h - 4 * uInset.value) * 2 - (8 - 2 * Math.PI) * uRadius.value
    // The words always close the ring: whatever number of copies there is, together they are as long as the border.
    const whole = Math.max(0.05, run.copies) * length
    const unit = around / whole
    uStretch.value = unit / letter
    const counts = new Map<string, number>()
    for (let c = 0; c < Math.ceil(run.copies - 0.04); c++)
      for (const { char, at, width } of phrase) {
        const from = c * length + at
        const geometry = glyphs.get(char)?.geometry
        // While a copy arrives or leaves, the letter at the seam is cut to what is left.
        const grown = clamp((whole - from) / width)
        if (!geometry || grown < 0.1) continue
        const place = geometry.getAttribute("aPlace") as THREE.InstancedBufferAttribute
        const n = counts.get(char) ?? 0
        if (n >= place.count) continue
        place.setXY(n, from * unit + run.flow, grown)
        counts.set(char, n + 1)
      }
    for (const [char, { geometry }] of glyphs) {
      if (!geometry) continue
      geometry.instanceCount = counts.get(char) ?? 0
      geometry.getAttribute("aPlace").needsUpdate = true
    }
    const [p, q] = [along(run.time * 46 + 120), along(-run.time * 31 + around * 0.62)]
    glints[0].set(p[0], p[1])
    glints[1].set(q[0], q[1])
    // The third follows the pointer, and waits far away while there is none.
    if (pointer) glints[2].set(pointer[0], pointer[1])
    else glints[2].set(1e5, 1e5)
    renderer.setRenderTarget(picture)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.render(letters, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, camera)
  }

  const refit = () => {
    shared.uLetter.value = clamp(look.letterSize * Math.min(size.w, size.h), 14, 120)
    const ideal = ((size.w + size.h) * 2 - shared.uLetter.value * 2.4) / (length * shared.uLetter.value)
    // A little over half a copy of slack, so it does not flutter between two answers.
    if (!run.goal || Math.abs(ideal - run.goal) > 0.54) run.goal = Math.max(1, Math.round(ideal))
  }

  const wake = () => {
    if (raf || !onScreen || !ready || dead) return
    last = 0
    raf = requestAnimationFrame(step)
  }
  function step(now: number) {
    raf = 0
    const dt = clamp((now - (last || now - 16)) / 1000, 0.001, 0.05)
    last = now
    const n = 4
    for (let i = 0; i < n; i++) {
      const t = dt / n
      const [k, c] = size.spring
      size.vw += ((size.toW - size.w) * k - size.vw * c) * t
      size.w += size.vw * t
      size.vh += ((size.toH - size.h) * k - size.vh * c) * t
      size.h += size.vh * t
      run.speed += ((run.goal - run.copies) * COPIES[0] - run.speed * COPIES[1]) * t
      run.copies += run.speed * t
    }
    size.w = Math.max(size.w, MIN_W * 0.8)
    size.h = Math.max(size.h, MIN_H * 0.8)
    refit()
    if (reduced) {
      run.copies = run.goal
      run.speed = 0
    } else run.time += dt
    if (!run.held) {
      run.extra *= Math.exp(-FRICTION * dt)
      run.flow += ((reduced ? 0 : look.speed) + run.extra) * dt
    }
    draw()
    const still = Math.abs(size.toW - size.w) + Math.abs(size.toH - size.h) + Math.abs(size.vw) + Math.abs(size.vh) + Math.abs(run.extra) < 0.5
    if (!reduced || !still || run.held) wake()
  }

  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    if (onScreen) wake()
    else {
      cancelAnimationFrame(raf)
      raf = 0
    }
  })
  sight.observe(mount)
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault()
    dead = true
  })
  canvas.addEventListener("webglcontextrestored", () => {
    if (!gone) onLost()
  })
  const clearLetters = () => {
    letters.clear()
    for (const { geometry } of glyphs.values()) geometry?.dispose()
    glyphs = new Map()
  }

  return {
    words: (text, font) => {
      clearLetters()
      // One space closes the ring.
      const chars = Array.from(`${text.trim().replace(/\s+/g, " ")} `)
      let at = 0
      phrase = chars.map((char) => {
        let glyph = glyphs.get(char)
        if (!glyph) {
          glyph = cutGlyph(char, font)
          glyphs.set(char, glyph)
          if (glyph.geometry) {
            // Room for the narrowest letters in the longest frame we expect.
            const most = Math.ceil(240 / chars.length + 2) * chars.filter((c) => c === char).length
            const place = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2)
            place.setUsage(THREE.DynamicDrawUsage)
            glyph.geometry.setAttribute("aPlace", place)
            const mesh = new THREE.Mesh(glyph.geometry, material)
            mesh.frustumCulled = false
            letters.add(mesh)
          }
        }
        const spot = { char, at, width: glyph.width }
        at += glyph.width + TRACKING
        return spot
      })
      length = at
      ready = true
      run.goal = 0
      if (size.w) refit()
      if (!run.copies) run.copies = run.goal
      draw()
      wake()
    },
    look: (next) => {
      look = next
      next.colors.forEach((color, i) => material.uniforms.uInk.value[i].setStyle(color, THREE.LinearSRGBColorSpace))
      shared.uDark.value = next.dark ? 1 : 0
      if (ready) refit()
      draw()
      wake()
    },
    resize: (w, h, how) => {
      size.toW = w
      size.toH = h
      size.spring = how === "hand" ? HAND : TOLD
      if (how === "now" || reduced || !size.w) {
        Object.assign(size, { w, h, vw: 0, vh: 0 })
        if (ready) {
          refit()
          if (reduced || !run.copies) run.copies = run.goal
        }
        draw()
      }
      wake()
    },
    push: (by) => {
      run.flow += by
      wake()
    },
    fling: (speed) => {
      run.extra = reduced ? 0 : clamp(run.extra + speed, -2600, 2600)
      wake()
    },
    hold: (on) => {
      run.held = on
      if (on) run.extra = 0
      wake()
    },
    point: (at) => {
      pointer = at
      if (reduced) draw()
    },
    destroy: () => {
      gone = true
      cancelAnimationFrame(raf)
      sight.disconnect()
      canvas.remove()
      if (dead) return
      clearLetters()
      material.dispose()
      lens.dispose()
      pane.geometry.dispose()
      picture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

const CORNERS = [
  { x: 1, y: 1, place: "-bottom-2 -right-2 cursor-nwse-resize" },
  { x: -1, y: -1, place: "-left-2 -top-2 cursor-nwse-resize" },
  { x: 1, y: -1, place: "-right-2 -top-2 cursor-nesw-resize" },
  { x: -1, y: 1, place: "-bottom-2 -left-2 cursor-nesw-resize" },
]

/** Words in thick foil letters that run round the inside of a frame and refit as you pull its corners. */
export function TypeFrame({
  text,
  size,
  defaultSize = [1, 1],
  onSizeChange,
  letterSize = 0.17,
  depth = 0.36,
  speed = 14,
  skyColor = "#4fbbe0",
  mintColor = "#a9e6c4",
  goldColor = "#f3d987",
  roseColor = "#ee8fb0",
  violetColor = "#8d7fdb",
  children,
  className,
}: TypeFrameProps) {
  const [own, setOwn] = useState<TypeFrameSize>(defaultSize)
  const [w, h] = size ?? own
  const [epoch, setEpoch] = useState(0)
  const [flat, setFlat] = useState(false)
  const id = useId()

  const roomRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const wanted = useRef<TypeFrameSize>([w, h])
  const pull = useRef<{ id: number; x: number; y: number; w: number; h: number; cx: number; cy: number } | null>(null)
  const slide = useRef<{ id: number; x: number; y: number; at: number; speed: number; moved: boolean } | null>(null)

  /** The frame's size in pixels, kept inside its room and never too small for the letters. */
  const inPixels = useCallback((): Point => {
    const room = roomRef.current
    if (!room) return [0, 0]
    const [rw, rh] = [room.clientWidth, room.clientHeight]
    return [clamp(wanted.current[0] * rw, Math.min(MIN_W, rw), rw), clamp(wanted.current[1] * rh, Math.min(MIN_H, rh), rh)]
  }, [])

  useLayoutEffect(() => {
    wanted.current = [w, h]
    const [pw, ph] = inPixels()
    stage.current?.resize(pw, ph, pull.current ? "hand" : "told")
    if (flat && frameRef.current) Object.assign(frameRef.current.style, { width: `${pw}px`, height: `${ph}px` })
  }, [w, h, flat, inPixels])

  useEffect(() => {
    const [room, frame, mount] = [roomRef.current, frameRef.current, mountRef.current]
    if (!room || !frame || !mount) return
    const made = createStage({ frame, mount, reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches, onLost: () => setEpoch((n) => n + 1) })
    stage.current = made
    if (!made) setFlat(true)
    const fit = () => {
      const [pw, ph] = inPixels()
      if (made) made.resize(pw, ph, "now")
      else Object.assign(frame.style, { width: `${pw}px`, height: `${ph}px` })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(room)
    return () => {
      observer.disconnect()
      made?.destroy()
      stage.current = null
    }
  }, [epoch, inPixels])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    let gone = false
    const font = getComputedStyle(frame).fontFamily
    const set = () => {
      if (!gone) stage.current?.words(text, font)
    }
    // Canvas text cannot wait for a web font by itself.
    const need = `900 40px ${font}`
    if (document.fonts && !document.fonts.check(need)) document.fonts.load(need).then(set, set)
    else set()
    return () => {
      gone = true
    }
  }, [text, epoch])

  useEffect(() => {
    const host = frameRef.current
    if (!host) return
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    const paint = () => {
      // Whether the page is dark is read off the colour of its text, however the theme is switched.
      let dark = true
      if (probe) {
        probe.fillStyle = getComputedStyle(host).color
        probe.fillRect(0, 0, 1, 1)
        dark = probe.getImageData(0, 0, 1, 1).data[1] > 128
      }
      stage.current?.look({ letterSize, depth, speed, colors: [skyColor, mintColor, goldColor, roseColor, violetColor], dark })
    }
    paint()
    const watch = new MutationObserver(paint)
    for (let el: HTMLElement | null = host; el; el = el.parentElement) watch.observe(el, { attributes: true, attributeFilter: ["class", "data-theme"] })
    return () => watch.disconnect()
  }, [letterSize, depth, speed, skyColor, mintColor, goldColor, roseColor, violetColor, epoch])

  const ask = (pw: number, ph: number) => {
    const room = roomRef.current
    if (!room) return
    const [rw, rh] = [room.clientWidth, room.clientHeight]
    const next: TypeFrameSize = [clamp(pw, Math.min(MIN_W, rw), rw) / rw, clamp(ph, Math.min(MIN_H, rh), rh) / rh]
    if (!size) setOwn(next)
    onSizeChange?.(next)
  }

  const grab = (e: PointerEvent<HTMLElement>, cx: number, cy: number) => {
    if (!e.isPrimary || e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const [pw, ph] = inPixels()
    pull.current = { id: e.pointerId, x: e.clientX, y: e.clientY, w: pw, h: ph, cx, cy }
  }
  const drag = (e: PointerEvent<HTMLElement>) => {
    const p = pull.current
    if (!p || p.id !== e.pointerId) return
    // It grows from its middle, so the corner stays under the pointer when it moves twice as much.
    ask(p.w + (e.clientX - p.x) * 2 * p.cx, p.h + (e.clientY - p.y) * 2 * p.cy)
  }
  const drop = (e: PointerEvent<HTMLElement>) => {
    if (pull.current?.id === e.pointerId) pull.current = null
  }
  const keys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 64 : 24
    const by: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (!(e.key in by)) return
    e.preventDefault()
    const [pw, ph] = inPixels()
    ask(pw + by[e.key][0], ph + by[e.key][1])
  }

  /** Where the pointer is, in pixels from the middle of the frame, y up. */
  const local = (e: PointerEvent<HTMLElement>): Point => {
    const box = e.currentTarget.getBoundingClientRect()
    return [e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY]
  }
  const start = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    slide.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, speed: 0, moved: false }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const at = local(e)
    stage.current?.point(at)
    const s = slide.current
    if (!s || s.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - s.x, s.y - e.clientY]
    if (!s.moved) {
      if (Math.hypot(dx, dy) < 4) return
      s.moved = true
      stage.current?.hold(true)
    }
    // Only the part of the move that goes round the middle pushes the words, clockwise first.
    const by = (at[1] * dx - at[0] * dy) / Math.max(36, Math.hypot(at[0], at[1]))
    stage.current?.push(by)
    s.speed += ((by / Math.max(1, e.timeStamp - s.at)) * 1000 - s.speed) * 0.4
    Object.assign(s, { x: e.clientX, y: e.clientY, at: e.timeStamp })
  }
  const stop = (e: PointerEvent<HTMLElement>) => {
    const s = slide.current
    if (!s || s.id !== e.pointerId) return
    slide.current = null
    stage.current?.hold(false)
    // A press without a drag sends the words round.
    stage.current?.fling(s.moved ? (e.timeStamp - s.at > 90 ? 0 : s.speed) : 620)
  }

  return (
    <div ref={roomRef} className={cn("relative grid size-full select-none place-items-center font-sans text-foreground", className)}>
      <div ref={frameRef} className="relative col-start-1 row-start-1 grid place-items-center rounded-[1.75rem] bg-muted dark:bg-black dark:ring-1 dark:ring-border">
        <div
          role="img"
          aria-label={text}
          className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden rounded-[inherit] active:cursor-grabbing"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={() => !slide.current && stage.current?.point(null)}
        >
          <div ref={mountRef} className="absolute inset-0" />
          {flat && (
            <svg viewBox="0 0 400 260" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
              <defs>
                <linearGradient id={`${id}f`} x2="1" y2="1">
                  {[skyColor, mintColor, goldColor, roseColor, violetColor].map((color, i) => (
                    <stop key={i} offset={i / 4} stopColor={color} />
                  ))}
                </linearGradient>
                <path id={`${id}p`} d="M44 42H356Q358 42 358 44V216Q358 218 356 218H44Q42 218 42 216V44Q42 42 44 42" />
              </defs>
              <text fill={`url(#${id}f)`} fontSize="42" fontWeight="900" style={{ textTransform: "none" }}>
                <textPath href={`#${id}p`} textLength="972" lengthAdjust="spacingAndGlyphs">
                  {`${text} ${text} `}
                </textPath>
              </text>
            </svg>
          )}
        </div>
        {children && <div className="relative">{children}</div>}
        {CORNERS.map(({ x, y, place }, i) =>
          i === 0 ? (
            <button
              key={place}
              type="button"
              aria-label="Resize the frame with the arrow keys"
              className={cn("group absolute size-9 touch-none rounded-full focus-visible:outline-2 focus-visible:outline-ring", place)}
              onPointerDown={(e) => grab(e, x, y)}
              onPointerMove={drag}
              onPointerUp={drop}
              onPointerCancel={drop}
              onKeyDown={keys}
            >
              <svg viewBox="0 0 36 36" aria-hidden className="size-full text-muted-foreground transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
                <path d="M33 11v0a22 22 0 0 1-22 22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </button>
          ) : (
            <div key={place} aria-hidden className={cn("absolute size-8 touch-none", place)} onPointerDown={(e) => grab(e, x, y)} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />
          ),
        )}
      </div>
    </div>
  )
}
