"use client"

// Rebuilt from Fabric map component by Adi (https://x.com/AdityaSur11/status/2127319220728074315). The map and the city are Copia's own.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Minimize2 } from "lucide-react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type MapPlace = {
  id: string
  name: string
  /** Position on the 360 x 240 sheet. */
  x: number
  y: number
  /** Quiet line in the card. */
  detail?: string
  /** Sentence in the card. */
  note?: string
  /** Side of the dot the name goes on. */
  side?: "left" | "right"
}

export type MapDrawing = {
  /** Outlines of the land, as SVG paths on the 360 x 240 sheet. */
  land: string[]
  /** Hills as [x, y, radius, height from 0 to 1]. They become dots, denser with height. */
  hills?: [number, number, number, number][]
  /** Bridges and causeways, as SVG paths. */
  bridges?: string[]
}

export type FoldingMapProps = {
  /** Printed on the cover and in the corner of the map. */
  title: string
  /** Small line under the title. */
  subtitle?: string
  /** What the map shows. */
  map: MapDrawing
  /** Places with a dot and a name. */
  places: MapPlace[]
  /** Ids of the places the dashed walk goes through, in order. */
  route?: string[]
  /** Texts printed on the back: the left flap, then the right flap. Each is a list of [heading, ...lines]. */
  back?: [string[][], string[][]]
  /** Whether the map is unfolded. Leave it out to let the component keep it. */
  open?: boolean
  /** Starts unfolded. */
  defaultOpen?: boolean
  /** Called when the map unfolds or folds. */
  onOpenChange?: (open: boolean) => void
  /** Id of the place with the pin. Leave it out to let the component keep it. */
  selected?: string
  /** Called when a place is pressed. */
  onSelectedChange?: (id: string) => void
  /** How easily the fabric ripples under the hand, from 0 to 2. */
  ripple?: number
  /** The fabric. Defaults to a dark sheet on dark pages and a pale one on light pages. */
  paperColor?: string
  /** Everything printed on it. */
  inkColor?: string
  /** The pin and the walk. Defaults to the ink. */
  routeColor?: string
  /** Text of the button that folds the map. */
  foldLabel?: string
  /** Extra classes for the root element. */
  className?: string
}

// The sheet, in px. It folds in three across, then once up, a little below the middle.
const W = 360
const H = 240
const COL = W / 3
const FOLD = 134 // from the top edge to the crease that runs across
const ROOM = 44 // canvas around the open sheet, for the waves
const EYE = 1150 // distance of the camera, in px
const NX = 61
const NY = 41
const COUNT = NX * NY
const STEP = W / (NX - 1)
const OPEN_TIME = 1.3
const FOLD_TIME = 1.15
const PULL = 190 // px of hand that open the map all the way
const GAP = 1.7 // between two layers of the folded map
const SUN = 1.7
const TURN = 4.1 // radius of the bend across, which wraps three layers

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1)
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/* ---------------------------------------------------------------- printing */

type Inks = { paper: string; ink: string; route: string; font: string }

function sheet(ratio: number) {
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(W * ratio)
  canvas.height = Math.round(H * ratio)
  const g = canvas.getContext("2d")!
  g.scale(ratio, ratio)
  return { canvas, g }
}

