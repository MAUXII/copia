"use client"

// Rebuilt from Glass orb of drifting blobs by Aditya Induraj (https://x.com/indurajaditya/status/2123851350492721214).
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { cn } from "@/lib/utils"

export type GlassOrbProps = {
  /** Diameter in px. */
  size?: number
  /** How fast the blobs drift. 0 holds them still. */
  speed?: number
  /** How strongly the glass bends what is inside, from 0 (a clear disc) to 1 (heavy glass). */
  refraction?: number
  /** Deep colour: the largest drop and two more. */
  color1?: string
  /** Main colour: three drops and a vapour. */
  color2?: string
  /** Bright colour: two drops and a vapour. */
  color3?: string
  /** Warm colour: the small front drop, a vapour and the tint of the rim. */
  color4?: string
  /** What fills the ball between the blobs. Unset: near white in light, near black in dark. */
  glassColor?: string
  /** What a screen reader calls the orb. */
  label?: string
  className?: string
}

const COUNT = 14

/** The amber drop that rides in front of the first one. */
const RIDER = 1
/** Colour (0 to 3, or 4 for white vapour), radius, home, three speeds and three phases of every blob. */
const BLOBS = [
  // Drops with a skin, all of different sizes and spread out, so some are always in view.
  [0, 0.28, -0.22, 0.2, 0.1, 0.31, 0.23, 0.19, 0.4, 2.1, 4.4],
  [3, 0.135, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0.23, 0.4, -0.3, 0.12, 0.22, -0.29, 0.26, 5.1, 3.9, 0.3],
  [2, 0.19, 0.36, 0.38, -0.1, 0.25, 0.33, -0.2, 2.7, 1.1, 5.7],
  [1, 0.15, -0.42, -0.42, 0.15, -0.36, -0.21, 0.3, 1.9, 5.3, 3.1],
  [0, 0.17, 0.06, -0.54, -0.2, -0.27, 0.37, 0.22, 3.3, 0.7, 1.2],
  [1, 0.1, 0.02, 0.62, 0.2, 0.4, -0.31, -0.25, 0.9, 3, 5],
  [2, 0.13, -0.6, 0.02, -0.35, 0.33, 0.28, -0.3, 4.4, 1.7, 2.6],
  [0, 0.085, 0.62, 0.04, 0.3, -0.38, 0.3, 0.27, 1.2, 4.1, 0.6],
  // Vapour behind them.
  [3, 0.42, -0.3, -0.42, 0.1, 0.21, -0.24, -0.28, 4.1, 0.1, 3.6],
  [2, 0.34, 0.5, -0.36, -0.1, -0.3, 0.26, -0.34, 0.2, 4.6, 2.2],
  [1, 0.34, -0.1, 0.5, 0.1, 0.24, 0.2, 0.31, 2.2, 2.9, 0.8],
  [4, 0.44, 0.5, 0.36, 0.1, -0.23, -0.28, 0.2, 5.6, 1.9, 4],
  [4, 0.34, -0.6, 0.1, -0.2, 0.28, 0.22, -0.26, 2.4, 5, 1.5],
]

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uStretch;
uniform float uBend;
uniform float uDark;
uniform vec4 uBlob[${COUNT}];
uniform vec3 uColor[5];
uniform int uKind[${COUNT}];
uniform vec3 uGlass;
out vec4 o;

/** How much of blob i a ray meets, and how far along. Far blobs are out of focus. */
vec2 blob(int i, vec3 from, vec3 dir, float haze, float gone) {
  vec4 b = uBlob[i];
  vec3 to = b.xyz - from;
  float along = dot(to, dir);
  float off = sqrt(max(dot(to, to) - along * along, 0.0));
  float vapour = smoothstep(0.29, 0.34, b.w);
  // Big drops are vapour, small ones have a skin.
  float soft = haze + mix(0.13, 0.3, vapour) * smoothstep(0.7, 1.7, along + gone) + 0.24 * vapour;
  float c = 1.0 - smoothstep(b.w - soft * 0.75, b.w + soft * 0.65 + 0.014, off);
  // A blob the ray starts in, or one behind it, fades instead of popping.
  return vec2(c * smoothstep(-0.05, 0.12, along), along - sqrt(max(b.w * b.w - off * off, 0.0)));
}

