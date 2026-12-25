"use client"

// Rebuilt from Bubbles over stripes by M:PY (https://x.com/M_Pierini/status/2112494787383456124).
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react"
import { cn } from "@/lib/utils"

export type StripeBubblesHandle = {
  /** Lets a bubble go at a point from 0,0 (top left) to 1,1 (bottom right). `radius` is in px. */
  blow: (x: number, y: number, radius?: number) => void
}

export type StripeBubblesProps = {
  /** How many bubbles keep falling by themselves. */
  count?: number
  /** Height of one stripe and its gap together, in px. */
  stripe?: number
  /** Share of that height the stripe takes, from 0 to 1. */
  weight?: number
  /** Turns the stripes, in degrees. */
  angle?: number
  /** How far a bubble bends the stripes behind it, from 0 (flat, as in the original) to 1. */
  bend?: number
  /** How far red, green and blue come apart as a bubble moves. */
  split?: number
  /** How fast bubbles fall. Negative numbers make them rise. */
  gravity?: number
  /** Colour of the stripes. Unset: ink on a light theme, cream on a dark one. */
  stripeColor?: string
  /** Colour between the stripes. Unset: cream on a light theme, ink on a dark one. */
  gapColor?: string
  /** What a screen reader calls the area. */
  label?: string
  /** Let bubbles go from code. */
  ref?: Ref<StripeBubblesHandle>
  /** Extra classes. Set the size here. */
  className?: string
}

/** The most bubbles the shader draws. */
const MAX = 28
/** How long green lags behind blue, and red behind green, in seconds. */
const LAG = 0.034

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uRatio;
uniform vec3 uStripes;  // period, weight, angle
uniform float uBend;
uniform int uCount;
uniform vec4 uHead[${MAX}]; // blue x, y, green x, y
uniform vec4 uTail[${MAX}]; // red x, y, radius, how much of the bend is left
uniform vec3 uInk;
uniform vec3 uGap;
out vec4 o;

/** 1 on a stripe, 0 in the gap, one pixel of blur between them. */
float stripes(vec2 p, float px) {
  p -= uRes * 0.5;
  float y = dot(p, vec2(-sin(uStripes.z), cos(uStripes.z)));
  float d = abs(fract(y / uStripes.x) - 0.5) * uStripes.x;
  return 1.0 - smoothstep(-px, px, d - uStripes.x * uStripes.y * 0.5);
}

float channel(int c, vec2 p, float px) {
  float flip = 0.0;
  vec2 at = p;
  for (int i = 0; i < uCount; i++) {
    vec4 head = uHead[i];
    vec4 tail = uTail[i];
    vec2 away = p - (c == 2 ? head.xy : c == 1 ? head.zw : tail.xy);
    float r = tail.z;
    float d = length(away);
    if (d > r + 1.0) continue;
    float q = min(d / r, 1.0);
    // A ball of water: the middle magnifies, the rim swings round to the far side.
    float h = sqrt(1.0 - q * q);
    at -= away * uBend * tail.w * (0.36 * h - 0.75 * q * q * q * (1.0 - h));
    float inside = 1.0 - smoothstep(-0.6 / uRatio, 0.6 / uRatio, d - r);
    // Two bubbles over each other turn the picture back again.
    flip = flip + inside - 2.0 * flip * inside;
  }
  float s = stripes(at, px);
  return s + flip - 2.0 * s * flip;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uRatio - gl_FragCoord.y) / uRatio;
  float px = 0.5 / uRatio;
  vec3 on = vec3(channel(0, p, px), channel(1, p, px), channel(2, p, px));
  o = vec4(mix(uGap, uInk, on), 1.0);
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
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

type Bubble = {
  /** Blue, green and red discs. Each one runs after the one before. */
  x: number[]
  y: number[]
  vx: number
  vy: number
  /** Radius now, its speed, and the radius it wants. */
  r: number
  vr: number
  size: number
  /** Heavier ones fall a little faster. */
  pace: number
  sway: number
  /** Falls again from the top when it leaves. Bubbles you blow do not. */
  stays: boolean
  held: boolean
}

/** Sizes of the bubbles that fall by themselves, as shares of the shorter side. */
const SIZES = [0.17, 0.085, 0.125, 0.07, 0.145, 0.1, 0.06, 0.115]

