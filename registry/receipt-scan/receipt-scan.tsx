"use client"

// Rebuilt from a glowing receipt scan by Anuar D. (https://x.com/Anuar_DesignX/status/2124488075677983063).
import { motion, useReducedMotion } from "motion/react"
import { type CSSProperties, type PointerEvent, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ReceiptLine = {
  /** What was bought. */
  label: string
  /** Its price, as printed. */
  price: string
}

export type ReceiptScanHandle = {
  /** Sends the light down the receipt, from the top. */
  scan: () => void
  /** Puts the total back and dims the paper. */
  reset: () => void
}

export type ReceiptScanProps = {
  /** Name of the shop, in the first black label. */
  merchant: string
  /** Line under the name. */
  address?: string
  /** Date, in a black label once it is read. */
  date: string
  /** Time, in a black label once it is read. */
  time: string
  /** What was bought, one line each. */
  lines: ReceiptLine[]
  /** The total. It lifts out of the paper when the light has passed. */
  total: string
  /** Word printed before the total, and shown under it once it is out. */
  totalLabel?: string
  /** Digits under the bars. The bars are drawn from them. */
  code?: string
  /** Seconds the light takes from top to bottom. */
  duration?: number
  /** Called with the total when it has been read. */
  onScan?: (total: string) => void
  /** Gives your code `scan()` and `reset()`. */
  ref?: Ref<ReceiptScanHandle>
  /** The paper, fully lit. */
  paperColor?: string
  /** The print. */
  inkColor?: string
  /** The cool part of the light. */
  coolColor?: string
  /** The warm part of the light. */
  warmColor?: string
  /** The deep part of the light, and most of its spill beside the paper. */
  deepColor?: string
  /** Extra classes for the full-width root. */
  className?: string
}

/** Width of the paper, in px, and the measures of its print. */
const W = 186
const LINE = 17
const heightFor = (lines: number) => 228 + LINE * lines
/** Room around the paper for the light that spills over, in px. */
const SIDE = 92
const ENDS = 26
/** Where the light waits above the paper and leaves below it, as a share of its height. */
const BEFORE = -0.12
const AFTER = 1.2
/** Lean of the paper, in degrees. */
const LEAN = -1.4

/** Outline of the paper: [height, left edge, right edge], in shares of its size. The kinks are the folds. */
const EDGE = [
  [0, 0.0, 0.952],
  [0.28, 0.022, 0.972],
  [0.485, 0.034, 0.966],
  [0.59, 0.044, 0.976],
  [0.695, 0.03, 0.994],
  [0.84, 0.042, 0.988],
  [1, 0.034, 1.012],
] as const

const edgeAt = (v: number) => {
  let i = 0
  while (i < EDGE.length - 2 && v > EDGE[i + 1][0]) i++
  const [v0, l0, r0] = EDGE[i]
  const [v1, l1, r1] = EDGE[i + 1]
  const t = Math.max(0, Math.min(1, (v - v0) / (v1 - v0)))
  const s = t * t * (3 - 2 * t)
  return [l0 + (l1 - l0) * s, r0 + (r1 - r0) * s]
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 at;
void main(){ at = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; out vec4 result;
uniform vec2 size, paper, room;      // canvas, paper and margin, in px
uniform sampler2D plain, marked;     // the print before and after it is read
uniform vec3 edges[7];
uniform float light;                 // where the light is, 0 top to 1 bottom
uniform float glow, kept, dark;      // strength of the light, how lit the paper stays, theme
uniform vec4 gap; uniform float lifted;
uniform vec3 paperColor, ink, cool, warm, deep;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float bell(float x, float w){ x /= w; return exp(-x * x); }
vec2 edge(float v){
  vec2 e = edges[0].yz;
  for (int i = 0; i < 6; i++)
    if (v >= edges[i].x) e = mix(edges[i].yz, edges[i + 1].yz, smoothstep(edges[i].x, edges[i + 1].x, v));
  return e;
}
// Creases: the folds of a paper that was in a pocket, as flat facets with sharp borders.
float facets(vec2 p){
  vec2 i = floor(p), f = fract(p); float near = 9., second = 9., tone = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = g + vec2(hash(i + g), hash(i + g + 7.3)) - f;
    float d = dot(c, c);
    if (d < near) { second = near; near = d; tone = hash(i + g + 3.1) + dot(c, vec2(.5, .3)); } else second = min(second, d);
  }
  return tone - .5 + .25 * (1. - smoothstep(0., .05, sqrt(second) - sqrt(near)));
}

void main(){
  vec2 px = at * size - room;
  vec2 q = px / paper;                // 0..1 on the paper's box
  float d = q.y - light;
  float band = bell(d, .062) * glow;

  // The light bends the paper's edges a little as it passes.
  vec2 e = edge(q.y);
  e += band * vec2(.012, -.01) * sin(q.y * 34. + vec2(0., 2.));
  float u = (q.x - e.x) / (e.y - e.x);
  float teeth = 1. - .013 * (1. - abs(fract(u * 31.) * 2. - 1.)) - .004 * sin(u * 5.);
  float aa = 1. / paper.x;
  float inside = smoothstep(-aa, aa, q.x - e.x) * smoothstep(-aa, aa, e.y - q.x)
    * smoothstep(-aa * .7, aa * .7, q.y - .006 * u) * smoothstep(-aa * .7, aa * .7, teeth - q.y);

  // Shape of the paper: three panels between two folds, soft waves and small creases.
  float v = q.y + .014 * (u - .5);
  float fold1 = smoothstep(.692, .699, v), fold2 = smoothstep(.836, .846, v);
  float shape = mix(mix(.80 - .10 * v - .05 * bell(v - .57, .07) + .05 * bell(v - .47, .05), .55 + .10 * smoothstep(.70, .84, v), fold1), .82 - .12 * smoothstep(.85, 1., v), fold2);
  shape += .07 * (noise(q * vec2(2.4, 5.)) - .5) + .055 * facets(q * vec2(2.6, 4.2) + 4.) + .03 * facets(q * vec2(6., 9.));
  shape -= .05 * u * (1. - fold1) + .03 * bell(v - .692, .008);
  shape += .018 * (hash(floor(px * 2.)) - .5);

  float passed = smoothstep(.035, -.05, d);
  float read = max(passed, kept);
  float flash = max(passed * glow, kept);
  float bright = mix(shape, .955 + .16 * (shape - .72), flash);

  // Letters under the light run down the paper, each colour a little further.
  float pull = smoothstep(.0, .75, band);
  float run = (noise(vec2(u * 60., 3.)) - .5) * .02;
  float y0 = mix(q.y, light - .012 + d * .34 + run, pull * .92);
  float split = .010 * band + .0012 * flash * (1. - kept);
  vec3 print;
  float back = lifted * step(gap.x, u) * step(u, gap.z) * step(gap.y, q.y) * step(q.y, gap.w);
  for (int c = 0; c < 3; c++) {
    vec2 uv = vec2(u + (float(c) - 1.) * split * .55, y0 + (float(c) - 1.) * split);
    print[c] = mix(texture(plain, uv).r, texture(marked, uv).r, read * (1. - back));
  }
  print *= mix(.80, .97, flash);

  // The light on the paper: soft spots of colour that drift as it travels.
  float sway = sin(light * 9.) * .12;
  float spill = bell(d - .02, .105) * glow;
  vec3 tint = vec3(1.);
  tint = mix(tint, warm, .55 * bell(u - .12 + sway, .22) * bell(d + .035, .05));
  tint = mix(tint, cool, .80 * bell(u - .36 - sway, .24) * bell(d - .004, .045));
  tint = mix(tint, vec3(1., 1., .78), .6 * bell(u - .55 - sway, .14) * bell(d - .012, .035));
  tint = mix(tint, warm, .82 * bell(u - .80 + sway, .26) * bell(d + .005, .05));
  tint = mix(tint, mix(warm, deep, .55), .62 * bell(u - .72 - sway, .36) * bell(d - .045, .04));
  tint = mix(tint, mix(warm, deep, .2), .30 * bell(d - .075, .07) * bell(u - .6, .5));
  vec3 sheet = paperColor * mix(bright, 1.04, .9 * band);
  sheet = mix(sheet, sheet * tint + .10 * tint * spill, clamp(spill * 1.5, 0., 1.));
  vec3 wet = mix(ink, mix(deep, cool, .25 + .5 * u) * .62, band * .85);
  vec3 page = mix(sheet, wet, print * mix(1., .62, band));

  // Beside the paper: the same light, spilling out and dying off.
  float beside = max(max(e.x - q.x, q.x - e.y), 0.) * paper.x / paper.y;
  float below = max(q.y - 1., 0.);
  float side = smoothstep(.15, .85, q.x) * 2. - 1.;
  float over = mix(1., bell(q.x - .5, .46), smoothstep(0., .02, max(-q.y, q.y - 1.)) * step(beside, 0.));
  float reach = exp(-beside / .062) * bell(d - .006, .048 + beside * .12) * over;
  float under = bell(d, .035) * smoothstep(1., 1.05, light) * bell(q.x - .5, .42) * smoothstep(1.24, 1.06, light);
  vec3 hue = mix(warm, deep, smoothstep(-.05, .02, d + side * .012));
  hue = mix(hue, cool * vec3(.35, .75, 1.), smoothstep(.012, .07, d + side * .01));
  hue = mix(hue, cool * vec3(.35, .8, .8), smoothstep(.09, .2, beside) * .6);
  float halo = clamp((reach + under * .55) * glow - .025, 0., 1.);

  // Shadow, so the paper also lies on a light page.
  vec2 s = max(max(vec2(e.x, 0.) - (q - vec2(.004, .014)), (q - vec2(.004, .014)) - vec2(e.y, 1.)), 0.) * paper / paper.y;
  float shade = mix(.26, .5, dark) * exp(-length(s) / .022) * smoothstep(-.02, .03, q.y);

  // On dark the light adds to the page, on light it colours it.
  vec3 spillColor = mix(mix(hue, vec3(1.), .12), hue, dark) * halo;
  vec4 around = vec4(spillColor, mix(halo, 0., dark));
  around += vec4(0., 0., 0., shade) * (1. - halo);
  result = mix(around, vec4(page, 1.), inside);
}`

/** Prints the receipt as white ink on black. `marked` puts what matters in solid labels. */
function print(props: ReceiptScanProps, font: string, marked: boolean) {
  const { merchant, address, date, time, lines, total, totalLabel = "TOTAL", code = "" } = props
  const H = heightFor(lines.length)
  const canvas = document.createElement("canvas")
  const S = 5
  canvas.width = W * S
  canvas.height = H * S
  const c = canvas.getContext("2d")
  const spot = [0, 0, 0, 0]
  if (!c) return { canvas, spot }
  c.scale(S, S)
  c.fillStyle = "#000"
  c.fillRect(0, 0, W, H)
  c.textBaseline = "middle"
  const L = 16
  const R = W - 16
  const say = (text: string, x: number, y: number, size: number, weight: number, align: CanvasTextAlign, label = false) => {
    c.font = `${weight} ${size}px ${font}`
    c.textAlign = align
    const wide = c.measureText(text).width
    const left = align === "center" ? x - wide / 2 : align === "right" ? x - wide : x
    const pad = size * 0.42
    const box = [left - pad, y - size * 0.76, wide + 2 * pad, size * 1.5]
    c.fillStyle = "#fff"
    if (label && marked) {
      c.beginPath()
      c.roundRect(box[0], box[1], box[2], box[3], size * 0.3)
      c.fill()
      c.fillStyle = "#000"
    }
    c.fillText(text, x, y + size * 0.04)
    return box
  }
  const rule = (y: number) => {
    c.strokeStyle = "#777"
    c.lineWidth = 0.7
    c.setLineDash([2.4, 2])
    c.beginPath()
    c.moveTo(L, y)
    c.lineTo(R, y)
    c.stroke()
  }
  // Long names get smaller instead of running off the paper.
  c.font = `700 16px ${font}`
  say(merchant, W / 2, 26, 16 * Math.min(1, (W - 44) / c.measureText(merchant).width), 700, "center", true)
  if (address) say(address, W / 2, 45, 8.6, 500, "center")
  rule(58)
  say(date, L + 3, 73, 10, 600, "left", true)
  say(time, R - 3, 73, 10, 600, "right", true)
  rule(89)
  lines.forEach((line, i) => {
    const y = 105 + i * LINE
    c.font = `500 10.2px ${font}`
    let label = line.label
    while (label.length > 1 && c.measureText(label).width > W - 80) label = label.slice(0, -1)
    say(label === line.label ? label : `${label.trimEnd()}.`, L, y, 10.2, 500, "left")
    say(line.price, R, y, 10.2, 500, "right")
  })
  const y = 105 + lines.length * LINE
  rule(y - 1)
  say(totalLabel.toUpperCase(), L, y + 18, 13, 700, "left")
  const box = say(total, R - 4, y + 18, 13.5, 700, "right", true)
  rule(y + 37)
  // Bars from the digits, so another receipt prints another code.
  let x = 0
  const bars: [number, number][] = []
  const seed = code || merchant
  for (let i = 0; i < 46; i++) {
    const n = (seed.charCodeAt(i % seed.length) * 7 + i * 13 + (i % 7) * 5) % 11
    const wide = 0.8 + (n % 3) * 0.75
    bars.push([x, wide])
    x += wide + 0.9 + (n % 4) * 0.55
  }
  c.fillStyle = "#fff"
  for (const [at, wide] of bars) c.fillRect(W / 2 - x / 2 + at, y + 50, wide, 36)
  if (code) say(code, W / 2, y + 96, 7.8, 500, "center")
  return { canvas, spot: [box[0] / W, box[1] / H, (box[0] + box[2]) / W, (box[1] + box[3]) / H] }
}

const rgb = (color: string) => {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!c) return [1, 1, 1]
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255)
}

type Phase = "idle" | "scanning" | "held" | "read"

/**
 * A crumpled paper receipt read by a sweep of prismatic light: letters run under it, and what it has
 * passed turns bright with the key values in solid labels. Then the total lifts out of the paper.
 * Press to scan, or drag the light up and down yourself.
 */
export function ReceiptScan(props: ReceiptScanProps) {
  const {
    merchant,
    date,
    time,
    lines,
    total,
    totalLabel = "Total",
    duration = 1.7,
    onScan,
    ref,
    paperColor = "#fbfaf7",
    inkColor = "#121212",
    coolColor = "#5fdcff",
    warmColor = "#ff5ec4",
    deepColor = "#8b3dff",
    className,
  } = props
  const reduce = useReducedMotion()
  const H = heightFor(lines.length)
  const [phase, setPhase] = useState<Phase>("idle")
  const [flat, setFlat] = useState(false) // no WebGL: a plain print
  /** Where the total sits on the paper, and where it lands. */
  const [spot, setSpot] = useState({ x: 0, y: 0, width: 40, height: 20 })
  const [beside, setBeside] = useState(true)

  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const chip = useRef<HTMLDivElement>(null)
  const [chipSize, setChipSize] = useState({ width: 150, height: 56 })
  const render = useRef(() => {})
  const state = useRef({ light: BEFORE, to: null as number | null, glow: 1, kept: 0, fading: false, lifted: 0, phase: "idle" as Phase })
  const frame = useRef(0)
  const latest = useRef({ duration, onScan, total, reduce })
  useLayoutEffect(() => {
    latest.current = { duration, onScan, total, reduce }
  })

  const go = useCallback((next: Phase) => {
    state.current.phase = next
    setPhase(next)
  }, [])

  const finish = useCallback(() => {
    const s = state.current
    Object.assign(s, { light: AFTER, kept: 1, glow: 0, lifted: 1, fading: false })
    go("read")
    render.current()
    latest.current.onScan?.(latest.current.total)
  }, [go])

  /** Moves the light until there is nothing left to move. */
  const wake = useCallback(() => {
    if (frame.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const s = state.current
      const dt = Math.max(0, Math.min((now - last) / 1000, 1 / 20))
      last = now
      frame.current = requestAnimationFrame(tick)
      // The paper dims again before a new scan.
      if (s.fading) {
        s.kept = Math.max(0, s.kept - dt / 0.35)
        if (s.kept === 0) {
          s.fading = false
          s.lifted = 0
        }
      }
      if (s.phase === "scanning" && !s.fading) {
        // Slow at both ends, steady in between.
        const t = (s.light - BEFORE) / (AFTER - BEFORE)
        const pace = 0.45 + 0.85 * Math.sin(Math.PI * Math.max(0.02, Math.min(0.98, t)))
        s.light += (dt * pace * (AFTER - BEFORE)) / Math.max(0.2, latest.current.duration)
        if (s.light >= AFTER) {
          cancelAnimationFrame(frame.current)
          frame.current = 0
          finish()
          return
        }
      } else if (s.phase === "held" && s.to !== null) {
        s.light += (s.to - s.light) * (1 - Math.exp(-18 * dt))
      }
      render.current()
      const still = !s.fading && (s.phase === "idle" || s.phase === "read" || (s.phase === "held" && Math.abs((s.to ?? s.light) - s.light) < 0.0005))
      if (still) {
        cancelAnimationFrame(frame.current)
        frame.current = 0
      }
    }
    frame.current = requestAnimationFrame(tick)
  }, [finish])

  const reset = useCallback(() => {
    const s = state.current
    Object.assign(s, { light: BEFORE, glow: 1, to: null, fading: s.kept > 0 })
    if (!s.fading) s.lifted = 0
    go("idle")
    wake()
  }, [go, wake])

  const scan = useCallback(() => {
    reset()
    if (latest.current.reduce) {
      finish()
      return
    }
    go("scanning")
    wake()
  }, [reset, finish, go, wake])

  useImperativeHandle(ref, () => ({ scan, reset }), [scan, reset])

  // The light itself: one full-screen shader over two prints of the receipt.
  const printed = JSON.stringify([merchant, props.address, date, time, lines, total, props.totalLabel, props.code])
  const colours = useMemo(
    () => ({ paperColor, ink: inkColor, cool: coolColor, warm: warmColor, deep: deepColor }),
    [paperColor, inkColor, coolColor, warmColor, deepColor],
  )
  const latestProps = useRef(props)
  useLayoutEffect(() => {
    latestProps.current = props
  })
  useEffect(() => {
    const el = canvas.current
    const holder = root.current
    if (!el || !holder) return
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false })
    if (!gl) {
      setFlat(true)
      return
    }
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) return
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const p = gl.getAttribLocation(program, "p")
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
    const at = (name: string) => gl.getUniformLocation(program, name)

    const scale = Math.min(3, Math.max(1.5, devicePixelRatio))
    el.width = (W + 2 * SIDE) * scale
    el.height = (H + 2 * ENDS) * scale
    gl.viewport(0, 0, el.width, el.height)
    gl.uniform2f(at("size"), W + 2 * SIDE, H + 2 * ENDS)
    gl.uniform2f(at("paper"), W, H)
    gl.uniform2f(at("room"), SIDE, ENDS)
    gl.uniform3fv(at("edges"), EDGE.flat())
    for (const [name, color] of Object.entries(colours)) gl.uniform3fv(at(name), rgb(color))

    const textures = [gl.createTexture(), gl.createTexture()]
    const load = () => {
      const font = getComputedStyle(holder).fontFamily
      ;[false, true].forEach((marked, i) => {
        const sheet = print(latestProps.current, font, marked)
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, textures[i])
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.uniform1i(at(marked ? "marked" : "plain"), i)
        if (!marked) return
        const [u0, v0, u1, v1] = sheet.spot
        gl.uniform4f(at("gap"), u0 - 0.01, v0 - 0.005, u1 + 0.01, v1 + 0.005)
        const v = (v0 + v1) / 2
        const [left, right] = edgeAt(v)
        const x = (left + ((u0 + u1) / 2) * (right - left) - 0.5) * W
        const y = (v - 0.5) * H
        const lean = (LEAN * Math.PI) / 180
        setSpot({
          x: x * Math.cos(lean) - y * Math.sin(lean),
          y: x * Math.sin(lean) + y * Math.cos(lean),
          width: (u1 - u0) * W * (right - left),
          height: (v1 - v0) * H,
        })
      })
    }
    const moving = { light: at("light"), glow: at("glow"), kept: at("kept"), lifted: at("lifted") }
    const dark = at("dark")
    render.current = () => {
      const s = state.current
      gl.uniform1f(moving.light, s.light)
      // The light comes up as it reaches the paper.
      const rise = Math.max(0, Math.min(1, (s.light - BEFORE) / 0.1))
      gl.uniform1f(moving.glow, s.fading ? 0 : s.glow * rise)
      gl.uniform1f(moving.kept, s.kept)
      gl.uniform1f(moving.lifted, s.lifted)
      gl.uniform1f(dark, parseFloat(getComputedStyle(holder).getPropertyValue("--on-dark")) || 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    load()
    render.current()
    let gone = false
    document.fonts?.ready.then(() => {
      if (gone) return
      load()
      render.current()
    })
    // A theme switch is a class on some parent.
    const theme = new MutationObserver(() => render.current())
    for (let up: HTMLElement | null = holder; up; up = up.parentElement) theme.observe(up, { attributes: true, attributeFilter: ["class"] })
    return () => {
      gone = true
      theme.disconnect()
      render.current = () => {}
      textures.forEach((t) => gl.deleteTexture(t))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }, [printed, colours, H])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  // Beside the paper when there is room, under it when there is not.
  useLayoutEffect(() => {
    const el = root.current
    const out = chip.current
    if (!el || !out) return
    const measure = () => {
      setChipSize({ width: out.offsetWidth, height: out.offsetHeight })
      setBeside(el.offsetWidth >= W + out.offsetWidth + 40)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(out)
    return () => observer.disconnect()
  }, [])

  const drag = useRef<{ y: number; moved: boolean } | null>(null)
  const heightUnder = (event: PointerEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return (event.clientY - rect.top) / rect.height
  }
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || reduce) return
    if (!d.moved) {
      if (Math.abs(event.clientY - d.y) < 5) return
      d.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      if (state.current.phase === "read") reset()
      // The light comes to the finger from where it is, or straight there if it is off the paper.
      if (state.current.light <= 0) state.current.light = Math.max(BEFORE, heightUnder(event) - 0.12)
      go("held")
    }
    state.current.to = Math.max(-0.02, Math.min(1.02, heightUnder(event)))
    wake()
  }
  const skipClick = useRef(false)
  const onPointerEnd = () => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    skipClick.current = true
    setTimeout(() => (skipClick.current = false), 0)
    // Let go, and the light finishes on its own.
    go("scanning")
    wake()
  }

  const out = phase === "read"
  // Paper and total share the middle: the pair is centred once the total is out.
  const shift = out && beside ? (chipSize.width + 28) / 2 : 0
  // Without room beside it, the root is taller and the paper sits in its upper part.
  const foot = beside ? 0 : chipSize.height + 18
  const home = { x: spot.x, y: spot.y - foot / 2, scale: spot.height / chipSize.height, rotate: LEAN }
  const landed = beside
    ? { x: W / 2 + 28 + chipSize.width / 2 - shift, y: spot.y * 0.4, scale: 1, rotate: 0 }
    : { x: 0, y: (H + chipSize.height) / 2 + 14 - foot / 2, scale: 1, rotate: 0 }
  const jump = { duration: 0 }

  return (
    <div
      ref={root}
      className={cn("relative grid w-full place-items-center font-mono [--on-dark:0] select-none dark:[--on-dark:1]", className)}
      style={{ height: H + 8 + foot, paddingBottom: foot }}
    >
      <motion.button
        type="button"
        aria-label={`Scan the receipt from ${merchant}`}
        onClick={() => !skipClick.current && scan()}
        onPointerDown={(event) => {
          if (event.button === 0) drag.current = { y: event.clientY, moved: false }
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        initial={false}
        animate={{ x: -shift, rotate: out ? LEAN - 1.4 : LEAN }}
        whileTap={reduce ? undefined : { scale: 0.985 }}
        transition={reduce ? jump : { type: "spring", stiffness: 170, damping: 19 }}
        className="relative cursor-pointer touch-none rounded-sm outline-offset-8 outline-ring focus-visible:outline-2"
        style={{ width: W, height: H }}
      >
        {flat ? (
          <span className="grid size-full place-items-center p-4 text-xs" style={{ background: paperColor, color: inkColor }}>
            {merchant} {total}
          </span>
        ) : (
          <canvas
            ref={canvas}
            aria-hidden
            className="pointer-events-none absolute max-w-none"
            style={{ left: -SIDE, top: -ENDS, width: W + 2 * SIDE, height: H + 2 * ENDS }}
          />
        )}
      </motion.button>

      <motion.div
        ref={chip}
        initial={false}
        animate={{ ...(out ? landed : home), opacity: out ? 1 : 0 }}
        transition={
          reduce
            ? jump
            : out
              ? {
                  // It rises first, then crosses over: that is the lift.
                  scale: { type: "spring", stiffness: 260, damping: 19 },
                  y: { type: "spring", stiffness: 230, damping: 20 },
                  x: { type: "spring", stiffness: 150, damping: 18, delay: 0.05 },
                  rotate: { type: "spring", stiffness: 170, damping: 14 },
                  opacity: jump,
                }
              : { duration: 0.3, ease: [0.32, 0.72, 0, 1], opacity: { duration: 0.1, delay: 0.22 } }
        }
        className="pointer-events-none absolute z-10"
      >
        <span
          className={cn(
            "block rounded-[.32em] px-[.42em] text-[38px] leading-[1.5] font-bold whitespace-nowrap transition-[background-color,color,box-shadow] duration-300 motion-reduce:transition-none",
            out ? "bg-foreground text-background shadow-[0_18px_30px_-14px_rgb(0_0_0/.45)]" : "bg-[var(--ink)] text-[var(--sheet)]",
          )}
          style={{ "--ink": inkColor, "--sheet": paperColor } as CSSProperties}
        >
          {total}
        </span>
        <motion.span
          initial={false}
          animate={{ opacity: out && beside ? 1 : 0, y: out ? 0 : -8 }}
          transition={reduce ? jump : { duration: 0.3, delay: out ? 0.28 : 0 }}
          className="absolute inset-x-0 top-full mt-2.5 text-center font-sans text-sm font-medium text-muted-foreground"
        >
          {totalLabel}
        </motion.span>
      </motion.div>
      <p aria-live="polite" className="sr-only">
        {out ? `${merchant}, ${date} ${time}. ${lines.map((l) => `${l.label} ${l.price}`).join(", ")}. ${totalLabel} ${total}` : ""}
      </p>
    </div>
  )
}