/**
 * Every blob along one ray. Blobs that touch melt into each other.
 * Each pair is worked out again on purpose: keeping the results in local arrays
 * makes Windows browsers spend over four seconds compiling this.
 */
vec4 trace(vec3 from, vec3 dir, float haze, float gone) {
  vec3 sum = vec3(0.0);
  float total = 1e-4;
  float clear = 1.0;
  for (int i = 0; i < ${COUNT}; i++) {
    vec2 me = blob(i, from, dir, haze, gone);
    clear *= 1.0 - me.x;
    if (me.x < 0.002) continue;
    float w = me.x;
    for (int j = 0; j < ${COUNT}; j++) {
      if (j == i) continue;
      // How surely blob j stands in front of blob i.
      vec2 it = blob(j, from, dir, haze, gone);
      w *= 1.0 - it.x * smoothstep(-0.13, 0.13, me.y - it.y);
    }
    w = max(w, 1e-5);
    vec4 b = uBlob[i];
    vec3 where = from + dir * me.y;
    vec3 n = (where - b.xyz) / b.w;
    vec3 base = uColor[uKind[i]];
    // Light falls through from below, so a blob is deeper on top and glows underneath.
    float glow = dot(n, normalize(vec3(0.12, -0.75, 0.55)));
    vec3 tone = base * (0.95 + 0.17 * glow);
    tone = mix(tone, vec3(1.0), 0.12 * pow(max(glow, 0.0), 3.0) + haze * 0.35 * (1.0 - uDark));
    // The haze between us and a far blob, thickest under the middle of the ball.
    vec2 mid = where.xy - vec2(0.02, -0.28);
    float fog = exp(-5.0 * dot(mid, mid)) * smoothstep(0.4, 1.4, dot(b.xyz - from, dir) + gone);
    sum += w * mix(tone, mix(vec3(1.0), base * 1.25 + 0.12, uDark), fog * mix(0.42, 0.7, smoothstep(0.29, 0.34, b.w)));
    total += w;
  }
  return vec4(sum / total * (1.0 - clear), 1.0 - clear);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y) * ${(1.12).toFixed(2)};
  p /= uStretch;
  float r = length(p);
  float px = fwidth(r);
  float edge = 1.0 - smoothstep(1.0 - px * 1.5, 1.0, r);
  if (edge <= 0.0) { o = vec4(0.0); return; }
  float z = sqrt(max(1.0 - r * r, 0.0004));
  vec3 n = vec3(p, z);
  vec3 dir = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / (1.0 + 0.62 * uBend));

  // Straight through the ball, then once more off the inside of its back wall.
  vec4 near = trace(n, dir, 0.0, 0.0);
  float across = -2.0 * dot(n, dir);
  vec3 wall = n + dir * across;
  vec3 back = reflect(dir, -wall);
  vec4 far = trace(wall, back, 0.26, 0.6);
  // Dark glass fills up with the colour of what hangs in it, or thin vapour would look muddy.
  float full = mix(far.a, clamp(far.a * 3.0, 0.0, 1.0), uDark);
  vec3 deep = mix(uGlass, far.rgb / max(far.a, 1e-3), full * 0.9);
  // Where nothing hangs, the ball is lit from its middle.
  vec3 col = near.rgb + deep * (1.0 - near.a);

  float rim = pow(1.0 - z, 3.0);
  // The skin of the glass gathers the colour behind it and catches the sky.
  col = mix(col, col * mix(1.08, 1.35, uDark) + uColor[3] * 0.1, rim * 0.6);
  // In light glass the edge has to hold against a white page.
  col *= 1.0 - (1.0 - uDark) * smoothstep(0.86, 1.0, r) * 0.3 * (1.0 - vec3(0.85, 0.95, 0.35));
  float sky = pow(1.0 - z, 5.0) * smoothstep(-0.5, 0.9, n.y + n.x * -0.4);
  col += sky * mix(0.2, 0.42, uDark);
  float line = smoothstep(0.965, 0.995, r);
  col = mix(col, mix(uColor[3], vec3(1.0), mix(0.35, 0.6, uDark)), line * mix(0.5, 0.3, uDark));
  // A soft window high on the front, and its small echo low on the back.
  vec2 w = p - vec2(-0.36, 0.56);
  w = mat2(0.84, -0.54, 0.54, 0.84) * w;
  col += (1.0 - smoothstep(0.0, 1.0, length(w / vec2(0.44, 0.2)))) * 0.18;
  vec2 e = p - vec2(0.44, -0.7);
  e = mat2(0.85, -0.53, 0.53, 0.85) * e;
  col += (1.0 - smoothstep(0.1, 1.0, length(e / vec2(0.4, 0.1)))) * 0.1;

  o = vec4(min(col, 1.0) * edge, edge);
}`

/** Parses any CSS colour, oklch included, by painting it into one pixel. */
function toRgb(color: string, probe: CanvasRenderingContext2D) {
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  console.warn(gl.getProgramInfoLog(program))
  return null
}

type Quat = [number, number, number, number]

function multiply([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat {
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
}

/** Turns `q` by `x` radians round the upright axis and `y` round the level one. */
function turn(q: Quat, x: number, y: number): Quat {
  const angle = Math.hypot(x, y)
  if (angle < 1e-6) return q
  const s = Math.sin(angle / 2) / angle
  const next = multiply([y * s, x * s, 0, Math.cos(angle / 2)], q)
  const length = Math.hypot(...next)
  return next.map((v) => v / length) as Quat
}

function rotate([x, y, z, w]: Quat, v: number[]) {
  const tx = 2 * (y * v[2] - z * v[1])
  const ty = 2 * (z * v[0] - x * v[2])
  const tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
}

/** A glass ball with soft drops of colour drifting inside. Drag to stir them. */
export function GlassOrb({
  size = 240,
  speed = 1,
  refraction = 0.6,
  color1 = "#0c9a53",
  color2 = "#1fcb5f",
  color3 = "#96ee00",
  color4 = "#ffc900",
  glassColor,
  label = "Glass orb. Use the arrow keys to turn it.",
  className,
}: GlassOrbProps) {
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const swatch = useRef<HTMLSpanElement>(null)
  const live = useRef({ speed, refraction })
  const redraw = useRef<(() => void) | null>(null)
  const [flat, setFlat] = useState(false)
  // Goes up when the browser hands a lost GPU context back.
  const [life, setLife] = useState(0)

  useEffect(() => {
    live.current = { speed, refraction }
    redraw.current?.()
  }, [speed, refraction, color1, color2, color3, color4, glassColor])

  useEffect(() => {
    const el = root.current
    const holder = host.current
    const colors = swatch.current
    if (!(el && holder && colors)) return
    // A canvas of its own for every run, so its context can be given up.
    const canvas = document.createElement("canvas")
    canvas.className = "block size-full"
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, premultipliedAlpha: true })
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    const program = gl && createProgram(gl)
    if (!(gl && probe && program)) {
      setFlat(true)
      return
    }
    setFlat(false)
    holder.append(canvas)
    gl.useProgram(program)
    gl.bindVertexArray(gl.createVertexArray())
    const at = (name: string) => gl.getUniformLocation(program, name)
    const uniform = { res: at("uRes"), stretch: at("uStretch"), bend: at("uBend"), dark: at("uDark"), blob: at("uBlob"), color: at("uColor"), glass: at("uGlass"), kind: at("uKind") }
    gl.uniform1iv(uniform.kind, BLOBS.map(([kind]) => kind))
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")

    let raf = 0
    let last = 0
    let time = 7.4
    let onScreen = true
    let painted = ""
    let spin: Quat = [0, 0, 0, 1]
    // Turning speed in radians a second, the lean towards the pointer, and the squash of the glass.
    let vx = 0
    let vy = 0
    const lean = { x: 0, y: 0, tx: 0, ty: 0 }
    const press = { at: 0, v: 0, to: 0 }
    let held: { id: number; x: number; y: number; t: number } | null = null
    const blobs = new Float32Array(COUNT * 4)

    const readColors = () => {
      const styles = [...colors.children].map((child) => getComputedStyle(child).color)
      const key = styles.join()
      if (key === painted) return
      painted = key
      const rgb = styles.map((color) => toRgb(color, probe))
      gl.uniform3fv(uniform.glass, rgb[4])
      // White vapour in light glass. In dark glass it is a pale glow, tinted by the first colours.
      const light = rgb[4][0] * 0.3 + rgb[4][1] * 0.6 + rgb[4][2] * 0.1
      const dark = 1 - Math.min(1, Math.max(0, (light - 0.25) / 0.5))
      const pale = rgb[4].map((v, i) => (1 - dark) * v + dark * (rgb[1][i] * 0.35 + rgb[2][i] * 0.2 + 0.5))
      gl.uniform3fv(uniform.color, [...rgb.slice(0, 4), pale].flat())
      gl.uniform1f(uniform.dark, dark)
    }

    const draw = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const side = Math.max(1, Math.round(el.offsetWidth * 1.12 * ratio))
      if (canvas.width !== side) {
        canvas.width = canvas.height = side
        gl.viewport(0, 0, side, side)
      }
      readColors()
      BLOBS.forEach(([, r, hx, hy, hz, sx, sy, sz, px, py, pz], i) => {
        const [x, y, z] = rotate(spin, [
          hx + 0.17 * Math.sin(time * sx * 2.6 + px),
          hy + 0.17 * Math.sin(time * sy * 2.6 + py),
          hz + 0.17 * Math.sin(time * sz * 2.6 + pz),
        ])
        const breath = 1 + 0.08 * Math.sin(time * 0.9 + i * 1.7)
        // The big vapours keep to the back, so the small drops stay in view.
        const depth = r > 0.3 ? z * 0.58 - 0.42 : z * 0.7 + 0.14
        // The lean slides near drops further than far ones, as looking round the ball would.
        blobs.set([x + lean.x * 0.16 * (depth + 0.7), y + lean.y * 0.16 * (depth + 0.7), depth, r * breath], i * 4)
      })
      // It circles the edge of the drop it follows, nearest to us of all and never over its middle.
      const rider = RIDER * 4
      const round = -0.9 + 0.7 * Math.sin(time * 0.37)
      blobs[rider] = blobs[0] + 0.29 * Math.cos(round)
      blobs[rider + 1] = blobs[1] + 0.29 * Math.sin(round)
      blobs[rider + 2] = 0.7
      gl.uniform2f(uniform.res, side, side)
      const wide = Math.min(0.045, Math.abs(vx) * 0.006)
      const tall = Math.min(0.045, Math.abs(vy) * 0.006)
      gl.uniform2f(uniform.stretch, 1 - press.at + wide - tall * 0.6, 1 - press.at + tall - wide * 0.6)
      gl.uniform1f(uniform.bend, live.current.refraction)
      gl.uniform4fv(uniform.blob, blobs)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const frame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0, (now - (last || now - 16)) / 1000))
      last = now
      if (!media.matches) {
        time += dt * live.current.speed
        const follow = 1 - Math.exp(-dt * 7)
        lean.x += (lean.tx - lean.x) * follow
        lean.y += (lean.ty - lean.y) * follow
        if (!held) {
          spin = turn(spin, vx * dt, vy * dt)
          const slow = Math.exp(-dt * 1.7)
          vx *= slow
          vy *= slow
        }
        press.v += ((press.to - press.at) * 420 - press.v * 15) * dt
        press.at += press.v * dt
      }
      draw()
      raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
      if (!onScreen || document.hidden || gl.isContextLost()) return
      if (media.matches) draw()
      else raf = requestAnimationFrame(frame)
    }
    redraw.current = () => media.matches && draw()

    const local = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 }
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || held) return
      const p = local(e)
      if (Math.hypot(p.x, p.y) > 1.02) return
      held = { id: e.pointerId, ...p, t: e.timeStamp }
      vx = vy = 0
      press.to = 0.04
      if (e.isTrusted) el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const p = local(e)
      lean.tx = Math.max(-1, Math.min(1, p.x))
      lean.ty = Math.max(-1, Math.min(1, p.y))
      if (!held || held.id !== e.pointerId) return
      const dt = Math.max(0.008, (e.timeStamp - held.t) / 1000)
      const dx = (p.x - held.x) * 1.5
      const dy = (held.y - p.y) * 1.5
      spin = turn(spin, dx, dy)
      vx += (dx / dt - vx) * 0.35
      vy += (dy / dt - vy) * 0.35
      held = { id: e.pointerId, ...p, t: e.timeStamp }
      if (media.matches) draw()
    }
    const up = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      // A pause before letting go means: leave it there.
      if (e.timeStamp - held.t > 90) vx = vy = 0
      vx = Math.max(-9, Math.min(9, vx))
      vy = Math.max(-9, Math.min(9, vy))
      held = null
      press.to = 0
    }
    const leave = () => {
      lean.tx = lean.ty = 0
    }
    const key = (e: KeyboardEvent) => {
      const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0
      const y = { ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0
      if (!(x || y)) return
      e.preventDefault()
      if (media.matches) {
        spin = turn(spin, x * 0.3, y * 0.3)
        draw()
      } else {
        vx = Math.max(-6, Math.min(6, vx + x * 1.8))
        vy = Math.max(-6, Math.min(6, vy + y * 1.8))
      }
    }

    const resize = new ResizeObserver(() => !raf && wake())
    resize.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      wake()
    })
    seen.observe(el)
    // With reduced motion nothing runs, so a theme change has to be noticed here.
    const theme = window.setInterval(() => media.matches && onScreen && draw(), 250)
    const lost = (e: Event) => {
      e.preventDefault()
      cancelAnimationFrame(raf)
    }
    const restored = () => setLife((n) => n + 1)
    canvas.addEventListener("webglcontextlost", lost)
    canvas.addEventListener("webglcontextrestored", restored)
    document.addEventListener("visibilitychange", wake)
    media.addEventListener("change", wake)
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    el.addEventListener("pointerleave", leave)
    el.addEventListener("keydown", key)
    draw()
    wake()

    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(theme)
      redraw.current = null
      resize.disconnect()
      seen.disconnect()
      canvas.removeEventListener("webglcontextlost", lost)
      canvas.removeEventListener("webglcontextrestored", restored)
      document.removeEventListener("visibilitychange", wake)
      media.removeEventListener("change", wake)
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      el.removeEventListener("pointerleave", leave)
      el.removeEventListener("keydown", key)
      gl.getExtension("WEBGL_lose_context")?.loseContext()
      canvas.remove()
    }
  }, [life])

  return (
    <div
      ref={root}
      role="img"
      aria-label={label}
      tabIndex={0}
      className={cn("relative shrink-0 cursor-grab touch-none rounded-full select-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring active:cursor-grabbing", className)}
      style={{ width: size, height: size }}
    >
      {/* The shader reads its colours here, so the theme and any CSS colour work. */}
      <span ref={swatch} aria-hidden className="hidden">
        {[color1, color2, color3, color4].map((color, i) => (
          <span key={i} style={{ color }} />
        ))}
        <span
          className="text-(--orb-light) dark:text-(--orb-dark)"
          style={{ "--orb-light": glassColor ?? "#fbfdf2", "--orb-dark": glassColor ?? "#0d1a12" } as CSSProperties}
        />
      </span>
      {/* A little larger than the ball, so it has room to stretch. */}
      <div ref={host} aria-hidden className="pointer-events-none absolute -inset-[6%]" />
      {flat && (
        <div
          aria-hidden
          className="absolute inset-0 rounded-full"
          style={{
            background: `radial-gradient(circle at 34% 26%, #fff9, transparent 22%), radial-gradient(circle at 62% 38%, ${color1} 0 14%, transparent 40%), radial-gradient(circle at 28% 48%, ${color2} 0 18%, transparent 46%), radial-gradient(circle at 70% 74%, ${color3} 0 16%, transparent 44%), ${color4}`,
          }}
        />
      )}
    </div>
  )
}
