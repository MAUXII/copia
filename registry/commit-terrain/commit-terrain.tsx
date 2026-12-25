"use client"

// Rebuilt from GitHub Terrain by Enzo Manuel Mangano (https://www.spottedinprod.com/reactiive). Only the video was used.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type CommitYear = {
  year: number
  /** One number per day, from 1 January on. Missing days count as 0. */
  days: number[]
}

export type CommitTerrainProps = {
  /** One strip per year, the first one on top. */
  data: CommitYear[]
  /** A second set of numbers for the same years. The switch melts one land into the other. */
  other?: CommitYear[]
  /** Names of the two sets, for screen readers. */
  names?: [string, string]
  /** Which set shows, when you control it. */
  showOther?: boolean
  /** Called when the switch is pressed. */
  onShowOtherChange?: (on: boolean) => void
  /** Calendar or land, when you control it. */
  flat?: boolean
  /** Called when the board is folded or raised. */
  onFlatChange?: (flat: boolean) => void
  /** Height of the busiest day, in cells. */
  peak?: number
  /** The same for the second set. */
  otherPeak?: number
  /** Counted things, one and many. */
  unit?: [string, string]
  /** Days with little. On a dark page the two colours trade places. */
  lowColor?: string
  /** Days with a lot. */
  highColor?: string
  /** Days with nothing. Follows the theme when left out. */
  emptyColor?: string
  switchColor?: string
  className?: string
}

const WEEKS = 53
const GAP = 4 // cells of air between two strips in the calendar
const TILT = 0.505 // height of the camera over the land, in radians
const DAY = 86_400_000
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

