"use client"

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { cn } from "@/lib/utils"

/* How it works. The bot is one flat shape and two pills; there is no 3D scene.
   The depth comes from the eyes: they sit on a ball as wide as the body is at
   their height, so when the bot turns they slide to the rim, get narrower,
   go round the back and come in again on the other side.

   Everything that moves is a damped spring with a target. A state only sets
   targets, which is why any state can cut into any other. Thinking and blocked
   melt the body into a small ball (the middle dot, or the point of the
   exclamation mark) and the rest of the mark grows round it.

   Ribbons are points on tilted circles round the body. Each keeps a short
   tail, drawn as a tapered band; the half behind the bot goes in a group under
   it and the half in front in a group over it.

   Acts are moves that play once on top of the state: a turn, a hop, a flip. Each
   is a plain function of time, and one can cut into another.

   Lengths are in body units: the body is 200 wide with its middle at 0, 0. */

export type BotState = "idle" | "working" | "waiting" | "blocked" | "thinking" | "done"
export type BotShape =
  | "ball"
  | "pebble"
  | "squircle"
  | "hexagon"
  | "wedge"
  | "cloud"
  | "drop"
  | "tablet"
  | "flower"
  | "star"
  | "cat"
  | "ghost"

export interface BotAvatarProps {
  /** What the bot is doing. */
  state?: BotState
  /** One of the ready bodies. */
  shape?: BotShape
  /** Your own body: SVG path data, any size. It is centred, fitted and given a face. */
  path?: string
  /** Where the face of `path` goes, in the path's own units. Left out, the bot finds the best spot. */
  face?: { x: number; y: number }
  /** Body colour. */
  color?: string
  /** Eye colour. */
  eyeColor?: string
  /** Where the eyes rest: in the middle of the face, or off to one side like the original. */
  gaze?: "center" | "aside"
  /** The ribbons a fast turn leaves: every colour, shades of the body colour, or none at all. */
  ribbons?: "rainbow" | "body" | "none"
  /** One colour of your own for the ribbons. It wins over "rainbow" and "body". */
  ribbonColor?: string
  /** Width and height, in px or any CSS length. */
  size?: number | string
  /** Size of the eyes. */
  eyeSize?: number
  /** Space between the eyes. */
  eyeGap?: number
  /** How fast everything runs. */
  speed?: number
  /** The eyes follow the pointer, and each press gets a different reaction: a turn, a hop, a flip, a nod… */
  interactive?: boolean
  /** Bots with different seeds blink and look around at different times. */
  seed?: number
  /** Accessible name. By default it says the state. */
  label?: string
  className?: string
  style?: CSSProperties
}

type Point = [number, number]

const TAU = Math.PI * 2
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)
const outCubic = (t: number) => 1 - (1 - t) ** 3
const inOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2)
const outBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2

/* ── Bodies ── */

/** Signed distance to a body, negative inside. */
type Field = (x: number, y: number) => number

const disc =
  (cx: number, cy: number, r: number): Field =>
  (x, y) =>
    Math.hypot(x - cx, y - cy) - r

const union =
  (...fields: Field[]): Field =>
  (x, y) =>
    Math.min(...fields.map((field) => field(x, y)))

/** A polygon with its corners rounded by `r`. */
const rounded =
  (corners: Point[], r: number): Field =>
  (x, y) => {
    let best = Infinity
    let inside = false
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length]
      const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
      best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t))
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    })
    return (inside ? -best : best) - r
  }

const regular = (sides: number, r: number, from: number) =>
  Array.from({ length: sides }, (_, i): Point => {
    const a = from + (i / sides) * TAU
    return [Math.cos(a) * r, Math.sin(a) * r]
  })

/** A body given by its radius at each angle. */
const polar =
  (radius: (a: number) => number): Field =>
  (x, y) =>
    Math.hypot(x, y) - radius(Math.atan2(y, x))

const FIELDS: Record<BotShape, Field> = {
  ball: disc(0, 0, 100),
  pebble: polar((a) => 95 * (1 + 0.045 * Math.sin(2 * a + 1.1) + 0.03 * Math.sin(3 * a - 1.1))),
  squircle: (x, y) => (Math.abs(x) ** 3.2 + Math.abs(y) ** 3.2) ** (1 / 3.2) - 94,
  hexagon: rounded(regular(6, 76, Math.PI / 6), 24),
  wedge: rounded(regular(3, 62, -Math.PI / 2), 52),
  cloud: union(disc(-54, 23, 49), disc(54, 23, 47), disc(0, 30, 54), disc(-21, -26, 54), disc(33, -23, 47)),
  drop: (x, y) => {
    // Discs that grow on their way down, from a soft point to a full belly.
    let best = Infinity
    for (let t = 0; t <= 1; t += 1 / 32) best = Math.min(best, Math.hypot(x, y - lerp(-88, 22, t)) - lerp(16, 78, t))
    return best
  },
  tablet: (x, y) => Math.hypot(Math.max(Math.abs(x) - 35, 0), y) - 65,
  flower: polar((a) => 84 + 12 * Math.cos(6 * a)),
  star: polar((a) => 80 + 17 * Math.cos(5 * (a + Math.PI / 2)) + 3 * Math.cos(10 * (a + Math.PI / 2))),
  cat: union(
    (x, y) => (Math.abs(x / 96) ** 2.5 + Math.abs((y - 14) / 82) ** 2.5) ** (1 / 2.5) * 82 - 82,
    rounded([[-78, -80], [-26, -50], [-83, 10]], 12),
    rounded([[78, -80], [26, -50], [83, 10]], 12),
  ),
  ghost: (x, y) => {
    const side = Math.hypot(x, Math.min(y + 12, 0)) - 84
    return Math.max(side, y - 86 - 10 * Math.cos((x / 84) * Math.PI * 3))
  },
}

export const botShapes = Object.keys(FIELDS) as BotShape[]

/** Points round an outline. */
const RING = 120

interface Body {
  /** The outline by angle from the middle. It morphs, and it bounds the eyes. */
  ring: Point[]
  /** Where the face sits and how much room it has, 1 on the ball. */
  face: { x: number; y: number; room: number }
  /** How far the ribbons keep from the middle. */
  belt: number
  /** The exact outline of a custom path, which may have holes. */
  exact?: { d: string; transform: string }
}

/** Centres a ring and fits it into the 200 box. */
function fit(points: Point[]) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = 200 / Math.max(x1 - x0, y1 - y0, 1e-6)
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k }
}

/** The middle of the widest part, kept near the centre: that is where a face reads best. */
function findFace(outline: Point[], solid: (x: number, y: number) => boolean = () => true, at?: Point) {
  const room = (x: number, y: number) => {
    let clear = Infinity
    for (const [px, py] of outline) clear = Math.min(clear, Math.hypot(px - x, py - y))
    return clear
  }
  if (at) return { x: at[0], y: at[1], room: clamp(room(...at) / 100, 0.3, 1) }
  let best = { score: -Infinity, x: 0, y: 0, room: 1 }
  for (let y = -60; y <= 60; y += 4) {
    for (let x = -60; x <= 60; x += 4) {
      const clear = room(x, y)
      const score = clear - 0.16 * Math.abs(y) - 0.2 * Math.abs(x)
      if (score > best.score && solid(x, y)) best = { score, x, y, room: clamp(clear / 100, 0.3, 1) }
    }
  }
  return { x: best.x, y: best.y, room: best.room }
}

function bodyOf(ring: Point[], face = findFace(ring), exact?: Body["exact"]): Body {
  return { ring, exact, face, belt: Math.max(...ring.map((p) => Math.abs(p[0]))) }
}

const ready = new Map<BotShape, Body>()