/** The cloth itself: colour, a fine weave, worn creases and round corners. */
function fabric(g: CanvasRenderingContext2D, { paper, ink }: Inks) {
  g.beginPath()
  g.roundRect(0, 0, W, H, 11)
  g.clip()
  g.fillStyle = paper
  g.fillRect(0, 0, W, H)
  g.fillStyle = ink
  g.globalAlpha = 0.022
  for (let y = 0; y < H; y += 1.5) g.fillRect(0, y, W, 0.6)
  for (let x = 0; x < W; x += 1.5) g.fillRect(x, 0, 0.6, H)
  g.globalAlpha = 0.05
  for (const x of [COL, COL * 2]) g.fillRect(x - 0.4, 0, 0.8, H)
  g.fillRect(0, FOLD - 0.4, W, 0.8)
  g.globalAlpha = 0.16
  g.strokeStyle = ink
  g.lineWidth = 1
  g.beginPath()
  g.roundRect(0.4, 0.4, W - 0.8, H - 0.8, 10.6)
  g.stroke()
  g.globalAlpha = 1
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const CELL = 2 // px between two dots of the print

/** Land and hills as dots on a grid: the coast as a stepped line, the hills by their height. */
function terrain(g: CanvasRenderingContext2D, map: MapDrawing, ink: string, coast = 1.25) {
  const cols = W / CELL
  const rows = H / CELL
  const small = document.createElement("canvas")
  small.width = cols
  small.height = rows
  const s = small.getContext("2d", { willReadFrequently: true })!
  s.scale(1 / CELL, 1 / CELL)
  for (const d of map.land) s.fill(new Path2D(d))
  const data = s.getImageData(0, 0, cols, rows).data
  const land = (x: number, y: number) => data[(clamp(y, 0, rows - 1) * cols + clamp(x, 0, cols - 1)) * 4 + 3] > 127
  g.fillStyle = ink
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (!land(x, y)) continue
      const px = (x + 0.5) * CELL
      const py = (y + 0.5) * CELL
      if (!land(x - 1, y) || !land(x + 1, y) || !land(x, y - 1) || !land(x, y + 1)) {
        g.globalAlpha = 0.86
        g.fillRect(px - coast / 2, py - coast / 2, coast * 1.25, coast * 1.25)
        continue
      }
      let up = 0
      for (const [hx, hy, r, high] of map.hills ?? []) up += high * Math.exp(-((px - hx) ** 2 + (py - hy) ** 2) / (r * r * 0.5))
      // Real ground is never round.
      up *= 1 + 0.3 * Math.sin(px * 0.11 + Math.sin(py * 0.07) * 2.2) * Math.sin(py * 0.13 + 1) + 0.12 * Math.sin(px * 0.31 + py * 0.23)
      if (up < 0.12) continue
      // Rings at fixed heights, and between them dots that thicken as the ground rises.
      const ring = Math.abs(((up * 5) % 1) - 0.5) < 0.08 && up > 0.36
      if (ring || (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 + 0.05 * Math.sin(x * 12.9 + y * 78.2) < up * 0.7) {
        g.globalAlpha = ring ? 0.85 : 0.72
        g.fillRect(px - 0.5, py - 0.5, 1, 1)
      }
    }
  g.globalAlpha = 1
}

/** A soft line through points. */
function through(points: { x: number; y: number }[]) {
  const path = new Path2D()
  points.forEach((p, i) => {
    if (!i) return path.moveTo(p.x, p.y)
    const a = points[i - 1]
    const before = points[i - 2] ?? a
    const after = points[i + 1] ?? p
    path.bezierCurveTo(a.x + (p.x - before.x) / 6, a.y + (p.y - before.y) / 6, p.x - (after.x - a.x) / 6, p.y - (after.y - a.y) / 6, p.x, p.y)
  })
  return path
}

type Print = Pick<FoldingMapProps, "title" | "subtitle" | "map" | "places" | "route" | "back">

function printFront(ratio: number, inks: Inks, { title, subtitle, map, places, route = [] }: Print) {
  const { canvas, g } = sheet(ratio)
  const { ink } = inks
  fabric(g, inks)
  terrain(g, map, ink)
  g.strokeStyle = ink
  g.lineCap = "round"
  g.lineWidth = 1.3
  for (const d of map.bridges ?? []) g.stroke(new Path2D(d))
  g.strokeStyle = inks.route
  g.lineWidth = 1.15
  g.lineCap = "butt"
  g.setLineDash([3.6, 2.4])
  g.stroke(through(route.flatMap((id) => places.find((p) => p.id === id) ?? [])))
  g.setLineDash([])
  g.textBaseline = "middle"
  for (const { id, name, x, y, side = "right" } of places) {
    const stop = route.includes(id)
    // A halo of cloth keeps the name clear of dots.
    g.font = `500 7.6px ${inks.font}`
    g.textAlign = side === "right" ? "left" : "right"
    const tx = x + (side === "right" ? 5.5 : -5.5)
    g.lineJoin = "round"
    g.strokeStyle = inks.paper
    g.lineWidth = 3
    g.strokeText(name, tx, y + 0.4)
    g.fillStyle = ink
    g.fillText(name, tx, y + 0.4)
    g.beginPath()
    g.arc(x, y, stop ? 2.5 : 2, 0, 7)
    g.lineWidth = stop ? 1.8 : 3
    g.stroke()
    g.fillStyle = stop ? inks.route : ink
    if (stop) g.fill()
    else {
      g.strokeStyle = ink
      g.lineWidth = 1.2
      g.stroke()
    }
  }
  g.textAlign = "left"
  g.fillStyle = ink
  g.font = `600 10.5px ${inks.font}`
  g.fillText(title, 14, 205)
  g.globalAlpha = 0.5
  g.font = `400 6.8px ${inks.font}`
  if (subtitle) g.fillText(subtitle, 14, 215.5)
  g.fillText("0", 14, 230)
  g.fillText("1 km", 38, 230)
  g.fillRect(14, 223.4, 29, 0.7)
  g.fillRect(14, 221.4, 0.7, 2.6)
  g.fillRect(42.4, 221.4, 0.7, 2.6)
  g.beginPath()
  g.moveTo(341, 12)
  g.lineTo(345, 23)
  g.lineTo(341, 20.5)
  g.lineTo(337, 23)
  g.closePath()
  g.fill()
  g.textAlign = "center"
  g.fillText("N", 341, 29)
  return canvas
}

function printBack(ratio: number, inks: Inks, { title, subtitle, map, back }: Print) {
  const { canvas, g } = sheet(ratio)
  fabric(g, inks)
  g.fillStyle = inks.ink
  g.textBaseline = "alphabetic"
  const flap = (blocks: string[][]) => {
    let y = 52
    blocks.forEach(([heading, ...lines], i) => {
      if (i) y = Math.max(y + 24, 160)
      g.globalAlpha = 1
      g.font = `600 8.2px ${inks.font}`
      g.fillText(heading, 15, y)
      g.globalAlpha = 0.6
      g.font = `400 6.9px ${inks.font}`
      for (const text of lines) g.fillText(text, 15, (y += 10.6))
    })
    g.globalAlpha = 1
  }
  // Each flap is read after it has turned over, so it is printed mirrored.
  g.save()
  g.translate(COL, 0)
  g.scale(-1, 1)
  flap(back?.[0] ?? [])
  g.restore()
  g.save()
  g.translate(W, 0)
  g.scale(-1, 1)
  flap(back?.[1] ?? [])
  g.restore()
  // The cover: the lower half of the middle, upside down until it folds up.
  g.save()
  g.translate(COL, H)
  g.scale(1, -1)
  g.save()
  g.beginPath()
  g.rect(14, 6, 92, 58)
  g.clip()
  g.translate(17, 7)
  g.scale(0.245, 0.245)
  terrain(g, map, inks.ink, 2.4)
  g.restore()
  g.font = `600 10.5px ${inks.font}`
  g.fillText(title, 15, 78)
  g.globalAlpha = 0.5
  g.font = `400 6.8px ${inks.font}`
  if (subtitle) g.fillText(subtitle, 15, 88)
  g.restore()
  return canvas
}

/* ----------------------------------------------------------------- folding */

/**
 * Where every point of the sheet is for one moment of the fold, 0 shut and 1 open. A flap does not
 * turn like a door: the bend runs from the crease to the free edge, as cloth does.
 */
function pose(out: Float32Array, head: number) {
  const up = 1 - part(head, 0, 0.44)
  const right = 1 - part(head, 0.3, 0.76)
  const left = 1 - part(head, 0.54, 1)
  const lag = 0.62
  const angle = (amount: number, s: number, radius: number, skew: number) => {
    const p = ease(clamp(amount * (1 + lag + 0.08) - lag * (1 - s) - skew, 0, 1))
    return Math.PI * p * smooth(clamp((s * 120) / (Math.PI * radius * 1.4), 0, 1))
  }
  const shiftX = (COL / 2) * (ease(right) - ease(left))
  const shiftY = -(H / 2 - FOLD / 2) * ease(up)
  // Across first: one row of the sheet, then all of them hang from the bend that runs down.
  const px = new Float32Array(COUNT)
  const pz = new Float32Array(COUNT)
  const a = Math.round(COL / STEP)
  for (let j = 0; j < NY; j++) {
    const v = j / (NY - 1)
    for (const dir of [1, -1]) {
      const amount = dir > 0 ? right : left
      const gap = dir > 0 ? GAP * 2 : GAP
      let x = (dir * COL) / 2
      let z = 0
      for (let i = 0; i <= a; i++) {
        const col = dir > 0 ? a * 2 + i : a - i
        const n = j * NX + col
        px[n] = x
        pz[n] = z
        const phi = angle(amount, (i + 0.5) / a, gap / 2, (dir > 0 ? v : 1 - v) * 0.08 * (amount > 0 && amount < 1 ? 1 : 0))
        x += dir * Math.cos(phi) * STEP
        z += Math.sin(phi) * STEP
      }
    }
    for (let i = a; i <= a * 2; i++) {
      px[j * NX + i] = -W / 2 + i * STEP
      pz[j * NX + i] = 0
    }
    // The bend of a shut flap is thinner than a cell of the grid: press the flap to its height.
    for (let i = 0; i < NX; i++) {
      const n = j * NX + i
      const s = i < a ? a - i : i > a * 2 ? i - a * 2 : 0
      if (!s) continue
      const flat = i < a ? ease(left) : ease(right)
      const height = (i < a ? GAP : GAP * 2) * smooth(clamp(s / 2, 0, 1))
      const k = part(flat, 0.86, 1)
      pz[n] += (height - pz[n]) * k
      const inside = i < a ? -COL / 2 + s * STEP : COL / 2 - s * STEP
      px[n] += (inside - px[n]) * k
    }
  }
  // Then up: walk down the middle line, and hang each point off it by its height.
  const crease = H / 2 - FOLD
  for (let i = 0; i < NX; i++) {
    let y = crease
    let z = 0
    let s = 0
    for (let j = 0; j < NY; j++) {
      const n = j * NX + i
      const flat = H / 2 - j * STEP
      if (flat >= crease) {
        out[n * 3] = px[n] + shiftX
        out[n * 3 + 1] = flat + shiftY
        out[n * 3 + 2] = pz[n]
        continue
      }
      const long = H - FOLD
      const reach = crease - flat
      // Fine steps, since the bend is much smaller than a cell.
      let phi = 0
      while (s < reach - 1e-4) {
        const ds = Math.min(0.5, reach - s)
        phi = angle(up, (s + ds / 2) / long, TURN * (long / 120), (px[n] / COL + 0.5) * 0.06 * (up > 0 && up < 1 ? 1 : 0))
        y -= Math.cos(phi) * ds
        z += Math.sin(phi) * ds
        s += ds
      }
      out[n * 3] = px[n] + shiftX
      out[n * 3 + 1] = y + shiftY + Math.sin(phi) * pz[n]
      out[n * 3 + 2] = z + Math.cos(phi) * pz[n]
    }
  }
}

/* ------------------------------------------------------------------- cloth */

type Link = { a: Uint16Array; b: Uint16Array; rest: Float32Array; soft: Float32Array }

function weave(): Link {
  const list: [number, number, number, number][] = []
  const add = (i: number, j: number, di: number, dj: number, soft: number) => {
    const x = i + di
    const y = j + dj
    if (x < 0 || x >= NX || y >= NY) return
    list.push([j * NX + i, y * NX + x, Math.hypot(di, dj) * STEP, soft])
  }
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      add(i, j, 1, 0, 0.5)
      add(i, j, 0, 1, 0.5)
      add(i, j, 1, 1, 0.34)
      add(i, j, -1, 1, 0.34)
      add(i, j, 3, 0, 0.1)
      add(i, j, 0, 3, 0.1)
    }
  // Stretch first, bend last.
  list.sort((p, q) => q[3] - p[3])
  return {
    a: Uint16Array.from(list, (l) => l[0]),
    b: Uint16Array.from(list, (l) => l[1]),
    rest: Float32Array.from(list, (l) => l[2]),
    soft: Float32Array.from(list, (l) => l[3]),
  }
}

