"use client"

// Rebuilt from the theater seat preview by Charles Postiaux (https://x.com/PostiauxCharles/status/2124825172138184760).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { Accessibility, Box, LayoutGrid, Minus, Plus } from "lucide-react"
import { useReducedMotion } from "motion/react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type TheaterHall = {
  name: string
  /** The floor plan, front row first. "o" seat, "." nothing, "w" wheelchair space, "c" companion seat. */
  map: string[]
  /** Side where seat 1 is, looking at the screen. */
  first?: "left" | "right"
  /** Rows of chairs, or sofas for two with a table and a lamp between them. */
  seating?: "chairs" | "sofas"
  /** Width and height of the screen, in metres. */
  screen?: [number, number]
  /** Rows where people come in, and on which side. */
  door?: { side: "left" | "right"; from: string; to: string }
  /** Sold seats, like "E5". In the room, people sit in them. */
  taken?: string[]
  /** Price of one seat. */
  price?: number
  seatColor?: string
  wallColor?: string
  floorColor?: string
  lightColor?: string
}

export type TheaterSeatsProps = {
  /** What is on. Also written on the screen. */
  title: string
  subtitle?: string
  /** Picture on the screen. */
  screen?: string
  /** One hall, or several to switch between. */
  halls?: TheaterHall[]
  /** Which hall to start in. */
  defaultHall?: number
  onHallChange?: (index: number) => void
  currency?: string
  maxTickets?: number
  /** Seats to start with, side by side in one row. */
  defaultSeats?: string[]
  /** Called with the new seats. */
  onChange?: (seats: string[]) => void
  onBook?: (seats: string[], total: number, hall: TheaterHall) => void
  /** Show the room. Leave out to let the button decide. */
  inside?: boolean
  onInsideChange?: (inside: boolean) => void
  /** Your seats, on the map and in the room. */
  accentColor?: string
  /** These four replace the hall's own colours. */
  seatColor?: string
  wallColor?: string
  floorColor?: string
  lightColor?: string
  className?: string
}

const PLAIN: TheaterHall = { name: "Hall 1", map: Array.from({ length: 8 }, () => "oooooo..oooooo"), first: "left" }
// Metres: seat pitch, row pitch, rise per row, eye height, screen to first row
const SIZES = {
  chairs: { unit: 0.6, row: 1.15, rise: 0.4, eye: 1.22, front: 6.4 },
  sofas: { unit: 0.96, row: 2.05, rise: 0.44, eye: 1.16, front: 5.2 },
}
const LOOKS = {
  chairs: { seat: "#24232a", wall: "#8a4537", floor: "#a3263d", light: "#ffe9d2" },
  sofas: { seat: "#3a2a22", wall: "#b06a30", floor: "#3b2720", light: "#ffc27a" },
}

type Seat = { row: number; col: number; number: number; kind: string; x: number; y: number; z: number; pair: number }
type Spot = { row: number; start: number }
const letter = (row: number) => String.fromCharCode(65 + row)
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Everything the map and the room both need to know about a hall. */
function survey(hall: TheaterHall) {
  const seating = hall.seating ?? "chairs"
  const size = SIZES[seating]
  const cols = Math.max(...hall.map.map((r) => r.length))
  const rows = hall.map.length
  const seats: Seat[] = []
  const at = new Map<string, Seat>()
  hall.map.forEach((line, row) => {
    const total = line.replace(/\./g, "").length
    let nth = 0
    let run = 0
    for (let col = 0; col < line.length; col++) {
      if (line[col] === ".") {
        run = 0
        continue
      }
      const pair = run++ % 2
      const number = hall.first === "left" ? ++nth : total - nth++
      // The two seats of a sofa sit closer together and leave room for the table.
      const near = seating === "sofas" ? (pair ? -0.1 : 0.1) : 0
      const seat = { row, col, number, kind: line[col], pair, x: (col - (cols - 1) / 2) * size.unit + near, y: row * size.rise, z: size.front + row * size.row }
      seats.push(seat)
      at.set(`${row}:${col}`, seat)
    }
  })
  const screen = hall.screen ?? [cols * size.unit * 0.86, (cols * size.unit * 0.86) / 1.9]
  return {
    ...size,
    seating,
    cols,
    rows,
    seats,
    at,
    screen,
    width: Math.max(cols * size.unit + 2.4, screen[0] + 1.4),
    height: Math.max(rows * size.rise + 4.6, screen[1] + 2.4),
    depth: size.front + rows * size.row + 1.2,
    middle: 1.2 + screen[1] / 2,
  }
}
type Survey = ReturnType<typeof survey>

/** The middle of the seats you hold, at eye height. */
function eyeAt(h: Survey, spot: Spot, count: number) {
  const [a, b] = [h.at.get(`${spot.row}:${spot.start}`), h.at.get(`${spot.row}:${spot.start + count - 1}`)]
  return new THREE.Vector3(((a?.x ?? 0) + (b?.x ?? 0)) / 2, spot.row * h.rise + h.eye, h.front + spot.row * h.row)
}

const sheet = (w: number, h: number) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) })
  return [canvas, canvas.getContext("2d")!] as const
}

