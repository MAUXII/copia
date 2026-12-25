"use client"

// Rebuilt from a hand behind frosted glass by nagasawa (https://x.com/nagasawa_item/status/2129172036773900725).

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"

export type FrostedHandProps = {
  /** Colour of the hand where it touches the glass. It thins out to grey with distance. */
  handColor?: string
  /** Colour of the glass. Defaults to a pale pane in light mode and a dim one in dark mode. */
  glassColor?: string
  /** How fast things blur as they leave the glass. 1 is the original. */
  frost?: number
  /** Seconds the print stays on the glass after the hand lifts. 0 leaves none. */
  printFade?: number
  /** Size of the hand. 1 fills the height of the pane. */
  size?: number
  /** Controlled press. Leave out to let the pointer and the keyboard press. */
  pressed?: boolean
  /** Called when the hand presses the glass, and when it lets go. */
  onPressedChange?: (pressed: boolean) => void
  /** What a screen reader calls it. */
  label?: string
  /** Anything written on the front of the glass. It does not take the pointer. */
  children?: ReactNode
  /** Extra classes. Give it a size here: it fills its box. */
  className?: string
}

/*
 * The hand is a real 3D shape: tapered capsules melted together, in units of about 2.7 cm. z is the
 * distance behind the glass. The shader cuts it into slices parallel to the glass, blurs each slice by
 * its distance and keeps the darkest: that is all frosted glass does.
 */
type V3 = [number, number, number]
type Bone = { a: V3; b: V3; ra: number; rb: number }

const BONES = 24
/** Fingers, index to little: knuckle on the palm, heading in degrees from straight up, how much each joint veers, how bent it rests, lengths, thickness at the four joints. */
const FINGERS = [
  { x: -1.0, y: 0.96, turn: -13, sway: 4, curl: 0.02, bones: [1.28, 0.8, 0.6], r: [0.41, 0.36, 0.32, 0.25], lands: 0.48 },
  { x: -0.32, y: 1.14, turn: -8, sway: 1.5, curl: 0, bones: [1.44, 0.95, 0.65], r: [0.42, 0.37, 0.33, 0.26], lands: 0.62 },
  { x: 0.34, y: 1.02, turn: -2.5, sway: -2.5, curl: 0.03, bones: [1.34, 0.9, 0.62], r: [0.4, 0.35, 0.31, 0.245], lands: 0.54 },
  { x: 0.92, y: 0.62, turn: 5, sway: -6, curl: 0.07, bones: [1.04, 0.62, 0.52], r: [0.35, 0.3, 0.265, 0.21], lands: 0.42 },
]

const VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0, 1); }`

const HAND = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform vec4 A[${BONES}], B[${BONES}];
uniform vec2 span, middle;
uniform float frost, mark, fade;
uniform sampler2D last;
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float hand(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < ${BONES}; i++) {
    vec3 a = p - A[i].xyz, b = B[i].xyz - A[i].xyz;
    float h = clamp(dot(a, b) / dot(b, b), 0., 1.);
    // Between two joints a finger is a little thinner, and its pad swells toward the glass.
    float flesh = i < 9 ? 0. : 4. * h * (1. - h);
    a.z += flesh * .06;
    d = melt(d, length(a - b * h) - mix(A[i].w, B[i].w, h) + flesh * .012, i < 9 ? .5 : i % 3 == 0 ? .26 : .05);
  }
  return d;
}
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec2 at = (uv - .5) * span + middle;
  float n = noise(gl_FragCoord.xy), dark = 0., touch = 0.;
  for (int i = 0; i < 36; i++) {
    // Slices are close together at the glass, where the eye is strict, and far apart behind it.
    float t = i == 0 ? 0. : (float(i) - .5 + n) / 36.;
    float z = 7. * t * t * t + .5 * t;
    float blur = .034 + z * frost * (.4 + .03 * z);
    float d = hand(vec3(at, z));
    float cover = 1. - smoothstep(-blur, blur, d);
    if (i == 0) touch = cover;
    // Skin that only just touches is not as dark as skin that is squeezed.
    float weight = i == 0 ? mix(.8, 1., smoothstep(.02, -.16, d)) : 1.;
    dark = max(dark, cover * weight * (.72 * exp(-z * .2) + .28 * exp(-z * 6.)));
  }
  float print = texture(last, uv).b - fade;
  color = vec4(dark, touch, max(print, touch * mark), 1);
}`