/** Bubbles that fall over hard stripes, turn them inside out and split into red, green and blue as they speed up. */
export function StripeBubbles({
  count = 8,
  stripe = 24,
  weight = 0.48,
  angle = 0,
  bend = 0.45,
  split = 1,
  gravity = 1,
  stripeColor,
  gapColor,
  label = "Blow a bubble",
  ref,
  className,
}: StripeBubblesProps) {
  const root = useRef<HTMLButtonElement>(null)
  const host = useRef<HTMLSpanElement>(null)
  const swatch = useRef<HTMLSpanElement>(null)
  const live = useRef({ count, stripe, weight, angle, bend, split, gravity })
  const redraw = useRef<(() => void) | null>(null)
  const blow = useRef<StripeBubblesHandle["blow"] | null>(null)
  const [flat, setFlat] = useState(false)
  // Goes up when the browser hands a lost GPU context back.
  const [life, setLife] = useState(0)

  useEffect(() => {
    live.current = { count, stripe, weight, angle, bend, split, gravity }
    redraw.current?.()
  }, [count, stripe, weight, angle, bend, split, gravity, stripeColor, gapColor])

  useImperativeHandle(ref, () => ({ blow: (x, y, radius) => blow.current?.(x, y, radius) }), [])

  useEffect(() => {
    const el = root.current
    const holder = host.current
    const colors = swatch.current
    if (!(el && holder && colors)) return
    // A canvas of its own for every run, so its context can be given up.
    const canvas = document.createElement("canvas")
    canvas.className = "block size-full"
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false })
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
    const uniform = { res: at("uRes"), ratio: at("uRatio"), stripes: at("uStripes"), bend: at("uBend"), count: at("uCount"), head: at("uHead"), tail: at("uTail"), ink: at("uInk"), gap: at("uGap") }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")

    let width = 0
    let height = 0
    let raf = 0
    let last = 0
    let time = 0
    let made = 0
    let onScreen = true
    let painted = ""
    let bubbles: Bubble[] = []
    let holding: Bubble | null = null
    const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, over: false }
    const head = new Float32Array(MAX * 4)
    const tail = new Float32Array(MAX * 4)

    const make = (x: number, y: number, size: number, stays: boolean): Bubble => ({
      x: [x, x, x],
      y: [y, y, y],
      vx: 0,
      vy: 0,
      r: stays ? size : 1,
      vr: 0,
      size,
      pace: 0.85 + size / 260,
      sway: made * 2.4,
      stays,
      held: false,
    })
    /** The next falling bubble. The golden ratio keeps neighbours apart without looking regular. */
    const drop = (y: number) => {
      const size = SIZES[made % SIZES.length] * Math.min(width, height, 520)
      const x = ((made * 0.618 + 0.32) % 1) * (width - size * 1.4) + size * 0.7
      made++
      return make(x, y, size, true)
    }
    const settle = () => {
      const wanted = Math.min(MAX - 6, Math.max(0, Math.round(live.current.count)))
      const falling = bubbles.filter((b) => b.stays)
      for (let i = falling.length; i < wanted; i++) bubbles.push(drop(((i * 0.38 + 0.16) % 1) * height))
      if (falling.length > wanted) {
        const extra = new Set(falling.slice(wanted))
        bubbles = bubbles.filter((b) => !extra.has(b))
      }
    }

    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (w < 2 || h < 2) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      if (width && (w !== width || h !== height)) {
        for (const b of bubbles) {
          b.x = b.x.map((x) => (x * w) / width)
          b.y = b.y.map((y) => (y * h) / height)
        }
      }
      width = w
      height = h
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uniform.res, w, canvas.height / ratio)
      gl.uniform1f(uniform.ratio, ratio)
    }

    const draw = () => {
      if (width < 2) return
      const styles = [...colors.children].map((child) => getComputedStyle(child).color)
      if (styles.join() !== painted) {
        painted = styles.join()
        gl.uniform3fv(uniform.ink, toRgb(styles[0], probe))
        gl.uniform3fv(uniform.gap, toRgb(styles[1], probe))
      }
      const { stripe, weight, angle, bend } = live.current
      bubbles.slice(0, MAX).forEach((b, i) => {
        head.set([b.x[0], b.y[0], b.x[1], b.y[1]], i * 4)
        tail.set([b.x[2], b.y[2], Math.max(0.5, b.r), Math.min(1, b.r / 14)], i * 4)
      })
      gl.uniform3f(uniform.stripes, Math.max(4, stripe), Math.min(0.95, Math.max(0.05, weight)), (angle * Math.PI) / 180)
      gl.uniform1f(uniform.bend, Math.min(1, Math.max(0, bend)))
      gl.uniform1i(uniform.count, Math.min(MAX, bubbles.length))
      gl.uniform4fv(uniform.head, head)
      gl.uniform4fv(uniform.tail, tail)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const step = (dt: number) => {
      const { gravity, split } = live.current
      const scale = Math.min(1.6, Math.max(0.6, height / 360))
      for (const b of bubbles) {
        b.vr += ((b.size - b.r) * 190 - b.vr * 13) * dt
        b.r += b.vr * dt
        if (b.held) {
          // Blowing: it keeps growing under the pointer.
          b.size = Math.min(Math.min(width, height) * 0.3, b.size + 46 * dt)
          b.vx += ((pointer.x - b.x[0]) * 160 - b.vx * 22) * dt
          b.vy += ((pointer.y - b.y[0]) * 160 - b.vy * 22) * dt
        } else {
          // Falling speeds up on the way down, against a little drag, as in the original.
          b.vy += (250 * scale * gravity * b.pace - b.vy * 0.95) * dt
          b.vx += (Math.sin(time * 0.9 + b.sway) * 16 - b.vx * 1.5) * dt
          const dx = b.x[0] - pointer.x
          const dy = b.y[0] - pointer.y
          const gap = Math.hypot(dx, dy) || 1
          const reach = b.r + 34
          if (pointer.over && gap < reach) {
            // The pointer is a finger in water: it shoves, and drags along what it passes.
            const near = 1 - gap / reach
            b.vx += ((dx / gap) * 2600 * near + pointer.vx * 5 * near) * dt
            b.vy += ((dy / gap) * 2600 * near + pointer.vy * 5 * near) * dt
          }
        }
        const top = 1500
        b.vx = Math.max(-top, Math.min(top, b.vx))
        b.vy = Math.max(-top, Math.min(top, b.vy))
      }
      // Bubbles press each other apart softly; a little overlap is allowed because it looks good.
      for (let i = 0; i < bubbles.length; i++) {
        for (let j = i + 1; j < bubbles.length; j++) {
          const a = bubbles[i]
          const b = bubbles[j]
          const dx = b.x[0] - a.x[0]
          const dy = b.y[0] - a.y[0]
          const gap = Math.hypot(dx, dy) || 1
          const over = (a.r + b.r) * 0.94 - gap
          if (over <= 0) continue
          const push = (over * 90 * dt) / (a.size + b.size)
          a.vx -= (dx / gap) * push * b.size
          a.vy -= (dy / gap) * push * b.size
          b.vx += (dx / gap) * push * a.size
          b.vy += (dy / gap) * push * a.size
        }
      }
      const chase = 1 - Math.exp(-dt / Math.max(0.0005, LAG * split))
      bubbles = bubbles.filter((b) => {
        b.x[0] += b.vx * dt
        b.y[0] += b.vy * dt
        for (const c of [1, 2]) {
          b.x[c] += (b.x[c - 1] - b.x[c]) * chase
          b.y[c] += (b.y[c - 1] - b.y[c]) * chase
        }
        if (b.held) return true
        // Sides give a little and send it back.
        if (b.x[0] < b.r * 0.4) b.vx += (b.r * 0.4 - b.x[0]) * 40 * dt
        if (b.x[0] > width - b.r * 0.4) b.vx -= (b.x[0] - width + b.r * 0.4) * 40 * dt
        const down = live.current.gravity >= 0
        const gone = down ? Math.min(...b.y) - b.r > height : Math.max(...b.y) + b.r < 0
        const lost = down ? b.y[0] + b.r < -height * 0.6 : b.y[0] - b.r > height * 1.6
        if (!gone && !lost) return true
        if (!b.stays) return false
        const next = drop(0)
        next.y = next.y.map(() => (down ? -next.size * 1.1 : height + next.size * 1.1))
        next.vy = (down ? 60 : -60) * scale
        Object.assign(b, next)
        return true
      })
    }

    const frame = (now: number) => {
      const dt = Math.min(0.034, Math.max(0, (now - (last || now - 16)) / 1000))
      last = now
      time += dt
      step(dt / 2)
      step(dt / 2)
      pointer.vx *= Math.exp(-dt * 9)
      pointer.vy *= Math.exp(-dt * 9)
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
    redraw.current = () => {
      settle()
      if (media.matches) draw()
    }

    const add = (x: number, y: number, size: number) => {
      const made = make(x, y, size, false)
      const extra = bubbles.filter((b) => !b.stays)
      if (bubbles.length >= MAX) bubbles = bubbles.filter((b) => b !== extra[0])
      bubbles.push(made)
      if (media.matches) {
        made.r = size
        draw()
      }
      return made
    }
    blow.current = (x, y, radius = 38) => void add(x * width, y * height, radius)

    const local = (e: MouseEvent) => {
      const box = el.getBoundingClientRect()
      // Rects are in screen px: undo any CSS scale around the piece.
      const k = box.width / el.offsetWidth || 1
      return { x: (e.clientX - box.left) / k, y: (e.clientY - box.top) / k }
    }
    const move = (e: PointerEvent) => {
      const p = local(e)
      const dt = Math.max(0.008, (e.timeStamp - pointer.t) / 1000)
      if (pointer.over && dt < 0.2) {
        pointer.vx += ((p.x - pointer.x) / dt - pointer.vx) * 0.4
        pointer.vy += ((p.y - pointer.y) / dt - pointer.vy) * 0.4
      }
      pointer.x = p.x
      pointer.y = p.y
      pointer.t = e.timeStamp
      pointer.over = true
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || holding) return
      move(e)
      holding = add(pointer.x, pointer.y, 24)
      holding.held = !media.matches
      if (e.isTrusted) el.setPointerCapture(e.pointerId)
    }
    const up = () => {
      if (!holding) return
      holding.held = false
      holding = null
      // Let go of the space around it, or the pointer would shove it off at once.
      pointer.over = false
    }
    const leave = () => {
      pointer.over = false
    }
    // A press from the keyboard has no pointer behind it.
    const click = (e: MouseEvent) => {
      if (e.detail === 0) blow.current?.(0.15 + Math.random() * 0.7, 0.2 + Math.random() * 0.3, 24 + Math.random() * 30)
    }

    const resize = new ResizeObserver(() => {
      measure()
      settle()
      if (!raf) draw()
    })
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
    el.addEventListener("click", click)
    measure()
    if (width) settle()
    // Start as if it had been running for a while.
    if (width) for (let i = 0; i < 40; i++) step(1 / 60)
    draw()
    wake()

    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(theme)
      redraw.current = null
      blow.current = null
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
      el.removeEventListener("click", click)
      gl.getExtension("WEBGL_lose_context")?.loseContext()
      canvas.remove()
    }
  }, [life])

  const colors = {
    "--ink-light": stripeColor ?? "#131210",
    "--ink-dark": stripeColor ?? "#f2efe6",
    "--gap-light": gapColor ?? "#f2efe6",
    "--gap-dark": gapColor ?? "#131210",
  } as CSSProperties

  return (
    <button
      ref={root}
      type="button"
      aria-label={label}
      className={cn("relative block h-80 w-full cursor-pointer touch-pan-y overflow-hidden select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring", className)}
      style={colors}
    >
      {/* The shader reads its colours here, so the theme and any CSS colour work. */}
      <span ref={swatch} aria-hidden className="hidden">
        <span className="text-(--ink-light) dark:text-(--ink-dark)" />
        <span className="text-(--gap-light) dark:text-(--gap-dark)" />
      </span>
      {/* Without WebGL the stripes still stand. */}
      {flat && (
        <span
          aria-hidden
          className="absolute inset-0 [--gap:var(--gap-light)] [--ink:var(--ink-light)] dark:[--gap:var(--gap-dark)] dark:[--ink:var(--ink-dark)]"
          style={{ background: `repeating-linear-gradient(${180 + angle}deg, var(--gap) 0 ${stripe * (1 - weight)}px, var(--ink) 0 ${stripe}px)` }}
        />
      )}
      <span ref={host} aria-hidden className="pointer-events-none absolute inset-0" />
    </button>
  )
}