function presetBody(shape: BotShape): Body {
  const known = ready.get(shape)
  if (known) return known
  const field = FIELDS[shape] ?? FIELDS.ball
  const raw = Array.from({ length: RING }, (_, i): Point => {
    const a = (i / RING) * TAU
    let near = 0
    let far = 220
    for (let step = 0; step < 24; step++) {
      const mid = (near + far) / 2
      if (field(Math.cos(a) * mid, Math.sin(a) * mid) < 0) near = mid
      else far = mid
    }
    return [Math.cos(a) * near, Math.sin(a) * near]
  })
  const { cx, cy, k } = fit(raw)
  const body = bodyOf(raw.map(([x, y]): Point => [(x - cx) * k, (y - cy) * k]))
  ready.set(shape, body)
  return body
}

/** Measures any path with the browser. Null when the data draws nothing. */
function customBody(d: string, faceX?: number, faceY?: number): Body | null {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
  path.setAttribute("d", d)
  const length = path.getTotalLength()
  if (!(length > 0)) return null
  const points = Array.from({ length: 480 }, (_, i): Point => {
    const p = path.getPointAtLength((i / 480) * length)
    return [p.x, p.y]
  })
  const { cx, cy, k } = fit(points)
  const local = points.map(([x, y]): Point => [(x - cx) * k, (y - cy) * k])
  // The farthest point in each direction; a direction that holds none borrows from its neighbours.
  const reach = new Array<number>(RING).fill(0)
  local.forEach(([ax, ay], i) => {
    const [bx, by] = local[(i + 1) % local.length]
    // A jump between two subpaths is not part of the outline.
    if (Math.hypot(bx - ax, by - ay) > ((length * k) / 480) * 3) return
    for (let s = 0; s < 4; s++) {
      const x = lerp(ax, bx, s / 4)
      const y = lerp(ay, by, s / 4)
      const slot = Math.round(((Math.atan2(y, x) + TAU) / TAU) * RING) % RING
      reach[slot] = Math.max(reach[slot], Math.hypot(x, y))
    }
  })
  for (let i = 0; i < RING; i++) {
    if (reach[i]) continue
    let a = 1
    let b = 1
    while (a < RING && !reach[(i - a + RING) % RING]) a++
    while (b < RING && !reach[(i + b) % RING]) b++
    reach[i] = lerp(reach[(i - a + RING) % RING], reach[(i + b) % RING], a / (a + b))
  }
  const ring = reach.map((r, i): Point => [Math.cos((i / RING) * TAU) * r, Math.sin((i / RING) * TAU) * r])
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  const probe = svg.createSVGPoint()
  const solid = (x: number, y: number) => {
    probe.x = x / k + cx
    probe.y = y / k + cy
    return path.isPointInFill(probe)
  }
  const at: Point | undefined = faceX === undefined || faceY === undefined ? undefined : [(faceX - cx) * k, (faceY - cy) * k]
  return bodyOf(ring, findFace(local, solid, at), { d, transform: `scale(${k.toFixed(5)}) translate(${(-cx).toFixed(3)} ${(-cy).toFixed(3)})` })
}

const BALL = presetBody("ball").ring

const mixRing = (a: Point[], b: Point[], t: number) =>
  a.map(([x, y], i): Point => [lerp(x, b[i][0], t), lerp(y, b[i][1], t)])

/** A smooth closed path through a ring: a curve per point, joined at the midpoints. */
function ringPath(ring: Point[]) {
  let d = ""
  ring.forEach(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % RING]
    const mid = `${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`
    d += i ? `Q${x.toFixed(1)} ${y.toFixed(1)} ${mid}` : `M${mid}`
  })
  const [nx, ny] = ring[1]
  return `${d}Q${ring[0][0].toFixed(1)} ${ring[0][1].toFixed(1)} ${((ring[0][0] + nx) / 2).toFixed(1)} ${((ring[0][1] + ny) / 2).toFixed(1)}Z`
}

/** Left and right edge of the body at a height. */
function spanAt(ring: Point[], y: number): [number, number] {
  let left = 0
  let right = 0
  for (let i = 0; i < RING; i++) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[(i + 1) % RING]
    if (ay <= y === by <= y) continue
    const x = ax + ((bx - ax) * (y - ay)) / (by - ay)
    if (x < left) left = x
    if (x > right) right = x
  }
  return [left, right]
}

/* ── Looks ── */

/** One eye: its middle, half its length, half its width and its tilt in degrees (90 is upright). */
type Eye = [x: number, y: number, long: number, wide: number, tilt: number]
type Look = [Eye, Eye]

const LOOKS = {
  up: [[19.6, -41.6, 23, 10.9, 63], [62.5, -49.9, 23.3, 7.7, 63]],
  side: [[-54, -6.5, 27.3, 10, 75], [-5.7, 5.6, 28.5, 10.6, 74]],
  busy: [[4, -13.5, 27.1, 10.5, 77], [51, -19, 25.3, 9.8, 78]],
  down: [[-56, 14, 27.2, 9.6, 76], [-9, 7, 26.4, 10.3, 76]],
  flat: [[0, -3.6, 23, 6.8, 11], [62, 9, 20, 6.8, 13]],
  tired: [[-34, -12, 22.4, 6.8, 8], [30, -2, 21.6, 6.8, 12]],
  glad: [[-14.7, 22, 31, 14.4, 105], [44.6, 30, 31, 13.4, 107]],
  proud: [[-24, -2, 24.7, 10, 104], [27, -6, 24.2, 9.6, 72]],
} satisfies Record<string, Look>

/** Faces for the acts. These keep their own sizes and tilts wherever the eyes rest. */
const FACES = {
  happy: [[-3.9, 1, 24.7, 9, 105.7], [45.9, -11.2, 24.2, 8.6, 53.7]],
  thrilled: [[-53.8, 20.6, 41.1, 14.7, 73.1], [3.7, 4.6, 41.1, 17, 73.4]],
  beaming: [[-6.7, 41.1, 36.8, 17.2, 107.1], [51.3, 48.4, 37.8, 14.6, 110.4]],
  startled: [[-59.6, 15, 24.7, 19.1, 76], [0.7, -1.8, 24.7, 24.6, 76]],
  amazed: [[-51.6, 22.2, 24.7, 20.1, 67.2], [11, 8.2, 24.8, 24.4, 67.2]],
  shy: [[-13.6, 22.9, 16.4, 10.1, 96.9], [34.8, 27.9, 16.5, 9.5, 101.4]],
  cross: [[4.5, -13.3, 27, 10, 50.1], [51.6, -18.8, 25.2, 9.6, 105]],
  sly: [[-24.9, 40.4, 26.6, 11.8, 75.3], [30.2, 30.6, 23.1, 5.4, 162.1]],
  dazed: [[-20.1, -12.3, 20.8, 20.2, 121.8], [38.5, 0.5, 11, 10.2, 89.9]],
} satisfies Record<string, Look>

type LookName = keyof typeof LOOKS | keyof typeof FACES

/** A look, moved to where the eyes rest. */
function lookAt(name: LookName, gaze: "center" | "aside"): Look {
  if (name in FACES) {
    const face: Look = FACES[name as keyof typeof FACES]
    if (gaze === "aside") return face
    const cx = (face[0][0] + face[1][0]) / 2
    const cy = (face[0][1] + face[1][1]) / 2
    return face.map(([x, y, ...rest]) => [x - 0.85 * cx, y - 0.8 * cy, ...rest]) as Look
  }
  const look: Look = LOOKS[name as keyof typeof LOOKS]
  return gaze === "center" ? centred(look) : look
}

function mixLook(a: Look, b: Look, t: number): Look {
  return a.map((eye, i) =>
    eye.map((v, k) => {
      let to = b[i][k]
      // A pill looks the same after half a turn, so take the short way round.
      if (k === 4) to = v + ((((to - v) % 180) + 270) % 180) - 90
      return lerp(v, to, t)
    }),
  ) as Look
}

interface StateSpec {
  looks: LookName[]
  /** How long a look holds, a blink waits and a glance lasts, in ms. */
  hold: [number, number]
  blink: [number, number]
  glance: [number, number]
  /** Lids, 1 open. */
  open: number
}