const VERTEX = `#version 300 es
in vec3 corner; in vec3 normal;
in vec4 place; in vec4 value; in vec4 extra; in float shadeB;
uniform vec2 size; uniform float rise, blend, zoom, turn, tilt, peak, peakB, picked;
out vec3 vNormal; out vec3 vAt; out vec2 vLevel; out float vMelt, vHeight, vShade, vFlag, vPick, vUp;
float ease(float t) { t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }
void main() {
  float far = extra.z;
  float up = ease(rise * 1.45 - far * .45);
  float melt = ease(blend * 1.5 - far * .5);
  float ground = extra.x;
  float tall = mix(value.x * peak, value.y * peakB, melt);
  tall = (tall > .001 ? .22 + tall : .16) * up + .02;
  vPick = float(abs(picked - extra.y) < .5) * (1. - ground);
  tall += vPick * .8 * up;
  vec2 at = mix(place.xy, place.zw, ease(rise));
  vec3 box = ground > .5 ? vec3(53.5, .05, 7.5) : vec3(.9, tall, .9);
  vec3 p = vec3(corner.x * box.x, (corner.y + .5) * box.y - (ground > .5 ? .06 : 0.), corner.z * box.z);
  p.xz += at;
  float c = cos(turn), s = sin(turn);
  p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  vNormal = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
  vec2 view = vec2(p.x, p.y * cos(tilt) - p.z * sin(tilt));
  float depth = p.y * sin(tilt) + p.z * cos(tilt);
  gl_Position = vec4(view * zoom * 2. / size, -depth / 400., 1.);
  // Undersides are never seen, and on a flat board they would fight with the tops
  if (normal.y < -.5) gl_Position = vec4(2., 2., 2., 1.);
  vAt = corner; vLevel = value.zw; vMelt = melt; vHeight = tall; vFlag = ground; vUp = up;
  vShade = mix(extra.w, shadeB, melt);
}`
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal; in vec3 vAt; in vec2 vLevel; in float vMelt, vHeight, vShade, vFlag, vPick, vUp;
uniform vec3 low, high, none, paper; uniform float night;
out vec4 color;
vec3 tone(float level) {
  if (level < .5) return none;
  float t = (level - 1.) / 3.;
  // A little fuller half way, where two greens would turn grey
  vec3 c = mix(low, high, t);
  float m = dot(c, vec3(.3, .6, .1));
  return clamp(mix(vec3(m), c, 1. + .28 * sin(t * 3.1416)), 0., 1.);
}
void main() {
  if (vFlag > .5) { color = vec4(paper, 1.); return; }
  vec3 c = mix(tone(vLevel.x), tone(vLevel.y), vMelt);
  float top = step(.5, vNormal.y);
  float side = 1. - top;
  float from = (vAt.y + .5) * vHeight;
  // Light from the upper left; the feet of a column stand in the shade of the others
  float lit = mix(1., .9 - .13 * clamp(vNormal.x, -1., 1.), side);
  lit *= mix(1., mix(.74, 1., smoothstep(0., 2.2, from)), side);
  lit *= 1. - vShade * .34 * vUp * mix(.55, 1., top);
  vec2 rim = smoothstep(.5, .1, abs(vAt.xz));
  c = mix(c, vec3(1.), top * vUp * (.03 + .13 * rim.x * rim.y) * mix(1., .4, night));
  c *= lit;
  c = mix(c, mix(vec3(1.), high, .25), vPick * .35);
  color = vec4(c, 1.);
}`

/** Any CSS colour as three numbers from 0 to 1. */
function rgb(color: string): [number, number, number] {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

type Cell = { year: number; day: number; count: number; other: number }

/** Puts every day of every year in its place, once as a calendar and once as a land. */
function lay(data: CommitYear[], other: CommitYear[] | undefined, columns: number) {
  const max = (set?: CommitYear[]) => Math.max(1, ...(set ?? []).flatMap((y) => y.days))
  const [top, topB] = [max(data), max(other)]
  const rows = Math.ceil(data.length / columns)
  const wide = columns * WEEKS + (columns - 1) * GAP
  const high = rows * 7 + (rows - 1) * GAP
  const deep = data.length * 7
  const count = data.length * WEEKS * 7
  const cells: Cell[] = []
  const heights = [new Float32Array(count), new Float32Array(count)]
  data.forEach((y, s) => {
    const first = new Date(Date.UTC(y.year, 0, 1)).getUTCDay()
    const length = (Date.UTC(y.year + 1, 0, 1) - Date.UTC(y.year, 0, 1)) / DAY
    for (let w = 0; w < WEEKS; w++)
      for (let d = 0; d < 7; d++) {
        const day = w * 7 + d - first
        const real = day >= 0 && day < length
        const cell = { year: y.year, day: real ? day : -1, count: real ? (y.days[day] ?? 0) : 0, other: real ? (other?.[s]?.days[day] ?? 0) : 0 }
        const i = (s * 7 + d) * WEEKS + w
        cells[i] = cell
        heights[0][i] = cell.count / top
        heights[1][i] = cell.other / topB
      }
  })
  // How deep a day lies below its neighbours, so valleys are darker than ridges
  const shade = (h: Float32Array, i: number) => {
    const [x, z] = [i % WEEKS, Math.floor(i / WEEKS)]
    let sum = 0
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (x + a >= 0 && x + a < WEEKS && z + b >= 0 && z + b < deep) sum += Math.max(0, h[(z + b) * WEEKS + x + a] - h[i])
    return clamp(sum / 5)
  }
  const list = new Float32Array((count + data.length) * 13)
  const home = (s: number): [number, number] => [(s % columns) * (WEEKS + GAP) - wide / 2, Math.floor(s / columns) * (7 + GAP) - high / 2]
  data.forEach((_, s) => {
    const [x, z] = home(s)
    list.set([x + WEEKS / 2, z + 3.5, 0, s * 7 + 3.5 - deep / 2, 0, 0, 0, 0, 1, -1, 0, 0, 0], s * 13)
  })
  const level = (v: number) => (v > 0 ? Math.ceil(v * 4) : 0)
  for (let i = 0; i < count; i++) {
    const [w, z] = [i % WEEKS, Math.floor(i / WEEKS)]
    const s = Math.floor(z / 7)
    const [x, y] = home(s)
    const at = [w + 0.5 - WEEKS / 2, z + 0.5 - deep / 2]
    const far = clamp(Math.hypot(at[0], at[1]) / Math.hypot(WEEKS / 2, deep / 2))
    list.set([x + w + 0.5, y + (z % 7) + 0.5, at[0], at[1], heights[0][i], heights[1][i], level(heights[0][i]), level(heights[1][i]), 0, i, far, shade(heights[0], i), shade(heights[1], i)], (data.length + i) * 13)
  }
  return { list, cells, heights, wide, high, deep, count: count + data.length, strips: data.length }
}

/** A box: corner and normal of each of its 36 points. */
function box() {
  const out: number[] = []
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1])
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]
        const n = [0, 0, 0]
        p[axis] = side / 2
        p[(axis + 1) % 3] = a / 2
        p[(axis + 2) % 3] = b / 2
        n[axis] = side
        out.push(...p, ...n)
      }
  return new Float32Array(out)
}

/**
 * Years of activity as a calendar that folds into a land. Press the board and the strips close up, turn
 * and rise; drag to look around; press again to lay it flat.
 */
export function CommitTerrain({
  data,
  other,
  names = ["Activity", "Other"],
  showOther,
  onShowOtherChange,
  flat: flatProp,
  onFlatChange,
  peak = 3.2,
  otherPeak = 10,
  unit = ["commit", "commits"],
  lowColor = "#9be9b9",
  highColor = "#1f8f58",
  emptyColor,
  switchColor = "#00e58c",
  className,
}: CommitTerrainProps) {
  const reduce = useReducedMotion()
  const [ownFlat, setOwnFlat] = useState(true)
  const [ownOther, setOwnOther] = useState(false)
  const flat = flatProp ?? ownFlat
  const second = (showOther ?? ownOther) && !!other
  const [columns, setColumns] = useState(1)
  const [picked, setPicked] = useState(-1)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const note = useRef<HTMLDivElement>(null)
  const land = useMemo(() => lay(data, other, columns), [data, other, columns])
  const latest = useRef({ flat, second, peak, otherPeak, picked, reduce, land })
  const view = useRef({ rise: 0, vr: 0, blend: 0, turn: 0, vt: 0, want: 0, zoom: 1, drag: null as null | { id: number; x: number; y: number; turn: number; far: number; last: number; time: number }, pull: 0 })
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    latest.current = { flat, second, peak, otherPeak, picked, reduce, land }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current
    const host = root.current
    const gl = el?.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true })
    if (!el || !host || !gl) return
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    const parts = [["corner", 3], ["normal", 3], ["place", 4], ["value", 4], ["extra", 4], ["shadeB", 1]] as const
    parts.forEach(([name], i) => gl.bindAttribLocation(program, i, name))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, box(), gl.STATIC_DRAW)
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12)
    }
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    let offset = 0
    for (const [i, size] of [[2, 4], [3, 4], [4, 4], [5, 1]]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 52, offset)
      gl.vertexAttribDivisor(i, 1)
      offset += size * 4
    }
    gl.enable(gl.DEPTH_TEST)
    const u = Object.fromEntries(["size", "rise", "blend", "zoom", "turn", "tilt", "peak", "peakB", "picked", "low", "high", "none", "paper", "night"].map((n) => [n, gl.getUniformLocation(program, n)]))
    let shown: unknown = null
    let frame = 0
    let last = 0
    let gone = false

    const paint = () => {
      const [ink, page] = [rgb(getComputedStyle(host).color), rgb(getComputedStyle(host).backgroundColor)]
      const night = ink[0] + ink[1] + ink[2] > 1.5
      const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
      const [low, high] = night ? [rgb(highColor), rgb(lowColor)] : [rgb(lowColor), rgb(highColor)]
      gl.uniform3fv(u.low, night ? mix(low, page, 0.25) : low)
      gl.uniform3fv(u.high, high)
      gl.uniform3fv(u.none, emptyColor ? rgb(emptyColor) : night ? mix(page, ink, 0.095) : mix(mix(page, ink, 0.055), high, 0.03))
      gl.uniform3fv(u.paper, night ? mix(page, ink, 0.03) : mix(page, ink, 0.012))
      gl.uniform1f(u.night, night ? 1 : 0)
      wake.current()
    }
    const step = (now: number) => {
      frame = 0
      const dt = clamp((now - (last || now - 16)) / 1000, 0.001, 0.034)
      last = now
      const o = latest.current
      const v = view.current
      if (shown !== o.land) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, o.land.list, gl.STATIC_DRAW)
        shown = o.land
      }
      const goal = o.flat ? clamp(v.pull) : 1 - clamp(v.pull)
      const to = o.second ? 1 : 0
      if (o.reduce) Object.assign(v, { rise: goal, vr: 0, blend: to, turn: v.drag ? v.turn : v.want, vt: 0 })
      else {
        v.vr += ((goal - v.rise) * 95 - v.vr * 18.5) * dt
        v.rise += v.vr * dt
        v.blend += clamp(to - v.blend, -dt * 1.35, dt * 1.35)
        if (!v.drag) {
          v.vt += ((v.want - v.turn) * 60 - v.vt * 13) * dt
          v.turn += v.vt * dt
        }
      }
      const [w, h] = [el.width, el.height]
      const rise = clamp(v.rise)
      const e = smooth(rise)
      const diagonal = (WEEKS + o.land.deep) * Math.SQRT1_2
      const calendar = Math.min((w * 0.94) / o.land.wide, (h * 0.93) / o.land.high)
      const top = (o.second ? o.otherPeak : o.peak) * Math.cos(TILT)
      const terrain = Math.min((w * 0.95) / diagonal, (h * 0.92) / (diagonal * Math.sin(TILT) + top))
      // Half way the board is at its largest, so it steps back a little
      v.zoom = calendar * (terrain / calendar) ** e * (1 - 0.14 * Math.sin(e * Math.PI))
      const angle = (Math.PI / 4 + v.turn) * e
      const tilt = Math.PI / 2 + (TILT - Math.PI / 2) * e
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(u.size, w, h)
      gl.uniform1f(u.rise, rise)
      gl.uniform1f(u.blend, v.blend)
      gl.uniform1f(u.zoom, v.zoom)
      gl.uniform1f(u.turn, angle)
      gl.uniform1f(u.tilt, tilt)
      gl.uniform1f(u.peak, o.peak)
      gl.uniform1f(u.peakB, o.otherPeak)
      gl.uniform1f(u.picked, o.picked)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, o.land.count)
      if (note.current && o.picked >= 0) {
        const p = project(o.picked)
        note.current.style.translate = `${p.x}px ${p.y}px`
      }
      const busy = v.drag || Math.abs(goal - v.rise) + Math.abs(v.vr) > 0.0015 || v.blend !== to || Math.abs(v.want - v.turn) + Math.abs(v.vt) > 0.001
      if (busy && !gone) frame = requestAnimationFrame(step)
      else last = 0
    }
    wake.current = () => {
      if (!frame && !gone) frame = requestAnimationFrame(step)
    }
    const watch = new ResizeObserver(() => {
      const [w, h] = [el.offsetWidth, el.offsetHeight]
      const dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1))
      el.width = Math.max(1, Math.round(w * dpr))
      el.height = Math.max(1, Math.round(h * dpr))
      // As many columns as give the largest cells
      const n = latest.current.land.strips
      const cell = (c: number) => Math.min(w / (c * WEEKS + (c - 1) * GAP), h / (Math.ceil(n / c) * (7 + GAP) - GAP))
      setColumns([1, 2, 3].reduce((best, c) => (c <= n && cell(c) > cell(best) * 1.02 ? c : best), 1))
      wake.current()
    })
    watch.observe(el)
    paint()
    const theme = new MutationObserver(() => requestAnimationFrame(paint))
    for (let up: HTMLElement | null = host; up; up = up.parentElement) theme.observe(up, { attributes: true, attributeFilter: ["class", "data-theme", "style"] })
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      theme.disconnect()
      gl.deleteProgram(program)
      gl.deleteBuffer(buffer)
      wake.current = () => {}
    }
  }, [lowColor, highColor, emptyColor])

  /** Where the top of a day is on the screen, in pixels from the corner of the board. */
  const project = (i: number) => {
    const { land: l, second: b, peak: a, otherPeak: c } = latest.current
    const v = view.current
    const el = canvas.current!
    const at = (l.strips + i) * 13
    const e = smooth(clamp(v.rise))
    const [px, pz] = [0, 1].map((k) => l.list[at + k] + (l.list[at + 2 + k] - l.list[at + k]) * e)
    const y = (0.2 + (b ? l.heights[1][i] * c : l.heights[0][i] * a)) * e
    const turn = (Math.PI / 4 + v.turn) * e
    const tilt = Math.PI / 2 + (TILT - Math.PI / 2) * e
    const x = px * Math.cos(turn) + pz * Math.sin(turn)
    const z = -px * Math.sin(turn) + pz * Math.cos(turn)
    const k = (v.zoom * el.offsetWidth) / el.width
    return { x: el.offsetWidth / 2 + x * k, y: el.offsetHeight / 2 - (y * Math.cos(tilt) - z * Math.sin(tilt)) * k, near: z, k }
  }
  const point = (e: { clientX: number; clientY: number }) => {
    const box = canvas.current!.getBoundingClientRect()
    const scale = box.width / canvas.current!.offsetWidth || 1
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale]
  }
  const pick = (e: PointerEvent) => {
    const [x, y] = point(e)
    let best = -1
    let front = -Infinity
    land.cells.forEach((cell, i) => {
      if (cell.day < 0) return
      const p = project(i)
      if (Math.abs(p.x - x) < p.k * 0.62 && Math.abs(p.y - y) < p.k * 0.55 && p.near > front) [best, front] = [i, p.near]
    })
    if (best !== picked) setPicked(best)
  }

  const fold = (next: boolean) => {
    setOwnFlat(next)
    onFlatChange?.(next)
    setPicked(-1)
    if (next) view.current.want = 0
  }
  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button || view.current.drag) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // A pointer made by code cannot be captured.
    view.current.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turn: view.current.turn, far: 0, last: e.clientX, time: e.timeStamp }
  }
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const v = view.current
    if (!v.drag) return e.pointerType === "mouse" ? pick(e) : undefined
    if (v.drag.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - v.drag.x, e.clientY - v.drag.y]
    v.drag.far = Math.max(v.drag.far, Math.hypot(dx, dy))
    if (v.drag.far < 6) return
    if (picked >= 0) setPicked(-1)
    if (flat) v.pull = clamp(Math.hypot(dx, dy) / 260)
    else {
      v.turn = v.drag.turn + dx * 0.0065
      v.vt = clamp(((e.clientX - v.drag.last) * 6.5) / Math.max(1, e.timeStamp - v.drag.time), -9, 9)
      v.drag.last = e.clientX
      v.drag.time = e.timeStamp
    }
    wake.current()
  }
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const v = view.current
    if (v.drag?.id !== e.pointerId) return
    const { far } = v.drag
    v.drag = null
    if (far < 6) fold(!flat)
    else if (flat) {
      if (v.pull > 0.3) fold(false)
    }
    // It always comes to rest on a corner, a quarter turn at a time.
    else v.want = Math.round((v.turn + v.vt * 0.18) / (Math.PI / 2)) * (Math.PI / 2)
    v.pull = 0
    wake.current()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") fold(!flat)
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !flat) view.current.want += e.key === "ArrowLeft" ? Math.PI / 2 : -Math.PI / 2
    else return
    e.preventDefault()
    wake.current()
  }

  const cell = picked >= 0 ? land.cells[picked] : null
  const total = (second ? other! : data).reduce((sum, y) => sum + y.days.reduce((a, b) => a + b, 0), 0)
  const amount = cell ? (second ? cell.other : cell.count) : 0
  return (
    <div ref={root} className={cn("relative isolate overflow-clip bg-background text-foreground select-none", className)}>
      <canvas
        ref={canvas}
        role="button"
        tabIndex={0}
        aria-pressed={!flat}
        aria-label={`${second ? names[1] : names[0]}, ${data.length} years, ${total.toLocaleString("en-US")} ${unit[1]}. ${flat ? "Raise it into a land" : "Lay it flat. Arrows turn it"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setPicked(-1)}
        onKeyDown={onKeyDown}
        className={cn("absolute inset-x-0 top-0 w-full touch-pan-y outline-ring focus-visible:outline-2 focus-visible:-outline-offset-4", flat ? "cursor-pointer" : "cursor-grab active:cursor-grabbing", other ? "h-[calc(100%-2.75rem)]" : "h-full")}
      />
      {cell && (
        <div ref={note} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10">
          <span className="absolute bottom-2.5 -translate-x-1/2 rounded-full bg-foreground px-2.5 py-1.5 text-xs leading-none whitespace-nowrap text-background tabular-nums">
            <b className="font-semibold">{amount.toLocaleString("en-US")}</b> {amount === 1 ? unit[0] : unit[1]}, {new Date(Date.UTC(cell.year, 0, 1 + cell.day)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
          </span>
        </div>
      )}
      {other && (
        <button
          type="button"
          role="switch"
          aria-checked={!second}
          aria-label={names[0]}
          onClick={() => {
            setOwnOther(!second)
            onShowOtherChange?.(!second)
            setPicked(-1)
          }}
          className="group absolute right-[max(1rem,3%)] bottom-[max(.75rem,2.5%)] h-7 w-[3.9rem] cursor-pointer touch-manipulation rounded-full bg-foreground/18 outline-offset-2 outline-ring transition-colors duration-300 focus-visible:outline-2 aria-checked:bg-(--switch)"
          style={{ "--switch": switchColor } as CSSProperties}
        >
          <span className="absolute top-0.5 left-0.5 h-6 w-9 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/.16)] transition-[translate,scale] duration-300 ease-[cubic-bezier(.3,1.3,.5,1)] group-active:scale-[1.12] group-aria-checked:translate-x-[1.4rem] motion-reduce:transition-none" />
        </button>
      )}
    </div>
  )
}