function paintScreen(title: string, image: HTMLImageElement | null, ratio: number) {
  const [w, h] = [1408, Math.round(1408 / ratio)]
  const [canvas, g] = sheet(w, h)
  if (image) {
    const k = Math.max(w / image.naturalWidth, h / image.naturalHeight)
    g.drawImage(image, (w - image.naturalWidth * k) / 2, (h - image.naturalHeight * k) / 2, image.naturalWidth * k, image.naturalHeight * k)
  } else {
    const sky = g.createLinearGradient(0, 0, w, h)
    sky.addColorStop(0, "hsl(222 45% 22%)")
    sky.addColorStop(0.6, "hsl(268 38% 38%)")
    sky.addColorStop(1, "hsl(18 70% 58%)")
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
  }
  // The colour the screen throws into the room, before the title goes on.
  const [, one] = sheet(1, 1)
  one.drawImage(canvas, 0, 0, 1, 1)
  const [r, gr, b] = one.getImageData(0, 0, 1, 1).data
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillStyle = "white"
  g.shadowColor = "rgb(0 0 0 / .45)"
  g.shadowBlur = 40
  let size = 128
  do g.font = `600 ${(size -= 4)}px ${getComputedStyle(document.body).fontFamily}`
  while (g.measureText(title).width > w * 0.7 && size > 40)
  g.fillText(title, w / 2, h / 2)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map, glow: new THREE.Color().setRGB(r / 255, gr / 255, b / 255, THREE.SRGBColorSpace) }
}

type Look = { seat: string; wall: string; floor: string; light: string; accent: string }