const STATES: Record<BotState, StateSpec> = {
  idle: { looks: ["up", "side"], hold: [9000, 16000], blink: [6000, 14000], glance: [2500, 5500], open: 1 },
  working: { looks: ["busy", "down"], hold: [1800, 3200], blink: [2800, 5500], glance: [1200, 2400], open: 1 },
  waiting: { looks: ["flat", "tired"], hold: [3500, 6000], blink: [4000, 8000], glance: [3000, 6000], open: 0.86 },
  blocked: { looks: ["up"], hold: [9000, 9000], blink: [9e9, 9e9], glance: [2500, 5000], open: 1 },
  thinking: { looks: ["up"], hold: [9000, 9000], blink: [9e9, 9e9], glance: [2500, 5000], open: 1 },
  done: { looks: ["glad", "proud"], hold: [1400, 2600], blink: [2200, 4500], glance: [2500, 5000], open: 1 },
}

/** The same look from the middle of the face: a hint of where it points, both eyes alike and upright. */
function centred(look: Look): Look {
  const cx = (look[0][0] + look[1][0]) / 2
  const cy = (look[0][1] + look[1][1]) / 2
  const wide = (look[0][3] + look[1][3]) / 2
  const long = (look[0][2] + look[1][2]) / 2
  const gap = Math.max(Math.abs(look[1][0] - look[0][0]) / 2, 25)
  return look.map(([, y, , , tilt], i) => {
    const upright = tilt > 45 ? lerp(tilt, 90, 0.75) : tilt * 0.4
    return [(i ? gap : -gap) + 0.18 * cx, 0.18 * cy - 4 + 0.3 * (y - cy), long, wide, upright]
  }) as Look
}

/** Draws a look back toward the middle of the face until both eyes are on the body. */
function keepInside(ring: Point[], face: Body["face"], look: Look, size: number): Look {
  const cx = (look[0][0] + look[1][0]) / 2
  const cy = (look[0][1] + look[1][1]) / 2
  const scale = clamp(face.room * 1.12, 0.5, 1) * size
  const at = (t: number) => look.map(([x, y, ...rest]) => [x - cx * (1 - t), y - cy * (1 - t), ...rest]) as Look
  const fits = (t: number) =>
    at(t).every(([x, y, long, wide]) => {
      const px = face.x + x * face.room
      const py = face.y + y * face.room
      return [-1, 0, 1].every((side) => {
        const [left, right] = spanAt(ring, py + side * long * scale * 0.8)
        return px - wide * scale > left && px + wide * scale < right
      })
    })
  if (fits(1)) return look
  let near = 0
  let far = 1
  for (let step = 0; step < 7; step++) {
    const middle = (near + far) / 2
    if (fits(middle)) near = middle
    else far = middle
  }
  return at(near)
}

/** Places an eye on the ball the body stands for, `yaw` radians round. */
function placeEye(ring: Point[], face: Body["face"], eye: Eye, o: { yaw: number; pitch: number; dx: number; dy: number; size: number; gap: number; open: number }) {
  const [ex, ey, long, wide, tilt] = eye
  const top = Math.min(...ring.map((p) => p[1]))
  const bottom = Math.max(...ring.map((p) => p[1]))
  const scale = clamp(face.room * 1.12, 0.5, 1) * o.size
  const lean = (tilt * Math.PI) / 180
  // Half the height of the tilted pill, so that it never leaves the body.
  const tall = (Math.abs(Math.sin(lean)) * (long - wide) + wide) * scale + 2
  const level = clamp(face.y + ey * face.room + o.dy * face.room, Math.min(top + tall, 0), Math.max(bottom - tall, 0))
  // Up and down is the same ball, seen from the side.
  const middle = (top + bottom) / 2
  const high = Math.max((bottom - top) / 2, 10)
  const slope = Math.asin(clamp((level - middle) / high, -0.97, 0.97))
  const upright = Math.cos(slope + o.pitch)
  const y = o.pitch === 0 ? level : middle + high * Math.sin(slope + o.pitch)
  const low = o.pitch === 0 ? 1 : clamp(upright / Math.max(Math.cos(slope), 0.2), 0.02, 1.5)
  const [left, right] = spanAt(ring, level)
  const half = Math.max((right - left) / 2, 10)
  // Spread the eyes from their own middle, not from the middle of the body.
  const rest = Math.asin(clamp((face.x + (ex + o.gap) * face.room - (left + right) / 2) / half, -0.97, 0.97))
  const angle = rest + o.yaw
  const facing = Math.cos(angle)
  const narrow = o.yaw === 0 ? 1 : clamp(facing / Math.max(Math.cos(rest), 0.2), 0.02, 1.5)
  let x = (left + right) / 2 + half * Math.sin(angle) + o.dx * face.room * clamp(facing * 2, 0, 1)
  if (o.yaw === 0) {
    const across = (Math.abs(Math.cos(lean)) * (long - wide) + wide) * scale + 2
    if (right - left > across * 2) x = clamp(x, left + across, right - across)
  }
  // The pill is a thick line with round ends. Shut past its own width, the line stands across.
  const shut = Math.max(long * o.open, 1.4)
  const run = Math.max(Math.abs(shut - wide), 0.01)
  return {
    visible: facing > 0.02 && upright > 0.02,
    transform: `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(narrow * scale).toFixed(4)} ${(low * scale).toFixed(4)}) rotate(${tilt.toFixed(2)})`,
    d: shut >= wide ? `M${(-run).toFixed(2)} 0L${run.toFixed(2)} 0` : `M0 ${(-run).toFixed(2)}L0 ${run.toFixed(2)}`,
    stroke: (2 * Math.min(shut, wide)).toFixed(2),
  }
}

const eyeGapShift = (look: Look, i: number, gap: number) => ((i ? 1 : -1) * (look[1][0] - look[0][0]) * (gap - 1)) / 2

/* ── Motion ── */

interface Spring {
  x: number
  v: number
  to: number
  rate: number
  damping: number
}

const spring = (x: number, rate: number, damping = 1): Spring => ({ x, v: 0, to: x, rate, damping })

function advance(s: Spring, dt: number) {
  s.v += (-2 * s.damping * s.rate * s.v - s.rate * s.rate * (s.x - s.to)) * dt
  s.x += s.v * dt
}

/** The celebration: a short wind-up, nine turns, and a dizzy stop. */
const TURNS = 9 * TAU
const CRUISE = (TURNS + 0.5) / 2.4625
function celebration(t: number) {
  if (t < 0.24) return -0.25 * (1 - Math.cos((t / 0.24) * Math.PI))
  if (t < 0.54) return -0.5 + (CRUISE * (t - 0.24) ** 2) / 0.6
  if (t < 2.54) return -0.5 + CRUISE * (t - 0.39)
  if (t < 3.79) return -0.5 + CRUISE * 2.15 + (1.25 * CRUISE * (1 - (1 - (t - 2.54) / 1.25) ** 4)) / 4
  return TURNS
}

/* ── Acts: moves that play once, on top of the state ── */

type ActKind = "spin" | "double" | "hop" | "twirl" | "backflip" | "frontflip" | "dizzy" | "nod" | "shake" | "wink" | "confetti" | "party"

/** What each press plays, in turn. */
const PRESS: ActKind[] = ["spin", "hop", "backflip", "nod", "double", "wink", "dizzy", "confetti", "frontflip", "shake", "twirl"]
/** What a change of body plays, in turn. */
const CHANGE: ActKind[] = ["spin", "double", "twirl", "dizzy", "confetti"]
/** The face each act puts on. */
const FACE_OF: Record<ActKind, LookName | null> = {
  spin: "happy",
  double: "thrilled",
  hop: "beaming",
  twirl: "happy",
  backflip: "startled",
  frontflip: "amazed",
  dizzy: "dazed",
  nod: "shy",
  shake: "cross",
  wink: "sly",
  confetti: "thrilled",
  party: null,
}
/** Acts that send ribbons round on three circles, not one. */
const WIDE: ActKind[] = ["double", "party"]

const REST = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, eyes: 0, open: 1, stretch: 1, over: false }

/** A turn that eases in like a spring settling. */
const settle = (t: number) => 1 - (1 + 6.2 * t) * Math.exp(-6.2 * t)