const GLASS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D hand;
uniform vec3 ink;
uniform float prints, tall;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 h = texture(hand, uv);
  float grain = hash(gl_FragCoord.xy) - .5;
  // A print is uneven and has no hard rim.
  float left = 0.;
  for (int i = 0; i < 10; i++) {
    float r = sqrt((float(i) + .5) / 10.) * .009, t = float(i) * 2.399963;
    left += texture(hand, uv + r * vec2(cos(t) * tall, sin(t))).b * .1;
  }
  vec2 q = uv * vec2(1. / tall, 1) * 46.;
  left = smoothstep(.1, 1., left) * prints * (.86 + .14 * sin(q.x + 2. * sin(q.y * .7)) * sin(q.y * 1.3 + sin(q.x)));
  float a = max(h.r, 0.);
  a = 1. - (1. - a * .985) * (1. - left * .13);
  a = clamp(a + grain * (.022 + .05 * a * (1. - a)), 0., 1.);
  // Skin lets a little red through where it is thin and pressed flat.
  vec3 skin = mix(ink + vec3(.13, .115, .105) * (1. - h.r) , ink, h.r);
  skin.r += h.g * (1. - ink.r) * .022;
  color = vec4(skin * a, a);
}`

const rad = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** A damped spring stepped at a fixed rate, so it moves the same at any frame rate. */
class Spring {
  v = 0
  target: number
  constructor(
    public x: number,
    public hz: number,
    public damping = 1,
  ) {
    this.target = x
  }
  step(dt: number) {
    const w = this.hz * Math.PI * 2
    this.v += (w * w * (this.target - this.x) - 2 * this.damping * w * this.v) * dt
    this.x += this.v * dt
  }
  get still() {
    return Math.abs(this.target - this.x) < 0.0015 && Math.abs(this.v) < 0.006
  }
  jump() {
    this.x = this.target
    this.v = 0
  }
}

/** Bends one finger by `curl` and returns its joints. A curled finger reaches toward the glass. */
function finger(base: V3, heading: number, sway: number, lengths: number[], curl: number): V3[] {
  const joints: V3[] = [base]
  const bend = [curl * 0.62 - 0.12, curl * 1.35 + 0.06, curl * 1.95 + 0.14]
  let [x, y, z] = base
  for (let i = 0; i < 3; i++) {
    const flat = Math.cos(bend[i]) * lengths[i]
    x += Math.sin(heading + sway * i) * flat
    y += Math.cos(heading + sway * i) * flat
    z -= Math.sin(bend[i]) * lengths[i]
    joints.push([x, y, z])
  }
  return joints
}

/** The curl that brings the fingertip to depth `z`. */
function reach(base: V3, heading: number, sway: number, lengths: number[], z: number) {
  let lo = -0.25
  let hi = 1.1
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2
    if (finger(base, heading, sway, lengths, mid)[3][2] > z) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Every bone for a palm at (x, y), `lift` units off the glass, pressed by `press`. */
function pose(x: number, y: number, lift: number, press: number, touch: number[], thumb: number): Bone[] {
  const depth = lift * 1.95 - press * 0.055
  const spread = press * 2.2 - lift * 1.5
  // The elbow stays put low on the right, so the hand leans as it travels.
  const lean = clamp(x * -1.6 + 1, -9, 9) * rad
  const place = ([px, py, pz]: V3): V3 => [
    x + px * Math.cos(lean) + py * Math.sin(lean),
    y - px * Math.sin(lean) + py * Math.cos(lean),
    pz + depth + Math.max(0, 0.9 - py) * lift * 0.4,
  ]
  const bones: Bone[] = []
  const add = (a: V3, b: V3, ra: number, rb: number) => bones.push({ a, b, ra, rb })

  const wrist = place([0.42, -2.25, 1.3])
  // Palm: four long bones, the pad under the thumb and the one under the little finger.
  add(place([-0.05, -1.15, 1.18]), place([-0.9, 0.64, 0.47]), 0.56, 0.48)
  add(place([0.2, -1.2, 1.28]), place([-0.33, 0.82, 0.49]), 0.58, 0.49)
  add(place([0.46, -1.15, 1.25]), place([0.3, 0.72, 0.47]), 0.58, 0.48)
  add(place([0.66, -1.05, 1.1]), place([0.82, 0.32, 0.47]), 0.54, 0.45)
  add(place([0.7, -1.42, 0.6]), place([0.92, -0.35, 0.58]), 0.56, 0.48)
  add(place([-0.06, -1.36, 0.63]), place([-0.7, -0.62, 0.55]), 0.62, 0.57)
  // The back of the hand closes the hollow without touching the glass.
  add(place([0.14, -0.75, 1.36]), place([0, 0.2, 1.3]), 0.88, 0.84)
  // Wrist and arm, falling away from the glass.
  add(wrist, place([0.32, -1.5, 1.0]), 0.56, 0.72)
  add([x * 0.35 + 3.9, y * 0.3 - 7, 5.6 + lift], wrist, 1.2, 0.57)

  FINGERS.forEach((f, i) => {
    const heading = (f.turn + (i - 1.5) * spread) * rad + lean
    const sway = f.sway * rad
    const base = place([f.x, f.y, 0.42])
    const flat = reach(base, heading, sway, f.bones, f.r[3] * 0.82 - press * 0.03 + f.curl * 0.4)
    const j = finger(base, heading, sway, f.bones, mix(0.3 + i * 0.035 + f.curl, flat, touch[i]))
    // Never through the glass, however the springs swing.
    for (const p of j) p[2] = Math.max(p[2], f.r[3] * 0.7)
    for (let n = 0; n < 3; n++) add(j[n], j[n + 1], f.r[n], f.r[n + 1])
  })

  const root = place([-0.5, -1.1, 0.66])
  const knuckle = place([-1.5, -0.12, mix(0.62, 0.5, thumb)])
  const joint = place([-2.1, 0.68, mix(0.42, 0.4, thumb)])
  const tip = place([-2.36, 1.36 - lift * 0.15, mix(0.05, 0.19 - press * 0.02, thumb)])
  tip[2] = Math.max(tip[2], 0.15)
  joint[2] = Math.max(joint[2], 0.17)
  add(root, knuckle, 0.62, 0.45)
  add(knuckle, joint, 0.44, 0.355)
  add(joint, tip, 0.355, 0.26)
  return bones
}

function program(gl: WebGL2RenderingContext, fragment: string) {
  const made = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  gl.bindAttribLocation(made, 0, "p")
  gl.linkProgram(made)
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null
}

/** Any CSS colour as 0 to 1 RGB. */
function rgb(color: string): V3 {
  const c = document.createElement("canvas").getContext("2d")
  if (!c) return [0.1, 0.07, 0.07]
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

/** Units from the top to the bottom of the pane at size 1. */
const TALL = 8.5
/** From the palm to the edges of the hand, seen from the middle of the pane. */
const REACH = { left: 2.75, right: 2.1, top: 3.5, bottom: 3.35 }
/** How far off the glass the palm hovers at rest, of the full lift. */
const REST = 0.2
/** How far the pointer goes, in units, before the hand lifts and follows it. */
const STEP = 0.95

/** The same bones as plain strokes, softer the further they are. For browsers without WebGL2. */
function StillHand({ color, size }: { color: string; size: number }) {
  const bones = pose(0, 0, REST, 0, [1, 1, 1, 1], 1)
  const layers = [
    { blur: 0.42, opacity: 0.4, bones: bones.slice(7, 9) },
    { blur: 0.16, opacity: 0.62, bones: bones.filter((_, i) => i !== 7 && i !== 8) },
    // Only the fingertips touch.
    { blur: 0.05, opacity: 0.9, bones: bones.filter((_, i) => i >= 9 && i % 3 === 2).map((b) => ({ ...b, a: b.a.map((v, i) => mix(b.b[i], v, 0.45)) as V3 })) },
  ]
  const tall = TALL / size
  return (
    <svg aria-hidden viewBox={`${-0.35 - tall / 2} ${-1.05 - tall / 2} ${tall} ${tall}`} className="absolute inset-0 h-full w-full overflow-visible">
      {layers.map((layer) => (
        <g key={layer.blur} opacity={layer.opacity} style={{ filter: `blur(${layer.blur}px)` }} stroke={color} strokeLinecap="round">
          {layer.bones.map((b, i) => (
            <line key={i} x1={b.a[0]} y1={-b.a[1]} x2={b.b[0]} y2={-b.b[1]} strokeWidth={b.ra + b.rb} />
          ))}
        </g>
      ))}
    </svg>
  )
}

/** A hand on the far side of a frosted pane. It walks after the pointer and presses the glass. */
export function FrostedHand({
  handColor = "#1c1210",
  glassColor,
  frost = 1,
  printFade = 2.4,
  size = 1,
  pressed,
  onPressedChange,
  label = "A hand behind frosted glass. Press to touch the glass.",
  children,
  className,
}: FrostedHandProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const look = useRef({ handColor, frost, printFade, size })
  /** Where the hand should go in units from the middle, and whether it presses. */
  const want = useRef({ x: 0, y: 0, press: false })
  const wake = useRef<() => void>(() => {})
  /** Set when WebGL2 is missing or its context is lost: a still hand is drawn instead. */
  const [flat, setFlat] = useState(false)
  /** Goes up when a lost context comes back, to build everything again. */
  const [round, setRound] = useState(0)

  useEffect(() => {
    look.current = { handColor, frost, printFade, size }
    wake.current()
  }, [handColor, frost, printFade, size])

  useEffect(() => {
    if (pressed === undefined) return
    want.current.press = pressed
    wake.current()
  }, [pressed])

  useEffect(() => {
    const el = canvas.current
    const box = root.current
    const gl = el?.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!el || !box) return
    let gone = false
    const lost = (e: Event) => {
      e.preventDefault()
      gone = true
      wake.current = () => {}
      setFlat(true)
    }
    const back = () => {
      setFlat(false)
      setRound((n) => n + 1)
    }
    el.addEventListener("webglcontextlost", lost)
    el.addEventListener("webglcontextrestored", back)
    const unlisten = () => {
      el.removeEventListener("webglcontextlost", lost)
      el.removeEventListener("webglcontextrestored", back)
    }
    const hand = gl && program(gl, HAND)
    const glass = gl && program(gl, GLASS)
    if (!gl || !hand || !glass) {
      queueMicrotask(() => setFlat(true))
      return unlisten
    }
    const at = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const targets = [0, 1].map(() => ({ texture: gl.createTexture(), frame: gl.createFramebuffer() }))

    const still = matchMedia("(prefers-reduced-motion: reduce)")
    const x = new Spring(0, 1.45, 0.92)
    const y = new Spring(0, 1.45, 0.92)
    const lift = new Spring(1.15, 2, 0.95)
    const press = new Spring(0, 3.6, 0.62)
    const touch = [0, 1, 2, 3].map(() => new Spring(0, 3.4, 0.8))
    const thumb = new Spring(0, 2.6, 0.85)
    const all = [x, y, lift, press, ...touch, thumb]
    const stand = { x: 0, y: 0, moving: true }
    let [w, h, wide, tall, frame, last, prints, flip] = [0, 0, 0, 0, 0, 0, 0, 0]
    let color = ""
    let ink: V3 = [0, 0, 0]
    const a = new Float32Array(BONES * 4)
    const b = new Float32Array(BONES * 4)

    const step = (dt: number) => {
      const to = want.current
      if (Math.hypot(to.x - stand.x, to.y - stand.y) > (to.press ? 1.5 : STEP)) stand.moving = true
      // The place to land is fixed halfway down, or it would chase a slow pointer without ever landing.
      if (stand.moving && Math.hypot(x.x - to.x, y.x - to.y) > 0.55) [stand.x, stand.y] = [to.x, to.y]
      x.target = stand.x
      y.target = stand.y
      const far = Math.hypot(x.x - stand.x, y.x - stand.y)
      if (far < 0.12) stand.moving = false
      // It lifts on the way and comes down as it arrives: fingertips first, then the palm.
      // At rest only the fingertips and the thumb touch. A press lays the palm flat.
      lift.target = Math.max(to.press ? 0 : REST, clamp((far - 0.12) * 1.1, 0, 1))
      press.target = to.press && far < 0.5 ? 1 : 0
      touch.forEach((t, i) => (t.target = lift.x < FINGERS[i].lands ? 1 : 0))
      thumb.target = lift.x < 0.44 ? 1 : 0
      for (const s of all) {
        if (still.matches) s.jump()
        else s.step(dt)
      }
      if (still.matches) lift.x = lift.target = want.current.press ? 0 : REST
    }

    const paint = (dt: number) => {
      const o = look.current
      const span = TALL / o.size
      if (o.handColor !== color) ink = rgb((color = o.handColor))
      pose(x.x, y.x, Math.max(0, lift.x), press.x, touch.map((t) => clamp(t.x, 0, 1.1)), clamp(thumb.x, 0, 1.1)).forEach((bone, i) => {
        a.set([...bone.a, bone.ra], i * 4)
        b.set([...bone.b, bone.rb], i * 4)
      })
      const from = targets[flip]
      const into = targets[(flip = 1 - flip)]
      gl.disable(gl.BLEND)
      gl.useProgram(hand)
      gl.bindFramebuffer(gl.FRAMEBUFFER, into.frame)
      gl.viewport(0, 0, w, h)
      gl.bindTexture(gl.TEXTURE_2D, from.texture)
      gl.uniform4fv(at(hand, "A"), a)
      gl.uniform4fv(at(hand, "B"), b)
      gl.uniform2f(at(hand, "span"), (span * w) / h, span)
      // The palm rests a little under the middle, so the whole hand is centred.
      gl.uniform2f(at(hand, "middle"), -0.35, 1.05)
      gl.uniform1f(at(hand, "frost"), o.frost)
      // A hand that is still sliding leaves no print.
      gl.uniform1f(at(hand, "mark"), (0.55 + 0.45 * clamp(press.x, 0, 1)) * clamp(1.4 - Math.hypot(x.v, y.v) * 1.6, 0, 1))
      gl.uniform1f(at(hand, "fade"), o.printFade > 0 ? dt / o.printFade : 1)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.useProgram(glass)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, wide, tall)
      gl.bindTexture(gl.TEXTURE_2D, into.texture)
      gl.uniform3f(at(glass, "ink"), ...ink)
      gl.uniform1f(at(glass, "tall"), h / w)
      gl.uniform1f(at(glass, "prints"), o.printFade > 0 ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const tick = (now: number) => {
      frame = 0
      if (gone) return
      const dt = last ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 1 / 60
      last = now
      for (let i = 0; i < 4; i++) step(dt / 4)
      paint(dt)
      if (all.every((s) => s.still) && !stand.moving) prints += dt
      else prints = 0
      // Keep going until the last print has faded, then rest.
      if (prints < look.current.printFade + 0.2) frame = requestAnimationFrame(tick)
      else last = 0
    }
    wake.current = () => {
      prints = 0
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      const { clientWidth: cw, clientHeight: ch } = box
      if (!cw || !ch || gone) return
      const dpr = Math.min(2.5, devicePixelRatio || 1)
      el.width = wide = Math.round(cw * dpr)
      el.height = tall = Math.round(ch * dpr)
      // The hand is soft, so it is worked out on fewer pixels and scaled up smoothly.
      const fewer = Math.min(dpr, 1.5, Math.sqrt(420000 / (cw * ch)))
      w = Math.round(cw * fewer)
      h = Math.round(ch * fewer)
      for (const t of targets) {
        gl.bindTexture(gl.TEXTURE_2D, t.texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      wake.current()
    }
    const watch = new ResizeObserver(resize)
    watch.observe(box)
    return () => {
      unlisten()
      watch.disconnect()
      cancelAnimationFrame(frame)
      wake.current = () => {}
      // Whatever a lost context held went with it.
      if (gone) return
      for (const t of targets) {
        gl.deleteTexture(t.texture)
        gl.deleteFramebuffer(t.frame)
      }
      gl.deleteBuffer(buffer)
      gl.deleteProgram(hand)
      gl.deleteProgram(glass)
    }
  }, [round])

  /** Keeps the palm on the pane, so the hand never walks out of sight. */
  const go = (x: number, y: number) => {
    const box = root.current
    if (!box) return
    const span = TALL / size / 2
    const side = (span * box.clientWidth) / box.clientHeight
    want.current.x = clamp(x, Math.min(0, REACH.left - side), Math.max(0, side - REACH.right))
    want.current.y = clamp(y, Math.min(0, REACH.bottom - span), Math.max(0, span - REACH.top))
    wake.current()
  }
  const follow = (e: PointerEvent) => {
    const box = root.current
    if (!box) return
    const r = box.getBoundingClientRect()
    const unit = TALL / size / r.height
    go((e.clientX - r.left - r.width / 2) * unit, (r.top + r.height / 2 - e.clientY) * unit)
  }
  const push = (on: boolean) => {
    if (pressed === undefined) want.current.press = on
    onPressedChange?.(on)
    wake.current()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (move) {
      e.preventDefault()
      go(want.current.x + move[0], want.current.y + move[1])
    } else if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault()
      push(true)
    }
  }

  return (
    <div
      ref={root}
      role="button"
      tabIndex={0}
      aria-label={label}
      className={cn(
        "relative isolate h-full w-full cursor-pointer touch-pan-y overflow-hidden select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground",
        !glassColor && "bg-neutral-100 dark:bg-neutral-400",
        className,
      )}
      style={glassColor ? { backgroundColor: glassColor } : undefined}
      onPointerMove={follow}
      onPointerDown={(e) => {
        follow(e)
        push(true)
      }}
      onPointerUp={() => push(false)}
      onPointerCancel={() => push(false)}
      onPointerLeave={(e) => e.buttons > 0 && push(false)}
      onKeyDown={onKeyDown}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && push(false)}
      onBlur={() => push(false)}
    >
      {/* Light behind the pane: even by day, one lamp low on the right by night. */}
      <div aria-hidden className="absolute inset-0 bg-radial-[at_40%_30%] from-white/70 to-black/5 dark:from-white/60 dark:to-black/65" />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" style={flat ? { display: "none" } : undefined} />
      {flat && <StillHand color={handColor} size={size} />}
      {children && <div className="pointer-events-none absolute inset-0">{children}</div>}
    </div>
  )
}