/** A side wall with its lamps and the light they throw, front at the left. All of it is paint. */
function paintWall(h: Survey, look: Look) {
  const px = 2048 / h.depth
  const [canvas, g] = sheet(2048, h.height * px)
  const { width: w, height: t } = canvas
  const css = (color: string, k: number) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`
  const sofas = h.seating === "sofas"
  if (sofas) {
    // Heavy curtain: every fold goes from dark to light and back.
    for (let x = 0, i = 0; x < w; i++) {
      const fold = px * (0.34 + 0.12 * Math.sin(i * 2.4))
      const shade = g.createLinearGradient(x, 0, x + fold, 0)
      for (const [at, k] of [[0, 0.16], [0.35, 0.75], [0.55, 1], [0.8, 0.5], [1, 0.16]]) shade.addColorStop(at, css(look.wall, k))
      g.fillStyle = shade
      g.fillRect(x, 0, fold + 1, t)
      x += fold
    }
  } else {
    // Narrow battens with a dark groove between them
    g.fillStyle = css(look.wall, 0.12)
    g.fillRect(0, 0, w, t)
    for (let x = 0, i = 0; x < w; x += px * 0.2, i++) {
      g.fillStyle = css(look.wall, i % 2 ? 0.85 : 0.5)
      g.fillRect(x, 0, px * 0.13, t)
    }
  }
  const floorAt = (m: number) => Math.max(0, (m - h.front) / h.row) * h.rise
  // Darkness, with holes where the lamps are
  const [dim, d] = sheet(w, t)
  d.fillStyle = "rgb(0 0 0 / .8)"
  d.fillRect(0, 0, w, t)
  d.globalCompositeOperation = "destination-out"
  const lamps = Array.from({ length: 5 }, (_, i) => {
    const m = h.depth * (0.13 + i * 0.18)
    return [m * px, t - Math.min(h.height - 1.6, floorAt(m) * (sofas ? 0.75 : 0.35) + (sofas ? 3.1 : h.height * 0.5)) * px] as const
  })
  for (const [x, y] of lamps) {
    d.save()
    d.translate(x, y)
    d.scale(1, sofas ? 1.5 : 1.9)
    const pool = d.createRadialGradient(0, 0, 0, 0, 0, px * 2.6)
    for (const [at, a] of [[0, 1], [0.22, 0.74], [0.55, 0.3], [1, 0]]) pool.addColorStop(at, `rgb(0 0 0 / ${a})`)
    d.fillStyle = pool
    d.fillRect(-px * 3, -px * 3, px * 6, px * 6)
    d.restore()
  }
  g.drawImage(dim, 0, 0)
  // The plain lower wall climbs with the rows and carries the handrail.
  const climb = (up: number) => {
    g.beginPath()
    g.moveTo(0, t - up * px)
    g.lineTo(h.front * px, t - up * px)
    g.lineTo(w, t - (floorAt(h.depth) + up) * px)
  }
  climb(1.55)
  g.lineTo(w, t)
  g.lineTo(0, t)
  g.fillStyle = css(sofas ? look.floor : look.seat, 0.3)
  g.fill()
  climb(1)
  g.strokeStyle = css(look.light, 0.16)
  g.lineWidth = px * 0.05
  g.stroke()
  g.fillStyle = look.light
  g.shadowColor = look.light
  for (const blur of [90, 36, 10]) {
    g.shadowBlur = blur
    for (const [x, y] of lamps) {
      g.beginPath()
      if (sofas) g.roundRect(x - px * 0.15, y - px * 0.24, px * 0.3, px * 0.48, px * 0.03)
      else g.ellipse(x, y, px * 0.13, px * 0.55, 0, 0, 7)
      g.fill()
    }
  }
  return { canvas, lamps: lamps.map(([x, y]) => [x / px, (t - y) / px] as const) }
}

function paintCeiling(h: Survey) {
  const px = 1024 / h.depth
  const [canvas, g] = sheet(h.width * px, 1024)
  const { width: w } = canvas
  const shade = g.createLinearGradient(0, 0, w, 0)
  for (const [at, k] of [[0, 46], [0.25, 20], [0.75, 20], [1, 46]]) shade.addColorStop(at, `rgb(${k} ${k * 0.95} ${k * 0.92})`)
  g.fillStyle = shade
  g.fillRect(0, 0, w, 1024)
  g.strokeStyle = "rgb(0 0 0 / .55)"
  g.lineWidth = 2
  for (let i = 0; i < 1024; i += px * 1.2) g.strokeRect(-2, i, w + 4, px * 1.2)
  for (let i = 0; i < w; i += px * 1.2) g.strokeRect(i, -2, px * 1.2, 1028)
  return canvas
}

/** A cushion with softly rounded edges, standing up. */
function pad(w: number, h: number, d: number, r: number) {
  const s = new THREE.Shape()
  const [x, y] = [w / 2 - r, h / 2 - r]
  s.absarc(x, y, r, 0, Math.PI / 2)
  s.absarc(-x, y, r, Math.PI / 2, Math.PI)
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5)
  s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2)
  const bevel = Math.min(0.06, d / 3)
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 4 })
  g.translate(0, 0, -(d - bevel * 2) / 2)
  return g
}

function buildRoom(canvas: HTMLCanvasElement, h: Survey, hall: TheaterHall, look: Look) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  const scene = new THREE.Scene()
  scene.background = new THREE.Color().setRGB(0.004, 0.0035, 0.003)
  const camera = new THREE.PerspectiveCamera(52, 1, 0.08, 200)
  const { width, height, depth } = h
  const sofas = h.seating === "sofas"
  const taken = new Set(hall.taken)
  const things: { dispose: () => void }[] = [renderer]
  const keep = <T extends { dispose: () => void }>(x: T) => (things.push(x), x)
  const tint = (color: string, k: number) => new THREE.Color(color).multiplyScalar(k)
  const cloth = (color: THREE.ColorRepresentation, roughness = 1) => keep(new THREE.MeshStandardMaterial({ color, roughness }))
  const leather = cloth(0xffffff, 0.5)
  const trim = cloth(tint(look.seat, 0.6), 0.6)
  const carpet = cloth(sofas ? tint(look.floor, 0.8) : tint(look.floor, 1).lerp(new THREE.Color(0x6b5f5e), 0.82).multiplyScalar(0.6))
  const steps = cloth(tint(look.floor, 1))
  const people = cloth(0x0b0a0b)
  const black = keep(new THREE.MeshBasicMaterial({ color: 0x040404 }))
  const lit = keep(new THREE.MeshBasicMaterial({ color: look.light }))
  const picture = (source: HTMLCanvasElement) => {
    const map = keep(new THREE.CanvasTexture(source))
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return map
  }
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(keep(geometry), material)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  const place = new THREE.Object3D()
  type Put = [x: number, y: number, z: number, tilt?: number, sy?: number, sz?: number]
  /** The same thing in many places. */
  const many = (geometry: THREE.BufferGeometry, material: THREE.Material, puts: Put[]) => {
    const mesh = keep(new THREE.InstancedMesh(keep(geometry), material, puts.length))
    puts.forEach(([x, y, z, tilt = 0, sy = 1, sz = 1], i) => {
      place.position.set(x, y, z)
      place.rotation.set(tilt, 0, 0)
      place.scale.set(1, sy, sz)
      place.updateMatrix()
      mesh.setMatrixAt(i, place.matrix)
    })
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }

  // Shell
  add(new THREE.BoxGeometry(width, 0.2, h.front), carpet, 0, -0.1, h.front / 2 - h.row / 2)
  for (let r = 0; r < h.rows; r++) add(new THREE.BoxGeometry(width, 0.2 + r * h.rise, h.row + 0.01), carpet, 0, (r * h.rise - 0.2) / 2, h.front + r * h.row)
  add(new THREE.PlaneGeometry(width, height), black, 0, height / 2, -0.5)
  const end = add(new THREE.PlaneGeometry(width, height), carpet, 0, height / 2, depth)
  end.rotation.y = Math.PI
  const ceiling = add(new THREE.PlaneGeometry(width, depth + 0.5), keep(new THREE.MeshBasicMaterial({ map: picture(paintCeiling(h)) })), 0, height, depth / 2 - 0.25)
  ceiling.rotation.x = Math.PI / 2
  const wall = paintWall(h, look)
  for (const side of [-1, 1]) {
    const map = picture(wall.canvas)
    if (side < 0) {
      map.wrapS = THREE.RepeatWrapping
      map.repeat.x = -1
    }
    const mesh = add(new THREE.PlaneGeometry(depth, height), keep(new THREE.MeshBasicMaterial({ map })), (side * width) / 2, height / 2, depth / 2)
    mesh.rotation.y = (-side * Math.PI) / 2
  }

  // Stairs: the gaps that run between blocks of seats
  const aisles = Array.from({ length: h.cols }, (_, c) => c).filter((c) => {
    const gaps = hall.map.filter((line) => (line[c] ?? ".") === ".").length
    return gaps > h.rows * 0.6 && hall.map.some((line) => /[^.]/.test(line.slice(0, c)) && /[^.]/.test(line.slice(c + 1)))
  })
  const treads: Put[] = []
  for (const c of aisles)
    for (let r = 0; r < h.rows; r++)
      if ((hall.map[r][c] ?? ".") === ".") {
        const x = (c - (h.cols - 1) / 2) * h.unit
        treads.push([x, r * h.rise + 0.012, h.front + r * h.row], [x, r * h.rise - h.rise / 2 + 0.012, h.front + (r - 0.5) * h.row - 0.16])
      }
  if (treads.length) {
    many(new THREE.BoxGeometry(h.unit, 0.03, h.row * 0.98), steps, treads.filter((_, i) => i % 2 === 0))
    many(new THREE.BoxGeometry(h.unit, h.rise, 0.34), steps, treads.filter((_, i) => i % 2).map(([x, y, z]) => [x, y - h.rise / 2, z]))
    many(new THREE.BoxGeometry(h.unit * 0.9, 0.012, 0.02), lit, treads.filter((_, i) => i % 2).map(([x, y, z]) => [x, y, z - 0.17]))
  }
  if (hall.door) {
    // The way in: a dark passage cut into the steps, with a low wall and a rail around it
    const [a, b] = [hall.door.from, hall.door.to].map((id) => id.charCodeAt(0) - 65)
    const side = hall.door.side === "left" ? -1 : 1
    const inner = Math.min(...h.seats.filter((s) => s.row >= a && s.row <= b).map((s) => -side * s.x + width / 2)) - h.unit * 2.6
    const wide = Math.max(1.2, inner)
    const long = (b - a + 1) * h.row
    const [x, z] = [side * (width / 2 - wide / 2), h.front + ((a + b) / 2) * h.row]
    add(new THREE.BoxGeometry(wide, 0.04, long), black, x, b * h.rise + 0.03, z)
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(wide, 1, 0.1), trim, x, b * h.rise + 0.5, z + (s * long) / 2)
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(wide, 0.04, 0.04), cloth(0x9a9aa0, 0.3), x, b * h.rise + 1.12, z + (s * long) / 2)
  }

  // Seats
  const real = h.seats.filter((s) => s.kind !== "w")
  const on = (dx: number, dy: number, dz: number, tilt = 0): Put[] => real.map((s) => [s.x + dx, s.y + dy, s.z + dz, tilt])
  const lounge = (dy: number, dz: number, tilt = 0) => on(0, dy, dz, tilt)
  const painted = sofas
    ? [
        many(pad(0.8, 0.74, 0.3, 0.14), leather, lounge(0.84, 0.42, 0.24)),
        many(pad(0.74, 0.25, 0.24, 0.1), leather, lounge(1.2, 0.48, 0.24)),
        many(pad(0.78, 0.66, 0.26, 0.1).rotateX(Math.PI / 2), leather, lounge(0.42, 0.02)),
        many(pad(0.76, 0.46, 0.14, 0.08).rotateX(Math.PI / 2), leather, lounge(0.34, -0.55, -0.32)),
      ]
    : [
        many(pad(0.5, 0.74, 0.15, 0.1), leather, on(0, 0.82, 0.27, 0.16)),
        many(pad(0.4, 0.2, 0.13, 0.07), leather, on(0, 1.12, 0.29, 0.16)),
        many(pad(0.48, 0.48, 0.16, 0.07).rotateX(Math.PI / 2), leather, on(0, 0.44, 0)),
      ]
  if (sofas) {
    many(pad(0.15, 0.56, 0.92, 0.05), trim, real.map((s) => [s.x + (s.pair ? 0.46 : -0.46), s.y + 0.32, s.z + 0.06]))
    // Between two sofas: a small table with a lamp
    const tables: Put[] = h.seats.filter((s) => s.pair && h.at.has(`${s.row}:${s.col + 1}`)).map((s) => [s.x + h.unit / 2 + 0.1, s.y, s.z])
    many(new THREE.BoxGeometry(0.2, 0.62, 0.8), trim, tables.map(([x, y, z]) => [x, y + 0.31, z + 0.06]))
    many(new THREE.CylinderGeometry(0.012, 0.03, 0.2, 8), cloth(0xb9b2a8, 0.3), tables.map(([x, y, z]) => [x, y + 0.72, z - 0.12]))
    many(new THREE.CylinderGeometry(0.035, 0.085, 0.15, 16, 1, true), lit, tables.map(([x, y, z]) => [x, y + 0.88, z - 0.12]))
    const [halo, g] = sheet(64, 64)
    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [at, a] of [[0, 0.5], [0.3, 0.16], [1, 0]]) soft.addColorStop(at, `rgb(255 255 255 / ${a})`)
    g.fillStyle = soft
    g.fillRect(0, 0, 64, 64)
    const dots = keep(new THREE.BufferGeometry().setFromPoints(tables.map(([x, y, z]) => new THREE.Vector3(x, y + 0.84, z - 0.12))))
    const glow = new THREE.Points(dots, keep(new THREE.PointsMaterial({ map: picture(halo), color: look.light, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    glow.frustumCulled = false
    scene.add(glow)
  } else many(pad(0.07, 0.26, 0.46, 0.03), trim, on(h.unit / 2, 0.54, 0.04))
  // Nobody sits perfectly still or straight.
  const crowd = real.filter((s) => taken.has(`${letter(s.row)}${s.number}`))
  const lean = (s: Seat) => Math.sin(s.row * 91 + s.col * 12.9) * 0.05
  const [up, by] = sofas ? [1.1, 0.2] : [1.13, 0.1]
  many(new THREE.SphereGeometry(0.105, 20, 16), people, crowd.map((s) => [s.x + lean(s), s.y + up + lean(s) * 0.8, s.z + by, 0, 1.18]))
  many(new THREE.SphereGeometry(0.24, 20, 14), people, crowd.map((s) => [s.x + lean(s) * 0.5, s.y + up - 0.37, s.z + by, 0, 1, 0.55]))

  // Light: a little from everywhere, the lamps on the walls, the booth behind, and whatever the film gives.
  const warm = new THREE.Color(look.light)
  scene.add(new THREE.HemisphereLight(warm.clone().lerp(new THREE.Color(1, 1, 1), 0.5), 0x000000, 0.75))
  for (const side of [-1, 1])
    for (const i of [1, 3]) {
      const lamp = new THREE.PointLight(warm, 26, 0, 1.7)
      lamp.position.set(side * (width / 2 - 0.9), wall.lamps[i][1], wall.lamps[i][0])
      scene.add(lamp)
    }
  const booth = new THREE.DirectionalLight(warm, 0.5)
  booth.position.set(0, height + depth * 0.4, depth * 1.4)
  booth.target.position.set(0, 0, depth * 0.3)
  scene.add(booth, booth.target)

  const [sw, sh] = h.screen
  const bent = new THREE.PlaneGeometry(sw, sh, 32, 1)
  const points = bent.attributes.position
  for (let i = 0; i < points.count; i++) points.setZ(i, ((2 * points.getX(i)) / sw) ** 2 * sw * 0.035)
  const film = keep(new THREE.MeshBasicMaterial({ toneMapped: false }))
  add(bent, film, 0, h.middle, -0.3)
  const beam = new THREE.PointLight(0xffffff, 6 * sw, 0, 1.4)
  beam.position.set(0, h.middle, 2.4)
  scene.add(beam)

  const own = tint(look.seat, 1)
  const yours = new THREE.Color(look.accent)
  return {
    renderer,
    scene,
    camera,
    show(next: ReturnType<typeof paintScreen>) {
      film.map?.dispose()
      film.map = next.map
      film.needsUpdate = true
      beam.color.copy(next.glow).lerp(new THREE.Color(1, 1, 1), 0.25)
    },
    mark(spot: Spot, count: number) {
      real.forEach((s, i) => {
        const color = s.row === spot.row && s.col >= spot.start && s.col < spot.start + count ? yours : own
        painted.forEach((mesh) => mesh.setColorAt(i, color))
      })
      painted.forEach((mesh) => (mesh.instanceColor!.needsUpdate = true))
    },
    dispose() {
      film.map?.dispose()
      things.reverse().forEach((x) => x.dispose())
    },
  }
}

/**
 * Pick cinema seats, then go and sit in them. Give it the floor plan of a real hall and it builds the room:
 * the camera drops from the map into your seat, with the film ahead and other people around you.
 */
export function TheaterSeats({
  title,
  subtitle,
  screen,
  halls,
  defaultHall = 0,
  onHallChange,
  currency = "€",
  maxTickets = 6,
  defaultSeats,
  onChange,
  onBook,
  inside,
  onInsideChange,
  accentColor = "#3b82f6",
  seatColor,
  wallColor,
  floorColor,
  lightColor,
  className,
}: TheaterSeatsProps) {
  const reduce = useReducedMotion()
  const all = halls?.length ? halls : [PLAIN]
  const [which, setWhich] = useState(defaultHall)
  // The plan is compared by what it says, so a new array on every render does not rebuild the room.
  const written = JSON.stringify(all[Math.min(which, all.length - 1)])
  const hall = useMemo<TheaterHall>(() => JSON.parse(written), [written])
  const h = useMemo(() => survey(hall), [hall])
  const gone = useMemo(() => new Set(hall.taken), [hall])
  const free = useCallback(
    (row: number, col: number) => {
      const s = h.at.get(`${row}:${col}`)
      return !!s && !gone.has(`${letter(row)}${s.number}`)
    },
    [gone, h],
  )

  /** Every place where this many people can sit side by side. */
  const spots = useCallback(
    (count: number) => {
      const found: Spot[] = []
      for (let row = 0; row < h.rows; row++)
        for (let start = 0, run = 0; start < h.cols; start++) {
          run = free(row, start) ? run + 1 : 0
          if (run >= count) found.push({ row, start: start - count + 1 })
        }
      return found
    },
    [free, h],
  )
  /** x and y in seats, from the top left of the map. */
  const nearest = useCallback(
    (x: number, y: number, count: number) => {
      let best: Spot | null = null
      let least = Infinity
      for (const s of spots(count)) {
        const special = [...hall.map[s.row].slice(s.start, s.start + count)].some((k) => k !== "o")
        // Wheelchair spaces are only given to somebody who points right at them, and couples get one sofa.
        const split = h.seating === "sofas" && count > 1 && h.at.get(`${s.row}:${s.start}`)!.pair
        const far = (s.start + count / 2 - x) ** 2 + (s.row + 0.5 - y) ** 2 * 1.6 + (special ? 0.8 : 0) + (split ? 0.8 : 0)
        if (far < least) [least, best] = [far, s]
      }
      return best
    },
    [h, hall, spots],
  )

  const [count, setCount] = useState(Math.max(1, defaultSeats?.length ?? 2))
  const [picked, setPicked] = useState<Spot | null>(() => {
    const cols = (defaultSeats ?? []).map((id) => h.seats.find((s) => `${letter(s.row)}${s.number}` === id)).filter((s) => !!s)
    return cols.length ? { row: cols[0].row, start: Math.min(...cols.map((s) => s.col)) } : null
  })
  const spot = picked ?? nearest(h.cols / 2, h.rows * 0.64, count) ?? { row: 0, start: 0 }
  const seatsAt = (s: Spot, n: number) => Array.from({ length: n }, (_, i) => h.at.get(`${s.row}:${s.start + i}`)?.number ?? 0)
  const held = seatsAt(spot, count)
  const [low, high] = [Math.min(...held), Math.max(...held)]
  const numbers = count > 1 ? `${low}–${high}` : `${low}`
  const angle = Math.round((2 * Math.atan(h.screen[0] / 2 / (h.front + spot.row * h.row)) * 180) / Math.PI)
  const price = hall.price ?? 12
  const [own, setOwn] = useState(false)
  const open = inside ?? own
  const [dragging, setDragging] = useState(false)
  const [looking, setLooking] = useState(false)
  // Where the camera is. The map keeps out of the way while it travels.
  const [place, setPlace] = useState<"map" | "between" | "room">("map")
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    setPlace(reduce ? (open ? "room" : "map") : "between")
  }

  const pick = (next: Spot | null, n = count) => {
    if (!next || (next.row === spot.row && next.start === spot.start && n === count)) return
    setPicked(next)
    setCount(n)
    onChange?.(seatsAt(next, n).map((x) => `${letter(next.row)}${x}`))
  }
  const change = (n: number) => pick(nearest(spot.start + count / 2, spot.row + 0.5, n), n)
  const toggle = () => {
    setOwn(!open)
    onInsideChange?.(!open)
  }
  const enter = (i: number) => {
    if (i === which) return
    setWhich(i)
    setPicked(null)
    onHallChange?.(i)
  }

  // ---- the room ----
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const map = useRef<HTMLDivElement>(null)
  const view = useRef({ trip: 0, yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, drag: null as null | { x: number; y: number } })
  const latest = useRef({ open, spot, count, reduce })
  /** Where the map is, seen from the middle of the frame, and how wide one seat is on it. */
  const chart = useRef({ x: 0, y: 0, cell: 20 })
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    latest.current = { open, spot, count, reduce }
    wake.current()
  })
  useEffect(() => {
    const [m, b] = [map.current, root.current]
    if (!m || !b || open) return
    const size = new ResizeObserver(() => {
      const [a, c] = [m.getBoundingClientRect(), b.getBoundingClientRect()]
      chart.current = { x: a.left + a.width / 2 - c.left - c.width / 2, y: a.top + a.height / 2 - c.top - c.height / 2, cell: a.width / h.cols || 20 }
    })
    size.observe(m)
    size.observe(b)
    return () => size.disconnect()
  }, [open, h])
  // Built the first time somebody wants to see it.
  const [wanted, setWanted] = useState(false)
  if (open && !wanted) setWanted(true)

  const base = LOOKS[h.seating]
  const seat = seatColor ?? hall.seatColor ?? base.seat
  const wall = wallColor ?? hall.wallColor ?? base.wall
  const floor = floorColor ?? hall.floorColor ?? base.floor
  const light = lightColor ?? hall.lightColor ?? base.light
  useEffect(() => {
    const box = root.current
    const holder = canvas.current?.parentElement
    if (!wanted || !box || !holder) return
    // A fresh canvas per room: a WebGL context that was let go cannot be used again.
    const el = canvas.current!.cloneNode() as HTMLCanvasElement
    let room: ReturnType<typeof buildRoom>
    try {
      room = buildRoom(el, h, hall, { seat, wall, floor, light, accent: accentColor })
    } catch {
      return // no WebGL here: the map still works
    }
    holder.append(el)
    let stale = false
    let frame = 0
    let last = 0
    let mark = ""
    const born = performance.now()
    room.show(paintScreen(title, null, h.screen[0] / h.screen[1]))
    if (screen) {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.onload = () => {
        if (stale) return
        room.show(paintScreen(title, img, h.screen[0] / h.screen[1]))
        start()
      }
      img.src = screen
    }
    const at = eyeAt(h, latest.current.spot, latest.current.count)
    const above = new THREE.Vector3(0, h.depth * 1.6, h.depth * 0.56)
    const down = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
    const level = new THREE.Quaternion()
    const helper = new THREE.Object3D()
    const turn = new THREE.Euler(0, 0, 0, "YXZ")
    /** Hangs the camera where the seats below are as wide as the seats on the map. */
    const hang = () => {
      if (view.current.trip > 0.02) return
      const { x, y, cell } = chart.current
      const metre = cell / h.unit
      above.set(-x / metre, box.offsetHeight / (2 * Math.tan((room.camera.fov * Math.PI) / 360) * metre) + (h.rows * h.rise) / 2 + 0.6, h.front + ((h.rows - 1) * h.row) / 2 - y / metre)
    }

    const draw = (now: number) => {
      const v = view.current
      const o = latest.current
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016)
      last = now
      const goal = o.open ? 1 : 0
      const before = v.trip
      v.trip = o.reduce ? goal : goal > v.trip ? Math.min(1, v.trip + dt / 2.3) : Math.max(0, v.trip - dt / 1.5)
      if (o.open ? before < 0.86 && v.trip >= 0.86 : before > 0.16 && v.trip <= 0.16) setPlace(o.open ? "room" : "map")
      const k = ease(v.trip)
      const key = `${o.spot.row}:${o.spot.start}:${o.count}`
      if (key !== mark) {
        mark = key
        room.mark(o.spot, o.count)
      }
      const target = eyeAt(h, o.spot, o.count)
      at.lerp(target, o.reduce || v.trip < 0.02 ? 1 : 1 - Math.exp(-5.5 * dt))
      if (!o.open) v.wantYaw = v.wantPitch = 0
      const soft = o.reduce ? 1 : 1 - Math.exp(-12 * dt)
      v.yaw += (v.wantYaw - v.yaw) * soft
      v.pitch += (v.wantPitch - v.pitch) * soft

      // Down from above: height goes first, then forward into the seat.
      const { camera } = room
      const drop = 1 - (1 - k) ** 1.5
      camera.position.set(above.x + (at.x - above.x) * k, above.y + (at.y - above.y) * drop, above.z + (at.z - above.z) * k + Math.sin(Math.PI * k) * 1.2)
      helper.position.copy(at)
      helper.lookAt(at.x * 2, at.y * 2 - (at.y + (h.middle - at.y) * 0.8), at.z * 2) // an Object3D looks along +z
      level.copy(helper.quaternion)
      camera.quaternion.slerpQuaternions(down, level, k ** 1.25)
      turn.set(v.pitch * k, v.yaw * k, 0)
      camera.quaternion.multiply(helper.quaternion.setFromEuler(turn))
      // Shifts the picture up, clear of the controls, without tilting the room.
      const [w, t] = [box.offsetWidth, box.offsetHeight]
      camera.setViewOffset(w, t, 0, Math.min(t * 0.13, 90) * k, w, t)
      const age = o.reduce ? 1 : Math.min(1, (now - born) / 450)
      el.style.opacity = (Math.min(1, v.trip * 6) * Math.max(0, age)).toFixed(3)
      room.renderer.render(room.scene, camera)

      const still = v.trip === goal && age === 1 && at.distanceToSquared(target) < 1e-6 && Math.abs(v.wantYaw - v.yaw) + Math.abs(v.wantPitch - v.pitch) < 1e-4
      frame = still ? 0 : requestAnimationFrame(draw)
    }
    const start = () => {
      if (frame) return
      hang()
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const size = new ResizeObserver(() => {
      const [w, t] = [box.offsetWidth, box.offsetHeight]
      if (!w || !t) return
      room.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
      room.renderer.setSize(w, t, false)
      room.camera.aspect = w / t
      // A narrow frame looks wider up and down, so the screen still fits.
      room.camera.fov = w / t > 1.35 ? 58 : (2 * Math.atan(0.75 / Math.max(0.42, w / t)) * 180) / Math.PI
      room.camera.updateProjectionMatrix()
      start()
    })
    size.observe(box)
    return () => {
      stale = true
      cancelAnimationFrame(frame)
      size.disconnect()
      wake.current = () => {}
      room.dispose()
      el.remove()
    }
  }, [wanted, h, hall, seat, wall, floor, light, accentColor, title, screen])

  const lookDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!open || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    view.current.drag = { x: e.clientX, y: e.clientY }
    setLooking(true)
  }
  const lookMove = (e: PointerEvent) => {
    const v = view.current
    if (!v.drag) return
    v.wantYaw = Math.max(-1.35, Math.min(1.35, v.wantYaw + (e.clientX - v.drag.x) * 0.0032))
    v.wantPitch = Math.max(-0.5, Math.min(0.6, v.wantPitch + (e.clientY - v.drag.y) * 0.0028))
    v.drag = { x: e.clientX, y: e.clientY }
    wake.current()
  }
  const lookUp = () => {
    view.current.drag = null
    setLooking(false)
  }

  // ---- the map ----
  const from = (e: PointerEvent) => {
    const box = map.current!.getBoundingClientRect()
    return nearest(((e.clientX - box.left) / box.width) * h.cols, ((e.clientY - box.top) / box.height) * h.rows, count)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!step) return
    e.preventDefault()
    const ahead = spots(count).filter((s) => (step[0] ? s.row === spot.row && Math.sign(s.start - spot.start) === step[0] : Math.sign(s.row - spot.row) === step[1]))
    // Rather skip a full row than end up at the far end of the next one.
    const far = (s: Spot) => Math.abs(s.row - spot.row) * 4 + Math.abs(s.start - spot.start)
    ahead.sort((a, b) => far(a) - far(b))
    pick(ahead[0] ?? null)
  }
  const cells = (n: number) => `calc(var(--c) * ${n})`
  const button = "grid cursor-pointer place-items-center rounded-full outline-ring transition-[opacity,scale] focus-visible:outline-2 active:scale-95 disabled:cursor-default disabled:opacity-30"
  const night = open || place !== "map"
  const strip = place === "room" // in the room only three rows are left of the map

  return (
    <div
      ref={root}
      className={cn("relative isolate flex h-[480px] w-full flex-col overflow-hidden rounded-2xl p-4 text-xs text-foreground select-none [container-type:size]", night && "dark", className)}
      style={{ "--yours": accentColor, "--n": h.cols, "--r": h.rows } as CSSProperties}
    >
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 bg-black transition-opacity duration-500", night ? "opacity-100" : "opacity-0")} />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full [&>canvas]:opacity-0">
        <canvas ref={canvas} />
      </div>
      {/* Keeps the words readable in front of a bright film */}
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgb(0_0_0/.55),transparent_24%,transparent_60%,rgb(0_0_0/.6))] transition-opacity duration-500", night ? "opacity-100" : "opacity-0")} />
      <div
        aria-hidden
        onPointerDown={lookDown}
        onPointerMove={lookMove}
        onPointerUp={lookUp}
        onPointerCancel={lookUp}
        className={cn("absolute inset-0 -z-10 touch-none", open ? (looking ? "cursor-grabbing" : "cursor-grab") : "pointer-events-none")}
      />

      <div className="pointer-events-none absolute inset-x-4 top-4 z-10">
        <div className="text-[13px] font-medium">{title}</div>
        <div className="mt-0.5 text-muted-foreground">{subtitle}</div>
        {all.length > 1 && (
          <div role="group" aria-label="Hall" className="pointer-events-auto top-0 right-0 mt-2.5 flex w-fit gap-0.5 [@container(height<520px)]:absolute [@container(height<520px)]:mt-0 rounded-full bg-muted/80 p-0.5 backdrop-blur-md">
            {all.map((x, i) => (
              <button key={x.name} type="button" aria-pressed={i === which} onClick={() => enter(i)} className={cn(button, "h-6 px-2.5 font-medium", i === which ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>
                {x.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pointer-events-none grow [@container(height>=520px)]:pt-20" />
      <div
        className={cn(
          "pointer-events-none mx-auto w-[calc(var(--c)*var(--n))] transition-opacity duration-300 motion-reduce:transition-none",
          strip
            ? "[--c:min((100cqw-72px)/var(--n),2.2cqh,15px)]"
            : "[--c:min((100cqw-300px)/var(--n),(100cqh-156px)/var(--r),30px)] [@container(height>=520px)]:[--c:min((100cqw-72px)/var(--n),(100cqh-262px)/var(--r),30px)]",
          place === "between" && (open ? "opacity-0" : "opacity-0 duration-0"),
        )}
      >
        <svg viewBox="0 0 240 16" aria-hidden className={cn("w-full overflow-visible", strip ? "hidden" : "mb-2 h-4")} preserveAspectRatio="none">
          <path d="M4 12Q120 -4 236 12" className="fill-none stroke-foreground/50" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div style={strip ? { height: cells(3), overflow: "hidden", maskImage: "linear-gradient(transparent, black 36% 64%, transparent)" } : undefined}>
          <div
            ref={map}
            role="group"
            tabIndex={0}
            aria-label={`Seats. Row ${letter(spot.row)}, ${numbers}. Arrow keys move you`}
            onKeyDown={onKeyDown}
            onPointerDown={(e) => {
              if (e.button) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setDragging(true)
              pick(from(e))
            }}
            onPointerMove={(e) => dragging && pick(from(e))}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            className={cn("relative touch-none rounded-md outline-offset-4 outline-ring focus-visible:outline-2", place !== "between" && "pointer-events-auto", place === "room" && "transition-transform duration-300 ease-out motion-reduce:transition-none", dragging ? "cursor-grabbing" : "cursor-pointer")}
            style={{ height: cells(h.rows), transform: strip ? `translateY(${cells(1 - spot.row)})` : undefined }}
          >
            {hall.map.map((_, row) => (
              <div key={row} aria-hidden className="text-muted-foreground">
                {["right-full mr-2", "left-full ml-2"].map((side) => (
                  <span key={side} className={cn("absolute grid place-items-center text-[length:clamp(7px,calc(var(--c)*.55),11px)] leading-none", side)} style={{ top: cells(row), height: cells(1) }}>
                    {letter(row)}
                  </span>
                ))}
              </div>
            ))}
            {h.seats.map((s) => (
              <span
                key={`${s.row}:${s.col}`}
                aria-hidden
                className={cn(
                  "absolute grid place-items-center text-muted-foreground",
                  gone.has(`${letter(s.row)}${s.number}`) ? "bg-foreground/12" : s.kind === "w" ? "" : "shadow-[inset_0_0_0_1.2px_currentColor]",
                  h.seating === "chairs" ? "rounded-[28%]" : s.pair ? "rounded-r-[34%]" : "rounded-l-[34%]",
                )}
                style={{ left: cells(s.col + (h.seating === "sofas" && s.pair ? 0.03 : 0.12)), top: cells(s.row + 0.12), width: cells(h.seating === "sofas" ? 0.85 : 0.76), height: cells(0.76) }}
              >
                {s.kind === "w" && <Accessibility className="size-[88%]" />}
              </span>
            ))}
            {held.map((n, i) => (
              <span
                key={i}
                aria-hidden
                className="absolute top-0 left-0 grid place-items-center rounded-[calc(var(--c)*.26)] bg-[var(--yours)] text-[length:calc(var(--c)*.46)] leading-none font-semibold text-white shadow-[0_2px_8px_color-mix(in_oklab,var(--yours)_45%,transparent)] transition-transform duration-300 ease-[cubic-bezier(.2,1.2,.35,1)] motion-reduce:transition-none"
                style={{ width: cells(0.86), height: cells(0.86), transform: `translate(${cells(spot.start + i + 0.07)}, ${cells(spot.row + 0.07)})` }}
              >
                {n}
              </span>
            ))}
            <span
              aria-hidden
              className={cn("pointer-events-none absolute top-0 left-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,1.2,.35,1)]", dragging && !open ? "opacity-100" : "opacity-0")}
              style={{ transform: `translate(${cells(spot.start + count / 2)}, calc(var(--c) * ${spot.row} - 28px))` }}
            >
              <span className="block -translate-x-1/2 rounded-full bg-foreground px-2 py-1 leading-none font-medium whitespace-nowrap text-background">
                Row {letter(spot.row)} · {numbers}
              </span>
            </span>
          </div>
        </div>
      </div>
      <div className={cn("pointer-events-none", !strip && "grow")} />

      <div className="pointer-events-none relative mx-auto w-full max-w-84 pt-3">
        <div className="mb-2 flex justify-between px-1">
          <span>
            <span className="font-medium">Row {letter(spot.row)}</span>
            <span className="text-muted-foreground">
              {" "}
              · {count > 1 ? "Seats" : "Seat"} {numbers} · {angle}° of screen
            </span>
          </span>
          <span className="text-muted-foreground tabular-nums">
            {count} × {currency}
            {price}
          </span>
        </div>
        <div className="pointer-events-auto flex gap-1.5">
          <div className="flex h-9 items-center rounded-full bg-muted/80 px-1 backdrop-blur-md">
            <button type="button" aria-label="One ticket less" disabled={count <= 1} onClick={() => change(count - 1)} className={cn(button, "size-7")}>
              <Minus className="size-3" />
            </button>
            <span className="w-4 text-center font-medium tabular-nums">{count}</span>
            <button type="button" aria-label="One ticket more" disabled={count >= maxTickets || !spots(count + 1).length} onClick={() => change(count + 1)} className={cn(button, "size-7")}>
              <Plus className="size-3" />
            </button>
          </div>
          <button type="button" aria-pressed={open} onPointerEnter={() => setWanted(true)} onClick={toggle} className={cn(button, "h-9 flex-none grid-flow-col gap-1.5 bg-muted/80 px-3.5 font-medium backdrop-blur-md")}>
            {open ? <LayoutGrid className="size-3.5" /> : <Box className="size-3.5" />}
            {open ? "Seats" : "Preview"}
          </button>
          <button type="button" onClick={() => onBook?.(held.map((n) => `${letter(spot.row)}${n}`), count * price, hall)} className={cn(button, "h-9 flex-1 bg-foreground font-medium text-background tabular-nums")}>
            Book · {currency}
            {count * price}
          </button>
        </div>
      </div>
      <span role="status" className="sr-only">
        {hall.name}. Row {letter(spot.row)}, {numbers}
      </span>
    </div>
  )
}