/** Four hops, each lower and shorter. */
const HOPS = [
  [42, 0.5],
  [24.5, 0.382],
  [12.3, 0.27],
  [5.3, 0.177],
]
const HOP_TIME = 1.329
function hops(t: number) {
  if (t < 0 || t >= HOP_TIME) return { y: 0, stretch: 1 }
  let start = 0
  for (const [height, time] of HOPS) {
    if (t < start + time) {
      const p = (t - start) / time
      // Flat for a moment on landing, long on the way.
      const ground = Math.max(0, 1 - Math.min(p, 1 - p) / 0.14)
      return { y: -4 * height * p * (1 - p), stretch: 1 + (height / 42) * (0.05 - 0.17 * ground * (start || p > 0.5 ? 1 : 0.4)) }
    }
    start += time
  }
  return { y: 0, stretch: 1 }
}

/** Where an act has the bot after `t` seconds. `way` is 1 or -1. */
function actAt(kind: ActKind, t: number, way: number): typeof REST {
  switch (kind) {
    case "spin":
    case "confetti":
      return { ...REST, yaw: TAU * way * settle(t), over: t > 1.6 }
    case "double":
      return { ...REST, yaw: 2 * TAU * way * settle(t), over: t > 1.7 }
    case "hop":
      return { ...REST, ...hops(t), over: t > HOP_TIME }
    case "twirl":
      return { ...REST, ...hops(t - 0.7), yaw: TAU * way * inOutCubic(clamp(t / 0.7, 0, 1)), over: t > 0.7 + HOP_TIME }
    case "backflip":
    case "frontflip": {
      // Crouch, go over in the air, land on a soft spring.
      const crouch = Math.sin(clamp(t / 0.2, 0, 1) * Math.PI)
      const p = clamp((t - 0.16) / 0.68, 0, 1)
      const landed = Math.max(t - 0.84, 0)
      const give = t > 0.84 ? Math.sin(landed * 17) * Math.exp(-landed * 7) : 0
      return {
        ...REST,
        pitch: (kind === "backflip" ? -1 : 1) * TAU * smooth(p),
        y: -4 * 50 * p * (1 - p) + 5 * crouch,
        stretch: 1 - 0.1 * crouch + 0.08 * Math.sin(p * Math.PI) - 0.2 * give,
        over: t > 1.5,
      }
    }
    case "dizzy": {
      const spun = 1.03
      if (t < spun) return { ...REST, yaw: 3 * TAU * way * (t / spun) ** 2 }
      const s = t - spun
      const left = Math.max(1 - s / 1.5, 0) ** 1.3
      return {
        ...REST,
        roll: 17 * Math.sin(10 * s) * way * left,
        x: 8.7 * Math.sin(10 * s + 1.2) * way * left,
        y: 2.6 * Math.sin(20 * s) * left,
        open: 1 - (0.5 - 0.14 * Math.sin(21 * s)) * left,
        over: s > 1.5,
      }
    }
    case "nod": {
      // Looks down, nods twice, comes back up.
      const down = smooth(clamp(t / 0.22, 0, 1)) * smooth(clamp((1.35 - t) / 0.3, 0, 1))
      const beat = Math.max(0, Math.sin((t - 0.2) * 11)) * down
      return { ...REST, pitch: 0.42 * down + 0.2 * beat, y: 3 * down + 3 * beat, stretch: 1 - 0.035 * down - 0.03 * beat, over: t > 1.35 }
    }
    case "shake": {
      const left = Math.max(1 - t / 1.1, 0)
      return { ...REST, yaw: 0.62 * Math.sin(t * 15) * way * left, roll: 3 * Math.sin(t * 15 - 0.6) * way * left, over: t > 1.1 }
    }
    case "wink": {
      const lean = smooth(clamp(t / 0.2, 0, 1)) * smooth(clamp((0.95 - t) / 0.3, 0, 1))
      return { ...REST, roll: 13 * way * lean, y: -3 * lean, over: t > 0.95 }
    }
    case "party": {
      const turned = celebration(t)
      const dizzy = t < 2.54 ? 0 : t < 3.79 ? clamp((t - 3.04) / 0.75, 0, 1) ** 2 : Math.max(1 - (t - 3.79) / 1.7, 0) ** 1.6
      const s = Math.max(t - 2.54, 0)
      return {
        ...REST,
        yaw: turned * way,
        roll: ((turned / TURNS) * 1080 + 11 * Math.sin(9.2 * s) * dizzy) * way,
        x: 5.2 * (Math.cos(9.2 * s) - 1) * way * dizzy,
        y: 2.3 * Math.sin(18.4 * s) * dizzy,
        eyes: 11 * Math.sin(11.5 * s) * way * dizzy,
        open: 1.1 - 0.4 * dizzy,
        over: t >= 5.49,
      }
    }
  }
}

/** An angle by its short way to zero, so that nothing unwinds whole turns. */
const shortWay = (angle: number) => angle - TAU * Math.round(angle / TAU)

const CONFETTI = ["#f9705c", "#5b95f0", "#3fbe86", "#f5b13f", "#9a72ee", "#35c3bd"]

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  turn: number
  age: number
  life: number
  el: SVGRectElement
}

interface Ribbon {
  /** Which launch it belongs to. */
  set: number
  angle: number
  drift: number
  tilt: number
  roll: number
  radius: number
  follow: number
  carry: number
  arc: number
  width: number
  hue: number
  hueSpan: number
  hueDrift: number
  age: number
  /** 0 flying, 1 drawn back in. */
  gone: number
  tail: { x: number; y: number; angle: number; near: number }[]
  back: SVGPathElement
  front: SVGPathElement
  paint: SVGLinearGradientElement
}

/** The band along a tail, thin at its end, as one path for the near side and one for the far side. */
function bandPaths(tail: Ribbon["tail"], width: number) {
  const last = tail.length - 1
  const sides = tail.map((p, i) => {
    const a = tail[Math.max(i - 1, 0)]
    const b = tail[Math.min(i + 1, last)]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const w = (width * (0.5 + (0.5 * i) / last)) / 2
    return [(-(b.y - a.y) / len) * w, ((b.x - a.x) / len) * w, w]
  })
  const at = (i: number, side: 1 | -1) => `${(tail[i].x + sides[i][0] * side).toFixed(1)} ${(tail[i].y + sides[i][1] * side).toFixed(1)}`
  const cap = (i: number) => `A${sides[i][2].toFixed(1)} ${sides[i][2].toFixed(1)} 0 0 0 `
  const out = { front: "", back: "" }
  for (let i = 0; i <= last; ) {
    const near = tail[i].near >= 0
    let end = i
    while (end < last && tail[end + 1].near >= 0 === near) end++
    const from = Math.max(i - 1, 0)
    const to = Math.min(end + 1, last)
    if (to > from) {
      let d = `M${at(from, 1)}`
      for (let k = from + 1; k <= to; k++) d += `L${at(k, 1)}`
      d += (to === last ? cap(to) : "L") + at(to, -1)
      for (let k = to - 1; k >= from; k--) d += `L${at(k, -1)}`
      if (from === 0) d += cap(0) + at(0, 1)
      out[near ? "front" : "back"] += `${d}Z`
    }
    i = end + 1
  }
  return out
}

/** The stem of the exclamation mark, from its middle: wide and round at the top, narrow at the bottom. */
const STEM = "M-13.1 -28.9A13.1 13.1 0 0 1 13.1 -28.9L7.4 34.6A7.4 7.4 0 0 1 -7.4 34.6Z"

type Mark = "dots" | "bang"
const MARK_OF: Partial<Record<BotState, Mark>> = { thinking: "dots", blocked: "bang" }
/** The body's radius as part of a mark, and how much closer a small bot shows it. */
const MARK_RADIUS: Record<Mark, number> = { dots: 19.25, bang: 11.4 }
const MARK_ZOOM: Record<Mark, number> = { dots: 1.5, bang: 1.28 }
const FRAME = 113.3

interface Live {
  state: BotState
  body: Body
  ribbons: "rainbow" | "body" | "none"
  gaze: "center" | "aside"
  ribbonColor?: string
  color: string
  eyeSize: number
  eyeGap: number
  speed: number
  interactive: boolean
}