type Hold = { n: number; dx: number; dy: number; x: number; y: number; z: number }

type Stage = {
  /** Paints the two sides again. */
  print: (inks: Inks, what: Print) => void
  resize: (ratio: number) => void
  wake: () => void
  dispose: () => void
  /** Hand of the user. */
  hold: Hold | null
  /** Push of a passing pointer. */
  push: (x: number, y: number, dx: number, dy: number) => void
  /** Moment of the fold and where it is going. `byHand` stops it from running. */
  head: number
  goal: number
  byHand: boolean
  /** Called with every new frame. */
  onFrame: (points: Float32Array, head: number, facing: (n: number) => number) => void
  snap: boolean
}

function buildStage(host: HTMLElement, open: boolean, dark: boolean): Stage | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    return null
  }
  const width = W + ROOM * 2
  const height = H + ROOM * 2
  const canvas = renderer.domElement
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" })
  host.append(canvas)
  // three rebuilds its own state when the browser gives the context back; only a new frame is needed.
  canvas.addEventListener("webglcontextrestored", () => stage.wake())
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera((Math.atan(height / 2 / EYE) * 360) / Math.PI, width / height, 300, 2200)
  camera.position.z = EYE

  // Light from the top left. Together they leave a flat sheet exactly its own colour.
  const sun = new THREE.DirectionalLight("#fff", SUN)
  sun.position.set(-260, 330, 520)
  const level = sun.position.z / sun.position.length()
  const sky = new THREE.AmbientLight("#fff", Math.PI - SUN * level)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 200, far: 1100 })
  sun.shadow.radius = 6
  sun.shadow.intensity = 0.62
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.6
  scene.add(sun, sky)

  const geometry = new THREE.BufferGeometry()
  const points = new Float32Array(COUNT * 3)
  const normals = new Float32Array(COUNT * 3)
  const uv = new Float32Array(COUNT * 2)
  const index: number[] = []
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const n = j * NX + i
      uv[n * 2] = i / (NX - 1)
      uv[n * 2 + 1] = 1 - j / (NY - 1)
      if (i < NX - 1 && j < NY - 1) index.push(n, n + NX, n + 1, n + 1, n + NX, n + NX + 1)
    }
  geometry.setIndex(index)
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  const sides = [THREE.FrontSide, THREE.BackSide].map((side) => {
    const material = new THREE.MeshLambertMaterial({ side, alphaToCoverage: true, transparent: false })
    // Fabric catches a little light where it bends away.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float bent = 1.0 - abs(normal.z);
         float toLight = dot(normal, normalize(vec3(-0.40, 0.51, 0.76))) - 0.76;
         outgoingLight += vec3(0.2) * max(toLight, 0.0) * smoothstep(0.0, 0.12, bent);
         #include <opaque_fragment>`,
      )
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.castShadow = side === THREE.FrontSide
    mesh.receiveShadow = true
    scene.add(mesh)
    return material
  })
  sides[0].shadowSide = THREE.DoubleSide
  const table = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: dark ? 0.5 : 0.2 }))
  table.position.z = -5
  table.receiveShadow = true
  scene.add(table)

  // The cloth: every point is pulled to its place in the fold, and holds on to its neighbours.
  const goal = new Float32Array(COUNT * 3)
  const old = new Float32Array(COUNT * 3)
  const link = weave()
  const rim = new Float32Array(COUNT) // 1 at the edge of the sheet, 0 well inside
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) rim[j * NX + i] = 1 - smooth(clamp((Math.min(i, j, NX - 1 - i, NY - 1 - j) * STEP) / 60, 0, 1))
  let loose = 0 // how free the sheet is: 1 in the hand, back to 0 once let go
  let stir = 0 // left over from a pointer that brushed past: the sheet settles slower
  let last = 0
  let frame = 0
  let dead = false
  let quiet = 0
  let posed = -1
  let mark = { x: 0, y: 0 } // where the hand first took the sheet

  const normalise = () => {
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const n = (j * NX + i) * 3
        const l = i ? n - 3 : n
        const r = i < NX - 1 ? n + 3 : n
        const u = j ? n - NX * 3 : n
        const d = j < NY - 1 ? n + NX * 3 : n
        const ax = points[r] - points[l], ay = points[r + 1] - points[l + 1], az = points[r + 2] - points[l + 2]
        const bx = points[u] - points[d], by = points[u + 1] - points[d + 1], bz = points[u + 2] - points[d + 2]
        const nx = ay * bz - az * by
        const ny = az * bx - ax * bz
        const nz = ax * by - ay * bx
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
        normals[n] = nx / len
        normals[n + 1] = ny / len
        normals[n + 2] = nz / len
      }
  }

  const settle = () => {
    points.set(goal)
    old.set(goal)
  }

  const step = (moving: boolean) => {
    const { hold } = stage
    if (hold) {
      if (!loose) mark = { x: goal[hold.n * 3], y: goal[hold.n * 3 + 1] }
      loose = 1
    } else loose = Math.max(0, loose - 1 / 75)
    stir = hold ? 0 : Math.max(0, stir - 1 / 130)
    // Three layers deep it must hold its shape; a single flap may lag and wave.
    const deep = stage.head < 0.5
    const firm = moving ? (deep ? 0.8 : 0.34) : 0.075 - 0.061 * stir
    const drag = moving ? (deep ? 0.25 : 0.8) : hold ? 0.86 : 0.93 + 0.03 * stir
    for (let n = 0; n < COUNT; n++) {
      const k = n * 3
      let pull = firm
      if (loose && !moving) {
        // Around the hand the sheet is free; far from it, its weight keeps it down.
        const away = Math.hypot(goal[k] - mark.x, goal[k + 1] - mark.y)
        const far = smooth(clamp((away - 60) / 190, 0, 1))
        pull = (firm + 0.1) * far * loose + firm * (1 - loose) ** 2
        // The sheet is pulled towards the hand, so it gathers in folds that run away from it.
        if (hold) {
          const tug = Math.min(1, Math.hypot(hold.dx, hold.dy) / 90)
          const turn = Math.atan2(goal[k + 1] - mark.y, goal[k] - mark.x)
          points[k + 2] += tug * 0.62 * Math.exp(-(((away - 165) / 60) ** 2)) * (1 + Math.sin(turn * 9 + away * 0.03))
        }
      }
      for (let c = 0; c < 3; c++) {
        const p = points[k + c]
        const speed = (p - old[k + c]) * drag
        old[k + c] = p
        points[k + c] = p + speed + (goal[k + c] - p) * pull
      }
    }
    const grip = (strength: number) => {
      if (!hold) return
      const gx = hold.n % NX
      const gy = (hold.n - gx) / NX
      for (let j = Math.max(0, gy - 2); j <= Math.min(NY - 1, gy + 2); j++)
        for (let i = Math.max(0, gx - 2); i <= Math.min(NX - 1, gx + 2); i++) {
          const w = strength * Math.exp(-((i - gx) ** 2 + (j - gy) ** 2) / 2.2)
          const k = (j * NX + i) * 3
          const h = hold.n * 3
          points[k] += (hold.x + (goal[k] - goal[h]) * 0.8 - points[k]) * w
          points[k + 1] += (hold.y + (goal[k + 1] - goal[h + 1]) * 0.8 - points[k + 1]) * w
          points[k + 2] += (hold.z - points[k + 2]) * w
        }
    }
    const shut = stage.head < 1
    for (let round = 0; round < (moving ? 3 : 7); round++) {
      grip(0.7)
      for (let l = 0; l < link.a.length; l++) {
        const a = link.a[l] * 3
        const b = link.b[l] * 3
        const dx = points[b] - points[a]
        const dy = points[b + 1] - points[a + 1]
        const dz = points[b + 2] - points[a + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        let soft = link.soft[l]
        if (soft < 0.2 && (shut || d > link.rest[l])) continue // the long links only resist bending
        if (moving) soft *= 0.5
        const f = (soft * (d - link.rest[l])) / d
        points[a] += dx * f
        points[a + 1] += dy * f
        points[a + 2] += dz * f
        points[b] -= dx * f
        points[b + 1] -= dy * f
        points[b + 2] -= dz * f
      }
      // The table, and the part of the sheet that lies under a turned corner.
      if (!shut)
        for (let k = 0; k < points.length; k += 3) {
          const away = Math.hypot(points[k] - goal[k], points[k + 1] - goal[k + 1])
          const floor = Math.min(7, Math.max(0, away - 9) * 0.35)
          if (points[k + 2] < floor) points[k + 2] = floor
        }
    }
  }

  const tick = (now: number) => {
    frame = 0
    if (dead) return
    const dt = last ? Math.min(0.05, Math.max(0, now - last) / 1000) : 1 / 60
    last = now
    if (stage.snap) stage.head = stage.goal
    else if (!stage.byHand && stage.head !== stage.goal) {
      const way = Math.sign(stage.goal - stage.head)
      stage.head = clamp(stage.head + (way * dt) / (way > 0 ? OPEN_TIME : FOLD_TIME), way > 0 ? 0 : stage.goal, way > 0 ? stage.goal : 1)
    }
    const moving = stage.head !== posed
    if (moving) {
      pose(goal, stage.head)
      posed = stage.head
      quiet = 0
      if (last === 0 || stage.snap) settle()
    }
    // Two small steps a frame, however fast the screen is.
    const folding = stage.head < 1
    const steps = Math.max(1, Math.min(3, Math.round(dt * 120)))
    for (let i = 0; i < steps; i++) step(folding)
    let energy = 0
    for (let k = 0; k < points.length; k++) energy = Math.max(energy, Math.abs(points[k] - goal[k]))
    quiet = energy < (folding ? 0.5 : 0.12) && !stage.hold ? quiet + 1 : 0
    if (quiet > 8) settle()
    normalise()
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.normal.needsUpdate = true
    renderer.render(scene, camera)
    stage.onFrame(points, stage.head, (n) => normals[n * 3 + 2])
    if (quiet <= 8 || (stage.head !== stage.goal && !stage.byHand)) frame = requestAnimationFrame(tick)
    else last = 0
  }

  const stage: Stage = {
    hold: null,
    head: open ? 1 : 0,
    goal: open ? 1 : 0,
    byHand: false,
    snap: false,
    onFrame: () => {},
    print(inks, what) {
      const ratio = clamp(renderer.getPixelRatio() * 1.6, 2, 4)
      ;[printFront, printBack].forEach((paint, i) => {
        const texture = new THREE.CanvasTexture(paint(ratio, inks, what))
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 8
        sides[i].map?.dispose()
        sides[i].map = texture
        sides[i].needsUpdate = true
      })
      stage.wake()
    },
    resize(ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
    },
    push(x, y, dx, dy) {
      if (stage.head < 1 || stage.hold) return
      const speed = Math.min(26, Math.hypot(dx, dy))
      if (speed < 0.4) return
      for (let n = 0; n < COUNT; n++) {
        const k = n * 3
        const away = (points[k] - x) ** 2 + (points[k + 1] - y) ** 2
        if (away > 9000) continue
        const f = Math.exp(-away / 1500) * (0.12 + rim[n] * 0.88)
        old[k] -= dx * f * 0.22
        old[k + 1] -= dy * f * 0.22
        old[k + 2] -= speed * f * 0.34
      }
      stir = 1
      stage.wake()
    },
    wake() {
      quiet = 0
      if (!frame && !dead) frame = requestAnimationFrame(tick)
    },
    dispose() {
      dead = true
      cancelAnimationFrame(frame)
      for (const m of sides) {
        m.map?.dispose()
        m.dispose()
      }
      geometry.dispose()
      table.geometry.dispose()
      table.material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
  pose(goal, stage.head)
  posed = stage.head
  settle()
  return stage
}

/* --------------------------------------------------------------- component */

const DARK = { paper: "#262626", ink: "#ffffff" }
const LIGHT = { paper: "#f4f3f0", ink: "#1c1c1e" }

/**
 * A small folded map on cloth. Press it, or pull it open by hand, and it unfolds flap by flap.
 * The open sheet ripples where the pointer brushes it, a corner can be picked up and folded over,
 * and pressing a place moves the pin there.
 */
export function FoldingMap({
  title,
  subtitle,
  map,
  places,
  route,
  back,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  selected: chosen,
  onSelectedChange,
  ripple = 1,
  paperColor,
  inkColor,
  routeColor,
  foldLabel = "Fold",
  className,
}: FoldingMapProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultOpen)
  const open = controlled ?? own
  const [ownPlace, setOwnPlace] = useState(route?.[0] ?? places[0]?.id)
  const selected = chosen ?? ownPlace
  const [card, setCard] = useState(false)
  const [flat, setFlat] = useState(open) // unfolding is over
  const [plain, setPlain] = useState(false) // no WebGL: a still print

  const rootRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const plainRef = useRef<HTMLCanvasElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const hand = useRef<{ id: number; x: number; y: number; head: number; moved: boolean } | null>(null)
  const before = useRef<{ x: number; y: number } | null>(null)
  const first = useRef(open)

  const place = places.find((p) => p.id === selected)
  const placeRef = useRef(place)
  useEffect(() => {
    placeRef.current = place
    stage.current?.wake()
  }, [place])
  const print = useMemo(() => ({ title, subtitle, map, places, route, back }), [title, subtitle, map, places, route, back])

  // Build the scene once.
  useEffect(() => {
    const host = hostRef.current
    const root = rootRef.current
    if (!host || !root) return
    const made = buildStage(host, first.current, !!root.closest(".dark"))
    stage.current = made
    if (!made) {
      setPlain(true)
      return
    }
    const fit = () => {
      const scale = root.offsetWidth ? root.getBoundingClientRect().width / root.offsetWidth : 1
      made.resize(clamp(devicePixelRatio * scale, 1, 3))
      made.wake()
    }
    fit()
    const sizes = new ResizeObserver(fit)
    sizes.observe(root)
    let shown = false
    made.onFrame = (points, head, facing) => {
      setFlat(head >= 1)
      const pin = pinRef.current
      const at = placeRef.current
      if (!pin || !at) return
      // The pin rides on the cloth: read its spot from the four points around it.
      const u = clamp(at.x / STEP, 0, NX - 1.001)
      const v = clamp(at.y / STEP, 0, NY - 1.001)
      const n = Math.floor(v) * NX + Math.floor(u)
      const fu = u % 1
      const fv = v % 1
      const mix = (c: number) =>
        (points[n * 3 + c] * (1 - fu) + points[(n + 1) * 3 + c] * fu) * (1 - fv) + (points[(n + NX) * 3 + c] * (1 - fu) + points[(n + NX + 1) * 3 + c] * fu) * fv
      const near = EYE / (EYE - mix(2))
      pin.style.transform = `translate(${(W / 2 + mix(0) * near).toFixed(2)}px, ${(H / 2 - mix(1) * near).toFixed(2)}px)`
      const now = head > 0.93 && facing(n) > 0.35
      if (now !== shown) {
        shown = now
        pin.dataset.shown = `${now}`
      }
    }
    return () => {
      sizes.disconnect()
      made.dispose()
      stage.current = null
    }
  }, [])

  // Print it, and print it again when the theme or a colour changes.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let gone = false
    const paint = () => {
      if (gone) return
      const base = root.closest(".dark") ? DARK : LIGHT
      const ink = inkColor ?? base.ink
      const inks = { paper: paperColor ?? base.paper, ink, route: routeColor ?? ink, font: getComputedStyle(root).fontFamily }
      root.style.setProperty("--ink", ink)
      root.style.setProperty("--pin", inks.route)
      root.style.setProperty("--paper", inks.paper)
      if (stage.current) return stage.current.print(inks, print)
      const canvas = plainRef.current
      const g = canvas?.getContext("2d")
      if (!canvas || !g) return
      g.clearRect(0, 0, canvas.width, canvas.height)
      if (open) g.drawImage(printFront(2, inks, print), 0, 0)
      else {
        g.setTransform(1, 0, 0, -1, 0, H + (H - FOLD) + (H - (H - FOLD)))
        g.drawImage(printBack(2, inks, print), COL * 2, FOLD * 2, COL * 2, (H - FOLD) * 2, COL * 2, 134, COL * 2, (H - FOLD) * 2)
        g.setTransform(1, 0, 0, 1, 0, 0)
      }
    }
    paint()
    document.fonts?.ready.then(paint)
    const theme = new MutationObserver(paint)
    for (let el: HTMLElement | null = root; el; el = el.parentElement) theme.observe(el, { attributes: true, attributeFilter: ["class"] })
    return () => {
      gone = true
      theme.disconnect()
    }
  }, [print, paperColor, inkColor, routeColor, plain, open])

  useEffect(() => {
    const s = stage.current
    if (!open) setCard(false)
    if (!s) return
    s.goal = open ? 1 : 0
    s.hold = null
    s.snap = reduce
    s.wake()
  }, [open, reduce])

  const change = (next: boolean) => {
    if (controlled === undefined) setOwn(next)
    onOpenChange?.(next)
  }
  const pick = (id: string) => {
    if (chosen === undefined) setOwnPlace(id)
    setCard((c) => (id === selected ? !c : true))
    onSelectedChange?.(id)
  }

  /** Pointer to the sheet's own px, from its middle, y up. */
  const local = (e: PointerEvent) => {
    const box = rootRef.current!.getBoundingClientRect()
    const k = box.width / W
    return { x: (e.clientX - box.left) / k - W / 2, y: H / 2 - (e.clientY - box.top) / k }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current
    if (e.button !== 0 || hand.current) return
    const p = local(e)
    hand.current = { id: e.pointerId, x: p.x, y: p.y, head: s?.head ?? 0, moved: false }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // a scripted event has no pointer to capture
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current
    const p = local(e)
    const h = hand.current
    const was = before.current
    before.current = p
    if (!s) return
    if (!h || h.id !== e.pointerId) {
      if (was && !reduce && e.pointerType !== "touch") s.push(p.x, p.y, clamp((p.x - was.x) * ripple, -30, 30), clamp((p.y - was.y) * ripple, -30, 30))
      return
    }
    const dx = p.x - h.x
    const dy = p.y - h.y
    if (!h.moved && Math.hypot(dx, dy) < 4) return
    h.moved = true
    if (h.head >= 1 && open) {
      // Take the sheet by the nearest point.
      const n = s.hold?.n ?? Math.round((clamp(H / 2 - h.y, 0, H) / STEP)) * NX + Math.round(clamp(h.x + W / 2, 0, W) / STEP)
      s.hold = { n, dx, dy, x: clamp(h.x, -W / 2, W / 2) + dx, y: clamp(h.y, -H / 2, H / 2) + dy, z: Math.min(42, 8 + Math.hypot(dx, dy) * 0.4) }
      setCard(false)
    } else {
      // Pull the folded map open: any way but up counts, down and outwards most.
      s.byHand = true
      const by = Math.max(Math.abs(dx), -dy) / PULL
      s.head = clamp(open ? h.head - by : h.head + by, 0.001, 0.999)
    }
    s.wake()
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current
    const s = stage.current
    if (!h || h.id !== e.pointerId) return
    hand.current = null
    if (s) {
      s.hold = null
      const pulled = s.byHand
      s.byHand = false
      s.wake()
      if (pulled) {
        const next = s.head > (open ? 0.7 : 0.3)
        s.goal = next ? 1 : 0
        if (next !== open) change(next)
        return
      }
    }
    if (h.moved || e.type === "pointercancel") return
    if (!open) {
      if (Math.abs(h.x) < COL / 2 + 10 && Math.abs(h.y) < FOLD / 2 + 10) change(true)
      return
    }
    // A press on a place, or on its name.
    let best: MapPlace | null = null
    let least = 15
    for (const q of places) {
      const along = (h.x + W / 2 - q.x) * (q.side === "left" ? -1 : 1)
      const d = Math.hypot(along > 0 ? Math.max(0, along - 34) : along, H / 2 - h.y - q.y)
      if (d < least) {
        least = d
        best = q
      }
    }
    if (best) pick(best.id)
    else setCard(false)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) change(false)
  }

  const under = !!place && place.y < 96 // no room for the card above the pin

  return (
    <div ref={rootRef} className={cn("relative select-none", className)} style={{ width: W, height: H }} onKeyDown={keys}>
      <div ref={hostRef} aria-hidden className={cn("pointer-events-none absolute max-w-none", plain && "hidden")} style={{ left: -ROOM, top: -ROOM, width: W + ROOM * 2, height: H + ROOM * 2 }} />
      {plain && <canvas ref={plainRef} aria-hidden width={W * 2} height={H * 2} className="pointer-events-none absolute inset-0 size-full" />}

      {/* Takes the hand. While shut only the folded map itself is there. */}
      <div
        className={cn("absolute touch-none", open ? "-inset-2 cursor-grab active:cursor-grabbing" : "cursor-pointer")}
        style={open ? undefined : { left: COL - 8, width: COL + 16, top: (H - FOLD) / 2 - 8, height: FOLD + 16 }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => (before.current = null)}
      />
      {!open && (
        <button
          type="button"
          aria-expanded={false}
          aria-label={`Unfold the map of ${title}`}
          className="pointer-events-none absolute rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
          style={{ left: COL, width: COL, top: (H - FOLD) / 2, height: FOLD }}
          onClick={() => change(true)}
        />
      )}

      {/* The pin and its card ride on the cloth. */}
      <div ref={pinRef} data-shown={plain && open} className="group/pin pointer-events-none absolute top-0 left-0 z-10" style={plain && place ? { left: place.x, top: place.y } : undefined}>
        {place && (
          <motion.div key={place.id} className="absolute" initial={reduce ? false : { y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 520, damping: 20 }}>
            <svg aria-hidden viewBox="0 0 16 21" className="absolute -top-[20px] -left-[7.5px] h-[20px] w-[15px] origin-bottom translate-y-[-14px] scale-60 opacity-0 transition-[translate,scale,opacity] duration-300 ease-[cubic-bezier(.3,1.7,.5,1)] [filter:drop-shadow(0_1.5px_1.5px_rgb(0_0_0/0.35))] group-data-[shown=true]/pin:translate-y-0 group-data-[shown=true]/pin:scale-100 group-data-[shown=true]/pin:opacity-100">
              <path fillRule="evenodd" d="M8 .5a7.4 7.4 0 0 0-7.4 7.4c0 5 5 7.6 7.4 12.6 2.4-5 7.4-7.6 7.4-12.6A7.4 7.4 0 0 0 8 .5Zm0 4.9a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2Z" style={{ fill: "var(--pin)", stroke: "var(--paper)", strokeWidth: 0.8 }} />
            </svg>
          </motion.div>
        )}
        <AnimatePresence>
          {card && open && (flat || plain) && place && (
            <motion.div
              key={place.id}
              role="status"
              className="absolute w-[150px] rounded-xl px-3 py-2.5 text-left shadow-[0_8px_24px_rgb(0_0_0/0.28)]"
              style={{
                left: clamp(-75, 8 - place.x, W - 158 - place.x),
                ...(under ? { top: 9 } : { bottom: 26 }),
                originY: under ? 0 : 1,
                color: "var(--ink)",
                backgroundColor: "color-mix(in oklab, var(--paper) 90%, var(--ink))",
              }}
              initial={{ opacity: 0, scale: 0.8, y: under ? -8 : 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 480, damping: 30 }}
            >
              <div className="text-[12px] leading-tight font-semibold tracking-[-0.01em]">{place.name}</div>
              {place.detail && <div className="mt-0.5 text-[10px] leading-tight opacity-55">{place.detail}</div>}
              {place.note && <div className="mt-1.5 text-[10.5px] leading-snug opacity-85">{place.note}</div>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {open && (
        <>
          {places.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={p.name}
              aria-pressed={p.id === selected}
              className="pointer-events-none absolute size-5 -translate-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-foreground"
              style={{ left: p.x, top: p.y }}
              onClick={() => pick(p.id)}
            />
          ))}
          <motion.button
            type="button"
            className="absolute -top-9 right-0 flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-muted px-3 text-[12px] font-medium text-foreground/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            onClick={() => change(false)}
          >
            <Minimize2 aria-hidden className="size-3" />
            {foldLabel}
          </motion.button>
        </>
      )}
    </div>
  )
}