function startBot(svg: SVGSVGElement, id: string, seed: number, live: { current: Live }) {
  const part = <T extends SVGElement>(name: string) => svg.querySelector<T>(`[data-part="${name}"]`)!
  const root = part<SVGGElement>("root")
  const head = part<SVGPathElement>("head")
  const clip = part<SVGPathElement>("clip")
  const eyes = [part<SVGPathElement>("eye-0"), part<SVGPathElement>("eye-1")]
  const dots = [part<SVGCircleElement>("dot-0"), part<SVGCircleElement>("dot-1")]
  const stem = part<SVGPathElement>("stem")
  const behind = part<SVGGElement>("behind")
  const before = part<SVGGElement>("before")

  const media = window.matchMedia("(prefers-reduced-motion: reduce)")
  let random = (Math.floor(seed * 7919) >>> 0) + 1
  const rand = (lo = 0, hi = 1) => {
    random = (random + 0x6d2b79f5) >>> 0
    let t = Math.imul(random ^ (random >>> 15), random | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return lo + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo)
  }
  const either = () => (rand() < 0.5 ? -1 : 1)

  const roll = spring(0, 5, 0.9)
  const shiftX = spring(0, 3.5)
  const shiftY = spring(0, 4)
  const stretch = spring(1, 10, 0.8)
  const lids = spring(1, 26)
  const lookX = spring(0, 13)
  const lookY = spring(0, 13)
  const aimX = spring(0, 10)
  const aimY = spring(0, 10)
  const lookMix = spring(1, 7)
  const melt = spring(0, 14)
  const markMix = spring(1, 11)
  const morph = spring(1, 10)
  const facing = spring(0, 14)
  /** What is left of an act that was cut short. */
  const leftYaw = spring(0, 6.2)
  const leftPitch = spring(0, 9)
  const leftRoll = spring(0, 9)
  const leftY = spring(0, 9)
  const springs = [roll, shiftX, shiftY, stretch, lids, lookX, lookY, aimX, aimY, lookMix, melt, markMix, morph, facing, leftYaw, leftPitch, leftRoll, leftY]

  /** The bot's own clock, in ms, and when the state began on it. */
  let now = 0
  let began = 0
  let state: BotState | null = null
  let body = live.current.body
  let fromRing = body.ring
  let fromFace = body.face
  let look: LookName = STATES[live.current.state].looks[0]
  let fromLook = lookAt(look, live.current.gaze)
  let mark: Mark | null = null
  let oldMark: Mark | null = null
  let markBegan = 0
  let act: { kind: ActKind; at: number; way: number } | null = null
  let presses = 0
  let launches = 0
  let partied = 0
  let changes = 0
  let pieces: Piece[] = []
  let lidQueue: { at: number; to: number }[] = []
  let next = { look: 0, blink: 0, glance: 0, spin: 0, party: 0, wink: rand(4500, 10000) }
  let wink = { at: -1e9, eye: 0, time: 320 }
  let ribbons: Ribbon[] = []
  let ribbonCount = 0
  let waitingRibbons: { at: number; i: number; hoop: number; hoops: number }[] = []
  let hoops: { tilt: number; roll: number }[] = []
  let baseHue = 0
  let launched = false
  let lastYaw = 0
  let width = 0
  let lastPath = ""

  /** Ends the act where it is; what is left of its turn settles on springs. */
  const endAct = () => {
    if (!act) return
    const pose = actAt(act.kind, (now - act.at) / 1000, act.way)
    leftYaw.x = shortWay(leftYaw.x + pose.yaw)
    leftPitch.x = shortWay(leftPitch.x + pose.pitch)
    leftRoll.x += (shortWay((pose.roll * Math.PI) / 180) * 180) / Math.PI
    leftY.x += pose.y
    act = null
  }
  const play = (kind: ActKind, faced: boolean) => {
    if (media.matches) return
    endAct()
    act = { kind, at: now, way: kind === "party" || rand() < 0.5 ? either() : 1 }
    const face = faced ? FACE_OF[kind] : null
    if (face) {
      setLook(face, 16)
      next.look = now + (kind === "dizzy" ? 2300 : 1500)
    } else if (look in FACES) next.look = now
    if (kind === "confetti") throwConfetti()
  }
  const setLook = (name: LookName, rate = 7) => {
    if (name === look) return
    fromLook = mixLook(fromLook, lookAt(look, live.current.gaze), clamp(lookMix.x, 0, 1))
    look = name
    Object.assign(lookMix, { x: 0, v: 0, to: 1, rate })
  }
  const blink = () => {
    lidQueue = [
      { at: now, to: 0.05 },
      { at: now + 150, to: 1.08 },
      { at: now + 300, to: 1 },
    ]
    if (rand() < 0.14) lidQueue.push({ at: now + 370, to: 0.05 }, { at: now + 480, to: 1 })
  }

  function enter(to: BotState) {
    const first = state === null
    state = to
    began = now
    const spec = STATES[to]
    setLook(spec.looks[0], 8)
    if (!first) blink()
    next = {
      ...next,
      look: now + rand(...spec.hold),
      blink: now + rand(1500, spec.blink[0]),
      glance: now + rand(500, 1400),
      spin: now + rand(1200, 2400),
      party: now + 140,
    }
    partied = 0
    if (act?.kind === "party" || (act && to === "done")) endAct()
    const wanted = MARK_OF[to] ?? null
    if (wanted && wanted !== mark) {
      oldMark = mark && melt.x > 0.02 ? mark : null
      Object.assign(markMix, { x: oldMark ? 0 : 1, v: 0 })
      mark = wanted
      markBegan = now
    }
    // Every time the body melts or comes back it turns half round, and always lands facing us.
    if ((melt.to === 1) !== !!wanted) facing.to += Math.PI
    melt.to = wanted ? 1 : 0
  }

  function targets() {
    const t = now / 1000
    const age = (now - began) / 1000
    const spec = STATES[state!]
    let open = spec.open
    switch (state) {
      case "idle":
        roll.to = 1.5 * Math.sin(0.5 * t) + 0.6 * Math.sin(0.17 * t)
        shiftX.to = 0.9 * Math.sin(0.27 * t)
        shiftY.to = 1.05 * Math.sin(0.85 * t)
        stretch.to = 1 + 0.007 * Math.sin(0.85 * t)
        break
      case "working": {
        const beat = Math.sin(t * Math.PI * 3.2)
        roll.to = 4 + 2.5 * beat
        shiftX.to = 2.6
        shiftY.to = 1.3 + 2.6 * Math.max(0, beat)
        stretch.to = 1 - 0.02 * Math.max(0, beat)
        if (now >= next.spin) {
          if (!act) play("spin", false)
          next.spin = now + rand(5000, 8000)
        }
        break
      }
      case "waiting": {
        // Slumped, with a sigh every few seconds.
        const sigh = Math.sin(clamp((age % 5.2) / 0.6 - 3, 0, 1) * Math.PI)
        roll.to = -3 + 4 * Math.sin(0.25 * t)
        shiftX.to = 3.5 * Math.sin(0.2 * t)
        shiftY.to = 4.4 + 1.3 * Math.sin(0.35 * t) + 2.6 * sigh
        stretch.to = 0.99 + 0.06 * sigh
        break
      }
      case "done":
        roll.to = 0
        shiftX.to = 0
        shiftY.to = -2.2 * Math.abs(Math.sin(1.6 * t))
        stretch.to = 1
        // Without its ribbons the long spin is a blank ball turning, so it stops at once.
        if (live.current.ribbons === "none" && act?.kind === "party") endAct()
        if (now >= next.party && !act) {
          // One celebration, then small signs of joy.
          const calm = partied > 0 || live.current.ribbons === "none"
          play(calm ? (partied % 2 ? "hop" : "twirl") : "party", calm)
          partied++
          next.party = now + (calm ? rand(4000, 7000) : 8500)
        }
        break
      default:
        roll.to = shiftX.to = shiftY.to = 0
        stretch.to = 1
    }
    if (now >= next.look) {
      const looks: LookName[] = spec.looks
      setLook(looks[(looks.indexOf(look) + 1) % looks.length], 6)
      next.look = now + rand(...spec.hold)
    }
    if (now >= next.blink) {
      blink()
      next.blink = now + rand(...spec.blink)
    }
    if (now >= next.glance) {
      const wide = state === "waiting" ? rand(0.7, 1) * either() : state === "idle" ? 0 : rand(-0.4, 0.4)
      lookX.to = 13 * wide
      lookY.to = 8 * (state === "working" ? rand(0.4, 1) : state === "waiting" ? rand(0.2, 0.6) : state === "idle" ? 0 : rand(-0.3, 0.3))
      next.glance = now + rand(...spec.glance)
    }
    if (state === "idle" && now >= next.wink) {
      wink = { at: now, eye: rand() < 0.5 ? 0 : 1, time: 320 }
      next.wink = now + rand(4500, 10000)
    }
    while (lidQueue.length && now >= lidQueue[0].at) open = lids.to = lidQueue.shift()!.to
    if (!lidQueue.length) lids.to = open
  }

  function addRibbon(yaw: number, way: number, job: { i: number; hoop: number; hoops: number }) {
    const el = <K extends "path" | "linearGradient" | "stop">(name: K) => document.createElementNS("http://www.w3.org/2000/svg", name)
    const paint = el("linearGradient")
    const name = `${id}-r${ribbonCount++}`
    paint.id = name
    paint.setAttribute("gradientUnits", "userSpaceOnUse")
    for (let i = 0; i < 5; i++) {
      const stop = el("stop")
      stop.setAttribute("offset", String(i / 4))
      paint.append(stop)
    }
    const back = el("path")
    const front = el("path")
    for (const path of [back, front]) path.setAttribute("fill", `url(#${name})`)
    behind.append(paint, back)
    before.append(front)
    const lane = Math.floor(job.i / job.hoops)
    ribbons.push({
      set: launches,
      angle: yaw - rand(0, 0.18),
      drift: way * rand(0.5, 1.1),
      tilt: hoops[job.hoop].tilt + rand(-0.04, 0.04),
      roll: hoops[job.hoop].roll + rand(-0.05, 0.05),
      radius: live.current.body.belt * 1.015 + lane * (job.hoops > 1 ? 16 : 9) + rand(-1.3, 1.3),
      follow: rand(0.74, 0.94),
      carry: 0,
      arc: rand(2.2, 3.4),
      width: rand(5.4, 7.6) * 1.7,
      hue: baseHue + (360 * job.i) / (job.hoops * 3) + rand(-14, 14),
      hueSpan: rand(45, 95) * either(),
      hueDrift: rand(18, 42) * either(),
      age: 0,
      gone: 0,
      tail: [],
      back,
      front,
      paint,
    })
  }

  function throwConfetti() {
    const { ribbons: kind, ribbonColor, color } = live.current
    if (kind === "none") return
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + rand(-0.35, 0.35)
      const speed = rand(170, 340)
      const el = document.createElementNS("http://www.w3.org/2000/svg", "rect")
      el.setAttribute("fill", ribbonColor ?? (kind === "body" ? color : CONFETTI[Math.floor(rand(0, 6))]))
      before.append(el)
      const from = live.current.body.belt * rand(0.85, 1)
      pieces.push({
        x: Math.cos(a) * from,
        y: Math.sin(a) * from,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - rand(20, 70),
        size: rand(3.4, 7),
        turn: rand(0, 360),
        age: 0,
        life: rand(0.5, 0.95),
        el,
      })
    }
  }

  function flyConfetti(dt: number) {
    pieces = pieces.filter((p) => {
      p.age += dt
      const k = p.age / p.life
      if (k >= 1) {
        p.el.remove()
        return false
      }
      const drag = 0.94 ** (60 * dt)
      p.vx *= drag
      p.vy = p.vy * drag + 40 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const size = p.size * (1 - 0.4 * k)
      // Long while it flies fast, round when it slows down.
      const long = Math.max(size, Math.min(Math.hypot(p.vx, p.vy) * 0.05, 14))
      const lean = Math.hypot(p.vx, p.vy) > 60 ? (Math.atan2(p.vy, p.vx) * 180) / Math.PI : p.turn
      for (const [name, value] of Object.entries({ x: -long, y: -size, width: 2 * long, height: 2 * size, rx: size })) p.el.setAttribute(name, value.toFixed(1))
      p.el.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${lean.toFixed(1)})`)
      p.el.setAttribute("opacity", (k < 0.1 ? k * 10 : (1 - (k - 0.1) / 0.9) ** 1.7).toFixed(3))
      return true
    })
  }

  const drop = (r: Ribbon) => [r.back, r.front, r.paint].forEach((el) => el.remove())

  function flyRibbons(dt: number, yaw: number) {
    let step = yaw - lastYaw
    lastYaw = yaw
    if (Math.abs(step) > 1.2) step = 0
    const pace = dt > 0 ? step / dt : 0
    const off = live.current.ribbons === "none"
    // A nod or a shake is quick too, but it is not a turn.
    const quick = Math.abs(pace) >= 0.9 && !off && act?.kind !== "nod" && act?.kind !== "shake"
    if (quick && !launched && Math.abs(pace) >= 5) {
      // Fast enough: a fresh set leaves, one after the other.
      launched = true
      launches++
      const many = act && WIDE.includes(act.kind) ? 3 : 1
      // A flip sends them over the top, not round the sides.
      const flip = act?.kind === "backflip" || act?.kind === "frontflip"
      const lean = rand(-0.85, 0.85) * (flip ? 0.4 : 1) + (flip ? Math.PI / 2 : 0)
      hoops = Array.from({ length: many }, (_, i) => ({ tilt: rand(0.16, 0.5), roll: lean + (i * Math.PI) / many + rand(-0.12, 0.12) }))
      baseHue = rand(0, 360)
      waitingRibbons = Array.from({ length: many > 1 ? 9 : 4 }, (_, i) => ({ at: now + i * rand(55, 105), i, hoop: i % many, hoops: many }))
    }
    if (!quick) {
      launched = false
      waitingRibbons = []
    }
    while (waitingRibbons.length && now >= waitingRibbons[0].at) addRibbon(yaw, Math.sign(pace) || 1, waitingRibbons.shift()!)

    const small = clamp((340 / Math.max(width, 1)) ** 0.7, 1, 2.6)
    ribbons = ribbons.filter((r) => {
      r.age += dt
      // Only the newest set stays while the bot turns. The older ones leave.
      r.gone = clamp(r.gone + (quick && r.set === launches ? -dt / 0.35 : dt / 0.5), 0, 1)
      if (off || r.gone >= 1) {
        drop(r)
        return false
      }
      if (quick) {
        r.carry = pace * r.follow
        r.angle += step * r.follow + r.drift * dt
      } else {
        r.angle += (r.carry + r.drift) * dt
        r.carry *= Math.exp(-2.6 * dt)
        r.drift *= Math.exp(-2.6 * dt)
      }
      const on = (angle: number) => {
        const x = r.radius * Math.sin(angle)
        const y = -r.radius * Math.cos(angle) * Math.sin(r.tilt)
        return {
          x: x * Math.cos(r.roll) - y * Math.sin(r.roll),
          y: x * Math.sin(r.roll) + y * Math.cos(r.roll),
          angle,
          near: Math.cos(angle) * Math.cos(r.tilt),
        }
      }
      // Fill the way since the last frame, then cut the tail to length.
      if (!r.tail.length) r.tail.push(on(r.angle))
      const from = r.tail[r.tail.length - 1].angle
      const pieces = Math.min(Math.ceil(Math.abs(r.angle - from) / 0.09), 24)
      for (let i = 1; i <= pieces; i++) r.tail.push(on(lerp(from, r.angle, i / pieces)))
      const reach = r.arc * (1 - smooth(r.gone))
      while (r.tail.length > 2 && Math.abs(r.angle - r.tail[1].angle) > reach) r.tail.shift()
      if (r.tail.length > 1 && Math.abs(r.angle - r.tail[0].angle) > reach) r.tail[0] = on(r.angle - Math.sign(r.angle - r.tail[0].angle) * reach)
      if (r.tail.length > 48) r.tail.splice(0, r.tail.length - 48)
      if (r.tail.length < 2) return true
      const [tip, end] = [r.tail[r.tail.length - 1], r.tail[0]]

      let run = 0
      for (let i = 1; i < r.tail.length; i++) run += Math.hypot(r.tail[i].x - r.tail[i - 1].x, r.tail[i].y - r.tail[i - 1].y)
      const grow = smooth(clamp(r.age / 0.34, 0, 1)) * (1 - 0.72 * r.gone ** 2)
      const band = bandPaths(r.tail, Math.min(Math.max(r.width * (0.72 + 0.28 * clamp(tip.near, 0, 1)) * small * grow, 0.5), run * 0.34))
      r.back.setAttribute("d", band.back)
      r.front.setAttribute("d", band.front)
      const alpha = clamp(r.age / 0.26, 0, 1).toFixed(2)
      r.back.setAttribute("opacity", alpha)
      r.front.setAttribute("opacity", alpha)
      const { ribbons: kind, ribbonColor, color } = live.current
      Array.from(r.paint.children).forEach((stop, i) => {
        const k = i / 4
        const hue = (((r.hue + r.hueDrift * r.age + r.hueSpan * k) % 360) + 360) % 360
        const tint = ribbonColor ?? (kind === "body" ? color : null)
        // One colour, from a deeper shade to a lighter one.
        const shade = Math.sin(r.hue + k * 2.4)
        const mixed = `color-mix(in oklab, ${tint} ${(100 - 38 * Math.abs(shade)).toFixed(0)}%, ${shade > 0 ? "white" : "black"})`
        stop.setAttribute("style", `stop-color:${tint ? mixed : `hsl(${hue.toFixed(0)} 56% ${(56 + 11 * k).toFixed(0)}%)`}`)
      })
      r.paint.setAttribute("x1", end.x.toFixed(1))
      r.paint.setAttribute("y1", end.y.toFixed(1))
      r.paint.setAttribute("x2", tip.x.toFixed(1))
      r.paint.setAttribute("y2", tip.y.toFixed(1))
      return true
    })
  }

  function frame(dt: number) {
    const still = media.matches
    const props = live.current
    now += dt * 1000
    if (props.state !== state) enter(props.state)
    if (props.body !== body) {
      const t = inOutCubic(clamp(morph.x, 0, 1))
      fromRing = mixRing(fromRing, body.ring, t)
      fromFace = { x: lerp(fromFace.x, body.face.x, t), y: lerp(fromFace.y, body.face.y, t), room: lerp(fromFace.room, body.face.room, t) }
      body = props.body
      Object.assign(morph, { x: 0, v: 0, to: 1 })
      if (melt.to === 0) play(CHANGE[changes++ % CHANGE.length], false)
    }
    if (still) {
      act = null
      lidQueue = []
      Object.assign(lids, { to: STATES[state!].open })
      roll.to = shiftX.to = shiftY.to = lookX.to = lookY.to = 0
      stretch.to = 1
      facing.x = facing.to = 0
      for (const s of springs) Object.assign(s, { x: s.to, v: 0 })
    } else {
      targets()
      const steps = Math.max(1, Math.ceil(dt * 120))
      for (let i = 0; i < steps; i++) {
        for (const s of springs) advance(s, dt / steps)
      }
    }

    // How far round the bot is, and what the act adds.
    let pose = REST
    if (act) {
      pose = actAt(act.kind, (now - act.at) / 1000, act.way)
      if (pose.over) {
        act = null
        pose = REST
      }
    }
    const tiny = (v: number) => (Math.abs(v) < 0.002 ? 0 : v)
    const yaw = pose.yaw + tiny(leftYaw.x)
    const pitch = pose.pitch + tiny(leftPitch.x)

    const melted = clamp(melt.x, 0, 1)
    const settled = clamp(markMix.x, 0, 1)
    const weight = (name: Mark) => (name === mark ? melted * settled : name === oldMark ? melted * (1 - settled) : 0)
    const bodyYaw = yaw + (Math.abs(facing.to - facing.x) > 0.01 ? facing.x - facing.to : 0)

    // The body: its shape, or on its way to the ball of a mark.
    const morphing = inOutCubic(clamp(morph.x, 0, 1))
    const shape = morphing < 1 ? mixRing(fromRing, body.ring, morphing) : body.ring
    const face =
      morphing < 1
        ? { x: lerp(fromFace.x, body.face.x, morphing), y: lerp(fromFace.y, body.face.y, morphing), room: lerp(fromFace.room, body.face.room, morphing) }
        : body.face
    const rounding = inOutCubic(clamp(melted / 0.62, 0, 1))
    const exact = rounding === 0 && morphing > 0.998 ? body.exact : undefined
    const d = exact?.d ?? ringPath(rounding ? mixRing(shape, BALL, rounding) : shape)
    if (d !== lastPath) {
      for (const el of [head, clip]) {
        el.setAttribute("d", d)
        el.setAttribute("transform", exact?.transform ?? "")
      }
      lastPath = d
    }

    // The dots pass a hop along; the middle one is the body itself.
    const hop = (i: number) => {
      let away = Math.abs((((now - markBegan) / 1400 + 0.119) % 1) - i / 3)
      away = Math.min(away, 1 - away)
      const k = still ? 1 : Math.exp((-away * away) / 0.045)
      return { lift: still ? 0 : 7.9 * k, pop: still ? 1 : 0.84 + 0.22 * k, tone: still ? 1 : 0.5 + 0.5 * k }
    }
    const [asDots, asBang] = [weight("dots"), weight("bang")]
    const middle = hop(1)
    const knock = Math.exp(-(((now - began) / 1000) % 2.2) * 5.5) * (still ? 0 : 1)
    const radius = mark ? lerp(oldMark ? MARK_RADIUS[oldMark] : MARK_RADIUS[mark], MARK_RADIUS[mark], settled) : 0
    const share = melted ? asDots / melted : 0
    const ball = (radius / 100) * lerp(1, middle.pop, share) * (1 + 0.04 * knock * asBang)
    const whole = 1 - melted
    const x = (shiftX.x + pose.x) * whole
    const y = (shiftY.x + pose.y + leftY.x) * whole - middle.lift * asDots + 50.8 * asBang
    // Squash from the feet, not from the middle.
    const feet = (1 - pose.stretch) * 96 * whole
    const turn = (roll.x + pose.roll + leftRoll.x) * whole
    // Seen from the side a shape is a little slimmer; a ball is not.
    const slim = 1 - 0.3 * (1 - body.face.room) * Math.sin(bodyYaw) ** 2
    root.setAttribute(
      "transform",
      `translate(${x.toFixed(2)} ${(y + feet).toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${((whole * (2 - pose.stretch) + ball * melted) * slim).toFixed(4)} ${(stretch.x * pose.stretch * whole + ball * melted).toFixed(4)})`,
    )
    root.setAttribute("opacity", (1 - (1 - middle.tone) * asDots).toFixed(3))

    dots.forEach((dot, i) => {
      const p = clamp((asDots - 0.12 * i) / (1 - 0.12 * i), 0, 1)
      const h = hop(i * 2)
      dot.setAttribute("cx", ((i ? 1 : -1) * 54.3 * outBack(p)).toFixed(1))
      dot.setAttribute("cy", (-h.lift * asDots).toFixed(1))
      dot.setAttribute("r", (p > 0.004 ? 19.6 * outCubic(p) * h.pop : 0).toFixed(2))
      dot.setAttribute("opacity", (outCubic(p) * h.tone).toFixed(3))
    })
    const grown = outCubic(clamp(1.1 * asBang, 0, 1))
    stem.setAttribute("opacity", clamp(1.5 * asBang - 0.2, 0, 1).toFixed(3))
    stem.setAttribute(
      "transform",
      `translate(0 ${(-22.8 - (1 - grown) * 61).toFixed(1)}) rotate(${(2.2 * Math.sin(((now - began) / 1000) * 42) * knock).toFixed(2)} 0 -65) scale(${clamp(1.2 * asBang, 0, 1).toFixed(3)})`,
    )

    // The eyes.
    const looking = keepInside(shape, face, mixLook(fromLook, lookAt(look, props.gaze), clamp(lookMix.x, 0, 1)), props.eyeSize)
    const t = now / 1000
    const calm = props.interactive && aiming ? 0.2 : 1
    eyes.forEach((el, i) => {
      let open = Math.max(lids.x * pose.open, 0.04)
      const since = (now - wink.at) / wink.time
      if (i === wink.eye && since < 1) open = Math.max(open * (since < 0.42 ? 1 - since / 0.42 : (since - 0.42) / 0.58), 0.05)
      const at = placeEye(shape, face, looking[i], {
        yaw: bodyYaw,
        pitch,
        dx: (still ? 0 : 1.2 * Math.sin(0.42 * t + i) + 0.4 * Math.sin(t + 2 * i)) + lookX.x * calm + aimX.x + pose.eyes,
        dy: (still ? 0 : 0.8 * Math.sin(0.58 * t + i)) + lookY.x * calm + aimY.x,
        size: props.eyeSize,
        gap: eyeGapShift(looking, i, props.eyeGap),
        open,
      })
      el.style.display = at.visible && melted < 0.5 ? "" : "none"
      if (!at.visible) return
      el.setAttribute("transform", at.transform)
      el.setAttribute("d", at.d)
      el.setAttribute("stroke-width", at.stroke)
    })

    if (still) {
      ribbons.forEach(drop)
      ribbons = []
      pieces.forEach((p) => p.el.remove())
      pieces = []
    } else {
      flyRibbons(dt, yaw + pitch)
      flyConfetti(dt)
    }

    // A mark is small, so a small bot moves in on it.
    const zoomOf = (name: Mark | null) => (name ? MARK_ZOOM[name] : 1)
    const near = 1 - smooth(clamp((width - 44) / 90, 0, 1))
    const zoom = 1 + (lerp(zoomOf(oldMark ?? mark), zoomOf(mark), settled) - 1) * melted * near
    const half = FRAME / zoom
    svg.setAttribute("viewBox", `${(-half).toFixed(2)} ${(-half).toFixed(2)} ${(2 * half).toFixed(2)} ${(2 * half).toFixed(2)}`)
  }

  let aiming = false
  const onMove = (event: PointerEvent) => {
    if (!live.current.interactive) return
    const box = svg.getBoundingClientRect()
    aiming = true
    aimX.to = 34 * clamp((event.clientX - box.left - box.width / 2) / (box.width * 1.2), -1, 1)
    aimY.to = 24 * clamp((event.clientY - box.top - box.height / 2) / (box.height * 1.2), -1, 1)
  }
  const onLeave = () => {
    aiming = false
    aimX.to = aimY.to = 0
  }
  const onPress = () => {
    if (!live.current.interactive) return
    if (melt.to === 0) play(PRESS[presses++ % PRESS.length], true)
    // A mark has no face: it knocks again.
    else began = now
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return
    event.preventDefault()
    onPress()
  }
  window.addEventListener("pointermove", onMove, { passive: true })
  document.documentElement.addEventListener("pointerleave", onLeave)
  svg.addEventListener("pointerdown", onPress)
  svg.addEventListener("keydown", onKey)

  let request = 0
  let last = 0
  const tick = (time: number) => {
    const dt = last ? clamp((time - last) / 1000, 0, 0.1) : 0
    last = time
    frame(dt * live.current.speed)
    request = requestAnimationFrame(tick)
  }
  // Out of sight, it rests.
  const sight = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(request)
    last = 0
    if (entry.isIntersecting) request = requestAnimationFrame(tick)
  })
  sight.observe(svg)
  const sizes = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
  })
  sizes.observe(svg)
  width = svg.getBoundingClientRect().width

  return () => {
    cancelAnimationFrame(request)
    sight.disconnect()
    sizes.disconnect()
    window.removeEventListener("pointermove", onMove)
    document.documentElement.removeEventListener("pointerleave", onLeave)
    svg.removeEventListener("pointerdown", onPress)
    svg.removeEventListener("keydown", onKey)
    ribbons.forEach(drop)
    pieces.forEach((p) => p.el.remove())
  }
}

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

const TINT = "fill 300ms ease"

const SPOKEN: Record<BotState, string> = {
  idle: "Bot, idle",
  working: "Bot, working",
  waiting: "Bot, waiting",
  blocked: "Bot, blocked: it needs you",
  thinking: "Bot, thinking",
  done: "Bot, done",
}

export function BotAvatar({
  state = "idle",
  shape = "ball",
  path,
  face,
  color = "var(--foreground)",
  eyeColor = "var(--background)",
  gaze = "center",
  ribbons = "rainbow",
  ribbonColor,
  size = 128,
  eyeSize = 1,
  eyeGap = 1,
  speed = 1,
  interactive = false,
  seed = 1,
  label,
  className,
  style,
}: BotAvatarProps) {
  const id = useId().replace(/[^\w-]/g, "")
  const svg = useRef<SVGSVGElement>(null)
  const preset = useMemo(() => presetBody(shape), [shape])
  const { x: faceX, y: faceY } = face ?? {}
  const [custom, setCustom] = useState<{ path: string; body: Body | null } | null>(null)
  useBrowserLayoutEffect(() => {
    // A path can only be measured in the browser.
    setCustom(path ? { path, body: customBody(path, faceX, faceY) } : null)
  }, [path, faceX, faceY])
  const body = (path && custom?.body) || preset
  const waiting = !!path && !custom

  const live = useRef<Live>({ state, body, gaze, ribbons, ribbonColor, color, eyeSize, eyeGap, speed, interactive })
  useBrowserLayoutEffect(() => {
    live.current = { state, body, gaze, ribbons, ribbonColor, color, eyeSize, eyeGap, speed, interactive }
  })
  useEffect(() => (waiting ? undefined : startBot(svg.current!, id, seed, live)), [id, seed, waiting])

  // The first paint, before the motion starts. After that the loop owns these attributes.
  const [first] = useState(() => {
    const look = keepInside(preset.ring, preset.face, lookAt(STATES[state].looks[0], gaze), eyeSize)
    return {
      d: ringPath(preset.ring),
      eyes: look.map((eye, i) => placeEye(preset.ring, preset.face, eye, { yaw: 0, pitch: 0, dx: 0, dy: 0, size: eyeSize, gap: eyeGapShift(look, i, eyeGap), open: 1 })),
    }
  })

  return (
    <svg
      ref={svg}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={label ?? SPOKEN[state]}
      data-state={state}
      viewBox={`${-FRAME} ${-FRAME} ${2 * FRAME} ${2 * FRAME}`}
      className={cn("block shrink-0 overflow-visible select-none", interactive && "cursor-pointer touch-manipulation rounded-full outline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-ring", className)}
      style={{ width: size, height: size, visibility: waiting ? "hidden" : undefined, ...style }}
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <path data-part="clip" d={first.d} />
        </clipPath>
      </defs>
      <g data-part="behind" />
      <g style={{ fill: color, transition: TINT }}>
        <circle data-part="dot-0" r={0} />
        <circle data-part="dot-1" r={0} />
        <path data-part="stem" d={STEM} opacity={0} />
      </g>
      <g data-part="root">
        <path data-part="head" d={first.d} style={{ fill: color, transition: TINT }} />
        <g clipPath={`url(#${id}-clip)`} style={{ fill: "none", stroke: eyeColor, strokeLinecap: "round" }}>
          {first.eyes.map((eye, i) => (
            <path key={i} data-part={`eye-${i}`} transform={eye.transform} d={eye.d} strokeWidth={eye.stroke} />
          ))}
        </g>
      </g>
      <g data-part="before" />
    </svg>
  )
}
