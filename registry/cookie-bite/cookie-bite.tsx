"use client"

// Rebuilt from the preview of Cookie bite by DesignBookmark (https://designbookmark.com/motion/cookie-bite). No source code was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react"
import { cn } from "@/lib/utils"

export type CookieChoice = "accepted" | "declined"

export type CookieBiteProps = {
  /** Heavy line. */
  title?: string
  /** Quiet lines under the title. */
  description?: string
  /** Text of the button that eats the cookie. */
  acceptLabel?: string
  /** Text of the button that flicks the cookie away. */
  declineLabel?: string
  /** Text of the pill after accepting. */
  acceptedLabel?: string
  /** Text of the pill after declining. */
  declinedLabel?: string
  /** Added to the pill's accessible name, because pressing it asks again. */
  changeLabel?: string
  /** Controlled answer. `null` shows the question. Leave out to let the banner keep it. */
  choice?: CookieChoice | null
  /** Starting answer when uncontrolled. */
  defaultChoice?: CookieChoice | null
  /** Called at the press, before the animation. `null` means the visitor reopened the question. */
  onChoiceChange?: (choice: CookieChoice | null) => void
  /** Colour of the baked dough. Its shadows, crumbs and pale inside are mixed from it. */
  cookieColor?: string
  /** Colour of the chocolate. */
  chipColor?: string
  /** Colour of the check after accepting. */
  acceptedColor?: string
  className?: string
}

const WIDTH = 340
const COOKIE = 68
const PILL = 44

// Fitted by eye to the preview, starting from the shared springs of the author's free pieces.
const MORPH = { type: "spring", stiffness: 320, damping: 31 } as const // card to pill
const POP = { type: "spring", stiffness: 520, damping: 16 } as const // a fresh cookie
const CHEW = { type: "spring", stiffness: 620, damping: 17 } as const // recoil after a bite
const HOME = { type: "spring", stiffness: 280, damping: 26 } as const
const PRESS = { type: "spring", stiffness: 600, damping: 22 } as const

/** ms after the press: three bites, the last piece, then the card closes. */
const BITES = [110, 390, 680]
const SWALLOW = 960
const EATEN = 1240
/** Rolling away: px/s², then free fall past the edge of the card. */
const ROLL = 760
const FALL = 1900
const FLICKED = 860

/* ------------------------------------------------------------------ */
/* The cookie: a height map, lit once per state, drawn to a canvas.    */
/* ------------------------------------------------------------------ */

type RGB = [number, number, number]
const PX = 288 // canvas pixels, about four per CSS pixel
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const blend = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Any CSS colour to 0..255 RGB, through the canvas itself. */
function toRgb(color: string): RGB {
  const c = document.createElement("canvas")
  c.width = c.height = 1
  const ctx = c.getContext("2d", { willReadFrequently: true })
  if (!ctx) return [200, 140, 70]
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const d = ctx.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

const hash = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
function noise(x: number, y: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** x, y, radius, turn. The cookie's own radius is 1. */
const CHIPS = [
  [-0.36, -0.46, 0.17, 0.4],
  [0.27, -0.55, 0.125, 1.3],
  [0.5, -0.06, 0.165, 2.2],
  [-0.05, -0.1, 0.15, 0.9],
  [-0.54, 0.13, 0.13, 2.8],
  [0.2, 0.5, 0.175, 0.1],
  [-0.24, 0.55, 0.115, 1.8],
  [0.67, 0.38, 0.09, 0.6],
  [-0.68, -0.22, 0.075, 1.1],
] as const

/** Where each bite lands: centre and radius of the mouthful. */
const MOUTHS = [
  { x: 0.72, y: -0.6, r: 0.53 },
  { x: 0.82, y: 0.32, r: 0.53 },
  { x: -0.28, y: -0.8, r: 0.62 },
] as const

/** Below 0 inside a mouthful, above it in the cookie. Teeth scallop the edge. */
function biteDistance(x: number, y: number, count: number) {
  let nearest = 9
  for (let i = 0; i < count; i++) {
    const m = MOUTHS[i]
    const dx = x - m.x
    const dy = y - m.y
    const teeth = Math.abs(Math.sin(Math.atan2(dy, dx) * 7 + i)) * 0.055
    nearest = Math.min(nearest, Math.hypot(dx, dy) - m.r - teeth)
  }
  return nearest + (noise(x * 17 + 40, y * 17) - 0.5) * 0.05
}

type Baked = { height: Float32Array; chip: Float32Array; tone: Float32Array; inside: Float32Array }
let baked: Baked | undefined

/** The dough's shape and browning. Only once: every banner shares it. */
function bake(): Baked {
  if (baked) return baked
  const size = PX * PX
  const height = new Float32Array(size)
  const chip = new Float32Array(size)
  const tone = new Float32Array(size)
  const inside = new Float32Array(size)
  for (let j = 0; j < PX; j++) {
    for (let i = 0; i < PX; i++) {
      const k = j * PX + i
      const x = (i / PX - 0.5) * 2.16
      const y = (j / PX - 0.485) * 2.16
      const d = Math.hypot(x, y)
      // Hand-shaped: the outline wanders a little.
      const rim = 0.945 + (noise(x * 2.1 + 9, y * 2.1 + 4) - 0.5) * 0.045 + (noise(x * 7 + 3, y * 7) - 0.5) * 0.03
      const e = d / rim
      inside[k] = (rim - d) * (PX / 2.16)
      if (e > 1.02) continue
      const lumps = noise(x * 3.4 + 20, y * 3.4 + 7) * 0.6 + noise(x * 8 + 2, y * 8 + 31) * 0.28
      const grain = noise(x * 21, y * 21) * 0.6 + noise(x * 47 + 5, y * 47) * 0.4
      // Cracks: thin valleys where two noises cross, away from the very edge.
      const bend = noise(x * 2.6 + 60, y * 2.6) * 1.5
      const ridge = Math.abs(noise(x * 3.1 + bend + 11, y * 3.1 - bend + 5) - 0.5)
      const crack = (1 - smooth(0.006, 0.05, ridge)) * smooth(0.98, 0.72, e) * smooth(0.36, 0.55, noise(x * 1.9 + 77, y * 1.9 + 13))
      let h = Math.pow(clamp(1 - Math.pow(Math.min(e, 1), 5)), 0.5) * 0.3 + lumps * 0.12 + grain * 0.022 - crack * 0.075
      let c = 0
      for (const [cx, cy, r, turn] of CHIPS) {
        const dx = x - cx
        const dy = y - cy
        if (Math.abs(dx) > r * 1.7 || Math.abs(dy) > r * 1.7) continue
        const ca = Math.cos(turn)
        const sa = Math.sin(turn)
        const u = (dx * ca + dy * sa) / r
        const v = (dy * ca - dx * sa) / (r * 0.86)
        // A softened, rounded block of chocolate, half sunk in the dough.
        const q = Math.pow(Math.pow(Math.abs(u), 2.7) + Math.pow(Math.abs(v), 2.7), 1 / 2.7) + (noise(x * 9 + cx * 40, y * 9) - 0.5) * 0.3
        const body = smooth(1.0, 0.9, q)
        if (body > 0) {
          h = h * (1 - body) + body * (0.36 + 0.07 * Math.sqrt(clamp(1 - q * q)) + lumps * 0.05)
          c = Math.max(c, body)
        }
        // Dough pushed up around it.
        h += Math.exp(-Math.pow((q - 1.16) / 0.13, 2)) * 0.028 * (1 - body)
      }
      height[k] = h
      chip[k] = c
      // Browning: more at the edge, on high spots and in freckles; deep in the cracks.
      tone[k] = smooth(0.55, 1, e) * 0.72 + (lumps - 0.44) * 0.5 + (grain - 0.5) * 0.24 + crack * 0.55 + smooth(0.68, 0.82, noise(x * 13 + 8, y * 13 + 50)) * 0.2
    }
  }
  baked = { height, chip, tone, inside }
  return baked
}

/** Lights the cookie with `bites` mouthfuls missing. */
function drawCookie(ctx: CanvasRenderingContext2D, bites: number, dough: RGB, chocolate: RGB) {
  const { height, chip, tone, inside } = bake()
  const image = ctx.createImageData(PX, PX)
  const out = image.data
  const pale = blend(dough, [255, 226, 168], 0.5)
  const crumb = blend(dough, [255, 236, 196], 0.62)
  const crust = blend(blend(dough, [116, 48, 8], 0.62), [0, 0, 0], 0.12)
  const alpha = new Float32Array(PX * PX)
  const L = [-0.46, -0.62, 0.63]
  const H = [-0.26, -0.35, 0.9]
  for (let j = 1; j < PX - 1; j++) {
    for (let i = 1; i < PX - 1; i++) {
      const k = j * PX + i
      let a = clamp(inside[k] + 0.5)
      if (a <= 0) continue
      const x = (i / PX - 0.5) * 2.16
      const y = (j / PX - 0.485) * 2.16
      const cut = bites ? biteDistance(x, y, bites) : 9
      a *= clamp(cut * (PX / 2.16) + 0.5)
      alpha[k] = a
      if (a <= 0) continue
      const nx = (height[k - 1] - height[k + 1]) * 34
      const ny = (height[k - PX] - height[k + PX]) * 34
      const len = Math.hypot(nx, ny, 1)
      const light = clamp((nx * L[0] + ny * L[1] + L[2]) / len, 0, 1.4)
      const shine = Math.pow(clamp((nx * H[0] + ny * H[1] + H[2]) / len), 30)
      const t = tone[k]
      let c = t < 0 ? blend(dough, pale, clamp(-t * 2.4)) : blend(dough, crust, clamp(t))
      c = blend(pale, c, 0.76)
      const lit = 0.4 + light * 0.94
      let r = c[0] * lit
      let g = c[1] * lit * 0.985
      let b = c[2] * lit * 0.95
      const ch = chip[k]
      if (ch > 0) {
        const cl = 0.42 + light * 1.0
        r += (chocolate[0] * cl + shine * 92 - r) * ch
        g += (chocolate[1] * cl + shine * 76 - g) * ch
        b += (chocolate[2] * cl + shine * 62 - b) * ch
      } else {
        r += shine * 20
        g += shine * 15
        b += shine * 7
      }
      // The broken face: pale, crumbly dough just inside the bite.
      if (cut < 0.12) {
        const rough = noise(x * 30 + 9, y * 30 + 2)
        const face = smooth(0.115, 0.05, cut + (rough - 0.5) * 0.05) * (1 - ch * 0.75)
        const shade = 0.72 + rough * 0.36 - smooth(0.03, 0, cut) * 0.12
        r += (crumb[0] * shade - r) * face
        g += (crumb[1] * shade - g) * face
        b += (crumb[2] * shade - b) * face
      }
      out[k * 4] = r
      out[k * 4 + 1] = g
      out[k * 4 + 2] = b
      out[k * 4 + 3] = a * 255
    }
  }
  // Its thickness: a wall under every lower edge, crust outside and crumb inside a bite.
  const deep = Math.round(PX * 0.03)
  for (let j = PX - 1; j > 0; j--) {
    for (let i = 0; i < PX; i++) {
      const k = j * PX + i
      if (alpha[k] >= 1) continue
      let up = 0
      for (let d = 1; d <= deep && j - d >= 0; d++) {
        if (alpha[k - d * PX] > 0.5) {
          up = d
          break
        }
      }
      if (!up) continue
      const broken = inside[k] > 3
      const base = broken ? crumb : crust
      const f = (broken ? 0.72 : 0.84) - (up / deep) * 0.3 + (hash(i >> 1, j >> 1) - 0.5) * 0.14
      const a = alpha[k]
      for (let n = 0; n < 3; n++) out[k * 4 + n] = out[k * 4 + n] * a + base[n] * f * (1 - a)
      out[k * 4 + 3] = 255 * Math.max(a, clamp(deep - up + 0.4))
    }
  }
  ctx.putImageData(image, 0, 0)
}

/* ------------------------------------------------------------------ */
/* Crumbs                                                              */
/* ------------------------------------------------------------------ */

type Crumb = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; life: number; color: string; dark: string; shape: number[] }
const PAD = { left: 90, right: 40, top: 90, bottom: 170 }

function crumbsFrom(bite: number, dough: RGB, chocolate: RGB): Crumb[] {
  const m = MOUTHS[bite] ?? { x: 0, y: 0, r: 0.35 }
  const css = (c: RGB, f: number) => `rgb(${c.map((v) => Math.round(clamp(v * f, 0, 255))).join(" ")})`
  return Array.from({ length: bite < 3 ? 13 : 9 }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const reach = m.r * (0.4 + Math.random() * 0.6)
    const tint: RGB = i % 4 === 3 ? chocolate : i % 2 ? dough : blend(dough, [255, 226, 168], 0.5)
    // Mostly dust, with a few real pieces.
    const size = i < 3 ? 2.6 + Math.random() * 1.5 : 0.9 + Math.random() * 1.1
    return {
      x: (m.x * 0.72 + Math.cos(angle) * reach) * (COOKIE / 2),
      y: (m.y * 0.72 + Math.sin(angle) * reach) * (COOKIE / 2),
      vx: Math.cos(angle) * (30 + Math.random() * 75) + m.x * 46,
      vy: Math.sin(angle) * (30 + Math.random() * 60) - 70 - Math.random() * 70,
      turn: Math.random() * 6,
      spin: (Math.random() - 0.5) * 16,
      size,
      life: 0,
      color: css(tint, 1),
      dark: css(tint, 0.62),
      shape: Array.from({ length: 7 }, () => 0.68 + Math.random() * 0.5),
    }
  })
}

function drawCrumb(ctx: CanvasRenderingContext2D, c: Crumb) {
  const trace = (dy: number) => {
    ctx.beginPath()
    c.shape.forEach((s, i) => {
      const a = c.turn + (i / c.shape.length) * Math.PI * 2
      ctx.lineTo(c.x + Math.cos(a) * s * c.size, c.y + dy + Math.sin(a) * s * c.size)
    })
    ctx.fill()
  }
  ctx.globalAlpha = clamp((0.95 - c.life) * 4)
  ctx.fillStyle = c.dark
  trace(c.size * 0.3)
  ctx.fillStyle = c.color
  trace(-c.size * 0.12)
}

/**
 * A cookie banner. Accept eats the cookie in three bites; No thanks flicks it off the
 * card. Either way the card closes into a small pill, and pressing that asks again.
 */
export function CookieBite({
  title = "We use cookies",
  description = "They remember you and tell us which pages get read.",
  acceptLabel = "Accept",
  declineLabel = "No thanks",
  acceptedLabel = "Cookies accepted",
  declinedLabel = "Essentials only",
  changeLabel = "Change your choice",
  choice: controlled,
  defaultChoice = null,
  onChoiceChange,
  cookieColor = "#d6924a",
  chipColor = "#4a2816",
  acceptedColor = "#30d158",
  className,
}: CookieBiteProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState<CookieChoice | null>(defaultChoice)
  const choice = controlled === undefined ? own : controlled

  // What is on screen. It trails `choice` while the cookie is being dealt with.
  const [pill, setPill] = useState<CookieChoice | null>(choice)
  const [last, setLast] = useState<CookieChoice>(choice ?? "accepted")
  const [size, setSize] = useState({ card: 0, pill: 0, width: WIDTH })

  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const pillText = useRef<HTMLSpanElement>(null)
  const cookie = useRef<HTMLCanvasElement>(null)
  const dust = useRef<HTMLCanvasElement>(null)
  const acceptButton = useRef<HTMLButtonElement>(null)
  const pillButton = useRef<HTMLButtonElement>(null)

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(0)
  const scale = useMotionValue(choice ? 0 : 1)
  const scaleX = useMotionValue(1)
  const fade = useMotionValue(1)

  const bites = useRef(0)
  const crumbs = useRef<Crumb[]>([])
  const raf = useRef(0)
  const first = useRef(true)

  const paint = useCallback(
    (count: number) => {
      bites.current = count
      const ctx = cookie.current?.getContext("2d")
      if (ctx) drawCookie(ctx, count, toRgb(cookieColor), toRgb(chipColor))
    },
    [cookieColor, chipColor],
  )
  useEffect(() => paint(bites.current), [paint])

  const paintNow = useRef(paint)
  const palette = useRef({ cookieColor, chipColor })
  useEffect(() => {
    paintNow.current = paint
    palette.current = { cookieColor, chipColor }
  }, [paint, cookieColor, chipColor])

  const spray = useCallback((bite: number) => {
    crumbs.current.push(...crumbsFrom(bite, toRgb(palette.current.cookieColor), toRgb(palette.current.chipColor)))
    if (raf.current) return
    let before = performance.now()
    const frame = (now: number) => {
      const canvas = dust.current
      const ctx = canvas?.getContext("2d")
      const dt = clamp((now - before) / 1000, 0, 0.034)
      before = now
      raf.current = 0
      if (!canvas || !ctx) return
      const dpr = Math.min(3, (devicePixelRatio || 1) * 1.3)
      const w = Math.round(canvas.clientWidth * dpr)
      const h = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.setTransform(dpr, 0, 0, dpr, (PAD.left + 20 + COOKIE / 2) * dpr, (PAD.top + 20 + COOKIE / 2) * dpr)
      for (const c of crumbs.current) {
        c.life += dt
        c.vy += 620 * dt
        c.vx *= 1 - 0.7 * dt
        c.x += c.vx * dt
        c.y += c.vy * dt
        c.turn += c.spin * dt
        drawCrumb(ctx, c)
      }
      crumbs.current = crumbs.current.filter((c) => c.life < 0.95)
      if (crumbs.current.length) raf.current = requestAnimationFrame(frame)
      else ctx.clearRect(-999, -999, 3000, 3000)
    }
    raf.current = requestAnimationFrame(frame)
  }, [])
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
    },
    [],
  )

  // The card is measured, so the box can spring between it and the pill.
  useLayoutEffect(() => {
    const measure = () =>
      setSize({
        width: Math.min(WIDTH, root.current?.parentElement?.clientWidth || WIDTH),
        card: card.current?.offsetHeight ?? 0,
        pill: Math.ceil(pillText.current?.offsetWidth ?? 0) + 12 + 20 + 8 + 18,
      })
    measure()
    const watch = new ResizeObserver(measure)
    for (const el of [card.current, pillText.current, root.current?.parentElement]) if (el) watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // One answer, one little play. A new answer takes over from wherever the last one got to.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    const running: AnimationPlaybackControls[] = []
    let roll = 0
    const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
    const close = (answer: CookieChoice) => {
      setLast(answer)
      setPill(answer)
    }
    const stop = () => {
      timers.forEach(clearTimeout)
      running.forEach((a) => a.stop())
      cancelAnimationFrame(roll)
    }

    if (choice === null) {
      at(0, () => {
        paintNow.current(0)
        setPill(null)
      })
      x.jump(0)
      y.jump(0)
      fade.jump(1)
      scaleX.jump(1)
      if (reduce) {
        rotate.jump(0)
        scale.jump(1)
        return stop
      }
      scale.jump(0.3)
      rotate.jump(-50)
      running.push(animate(scale, 1, { ...POP, delay: 0.08 }), animate(rotate, 0, { ...HOME, delay: 0.08 }))
      return stop
    }

    if (reduce) {
      at(0, () => close(choice))
      return stop
    }

    if (choice === "accepted") {
      // Bring it back first if it was on its way out.
      const away = Math.abs(x.get()) > 1 ? 220 : 0
      if (away) {
        running.push(animate(x, 0, HOME), animate(y, 0, HOME), animate(rotate, 0, HOME))
        fade.jump(1)
      }
      const start = Math.min(bites.current, 3)
      const skipped = start ? BITES[Math.min(start, 2)] - BITES[0] : 0
      BITES.forEach((ms, i) => {
        if (i < start) return
        at(away + ms - skipped, () => {
          paintNow.current(i + 1)
          spray(i)
          const m = MOUTHS[i]
          // The bite pulls the cookie towards the mouth, then lets go.
          scale.jump(0.84)
          scaleX.jump(1.07)
          x.jump(m.x * 5)
          y.jump(m.y * 5)
          rotate.jump(rotate.get() + (i === 1 ? 7 : -8))
          running.push(animate(scale, 1, CHEW), animate(scaleX, 1, CHEW), animate(x, 0, CHEW), animate(y, 0, CHEW))
        })
      })
      at(away + SWALLOW - skipped, () => {
        running.push(animate(scale, 0, { duration: 0.13, ease: [0.5, 0, 0.9, 0.5] }), animate(rotate, rotate.get() + 26, { duration: 0.13 }))
      })
      at(away + SWALLOW - skipped + 70, () => spray(3))
      at(away + EATEN - skipped, () => close("accepted"))
      return stop
    }

    // Declined: it rolls off the card without slipping, then drops.
    let before = 0
    let vx = 0
    let vy = 0
    const from = { x: x.get(), turn: rotate.get() }
    running.push(animate(scale, 1, CHEW), animate(scaleX, 1, CHEW))
    const frame = (now: number) => {
      const dt = before ? clamp((now - before) / 1000, 0, 0.034) : 0
      before = now
      vx -= ROLL * dt
      const nx = x.get() + vx * dt
      // Its centre passes the card's edge: nothing under it any more.
      if (nx < -(20 + COOKIE / 2)) vy += FALL * dt
      x.set(nx)
      y.set(y.get() + vy * dt)
      rotate.set(from.turn + ((nx - from.x) / (COOKIE / 2)) * (180 / Math.PI))
      fade.set(1 - smooth(110, 230, y.get()))
      if (y.get() < 240) roll = requestAnimationFrame(frame)
      else scale.jump(0)
    }
    roll = requestAnimationFrame(frame)
    at(FLICKED, () => close("declined"))
    return stop
  }, [choice, reduce, spray, x, y, rotate, scale, scaleX, fade])

  // The pressed button goes away with the card: carry the focus over.
  const carry = useRef(false)
  useEffect(() => {
    if (!carry.current) return
    carry.current = false
    ;(pill ? pillButton : acceptButton).current?.focus({ preventScroll: true })
  }, [pill])

  const answer = (next: CookieChoice | null) => {
    carry.current = true
    if (controlled === undefined) setOwn(next)
    onChoiceChange?.(next)
  }

  const open = pill === null
  const box = open ? { width: size.width, height: size.card } : { width: size.pill, height: PILL }
  const ready = size.card > 0
  // The first measured size is taken at once; only later changes spring.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!ready) return
    const id = requestAnimationFrame(() => setSettled(true))
    return () => cancelAnimationFrame(id)
  }, [ready])
  const jump = { duration: 0 }

  return (
    <div
      ref={root}
      role="region"
      aria-label={title}
      className={cn("relative w-fit select-none text-foreground", className)}
    >
      <motion.div
        initial={{ width: WIDTH, borderRadius: 28 }}
        animate={ready ? { ...box, borderRadius: open ? 28 : PILL / 2 } : { width: WIDTH }}
        transition={reduce || !settled ? jump : MORPH}
        className="relative overflow-hidden bg-muted"
      >
        <motion.div
          ref={card}
          inert={!open}
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={reduce ? jump : { duration: open ? 0.22 : 0.12, delay: open ? 0.08 : 0 }}
          className={cn("p-5", ready && "absolute left-1/2 top-1/2 -translate-1/2")}
          style={{ width: size.width }}
        >
          <div className="flex min-h-17 flex-col justify-center pl-21">
            <p className="font-semibold text-[17px] leading-6 tracking-[-0.015em]">{title}</p>
            <p className="mt-0.5 text-pretty text-[14px] text-muted-foreground leading-[19px]">{description}</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <motion.button
              type="button"
              onClick={() => answer("declined")}
              whileTap={reduce ? undefined : { scale: 0.95 }}
              transition={PRESS}
              className="h-11 cursor-pointer rounded-full bg-foreground/8 px-3 font-semibold text-[15px] tracking-[-0.01em] transition-colors hover:bg-foreground/12 focus-visible:outline-2 focus-visible:outline-foreground focus-visible:-outline-offset-3"
            >
              {declineLabel}
            </motion.button>
            <motion.button
              ref={acceptButton}
              type="button"
              onClick={() => answer("accepted")}
              whileTap={reduce ? undefined : { scale: 0.95 }}
              transition={PRESS}
              className="h-11 cursor-pointer rounded-full bg-foreground px-3 font-semibold text-[15px] text-background tracking-[-0.01em] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-background focus-visible:-outline-offset-4"
            >
              {acceptLabel}
            </motion.button>
          </div>
        </motion.div>

        <motion.button
          ref={pillButton}
          type="button"
          inert={open}
          aria-label={`${last === "accepted" ? acceptedLabel : declinedLabel}. ${changeLabel}`}
          onClick={() => answer(null)}
          initial={false}
          animate={{ opacity: open ? 0 : 1, scale: open ? 0.92 : 1 }}
          transition={reduce ? jump : open ? { duration: 0.1 } : { ...MORPH, delay: 0.12 }}
          className="absolute inset-0 flex cursor-pointer items-center justify-center gap-2 rounded-full pr-1.5 font-medium text-[14px] tracking-[-0.01em] transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-foreground focus-visible:-outline-offset-3"
        >
          <span
            className={cn("grid size-5 shrink-0 place-items-center rounded-full", last === "declined" && "bg-foreground/15")}
            style={last === "accepted" ? { backgroundColor: acceptedColor } : undefined}
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-5">
              <motion.path
                d="M6.2 10.3l2.5 2.5 5.1-5.4"
                stroke={last === "accepted" ? "#0b2a12" : "currentColor"}
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: open ? 0 : 1, opacity: open ? 0 : 1 }}
                transition={reduce || open ? jump : { delay: 0.34, duration: 0.24, ease: [0.3, 0, 0.2, 1], opacity: { delay: 0.34, duration: 0.01 } }}
              />
            </svg>
          </span>
          <span ref={pillText} className="whitespace-nowrap">
            {last === "accepted" ? acceptedLabel : declinedLabel}
          </span>
        </motion.button>
      </motion.div>

      {/* The cookie and its crumbs live outside the card's clip, so they can leave it. */}
      <motion.div
        aria-hidden
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={reduce ? jump : { duration: 0.1 }}
        className="pointer-events-none absolute left-0 top-0"
        style={{ width: size.width }}
      >
        <motion.div className="absolute left-5 top-5 drop-shadow-[0_3px_4px_rgb(0_0_0/0.28)]" style={{ x, y, opacity: fade, width: COOKIE, height: COOKIE }}>
          <motion.canvas ref={cookie} width={PX} height={PX} className="block size-full" style={{ rotate, scale, scaleX }} />
        </motion.div>
        <canvas
          ref={dust}
          className="absolute"
          style={{ left: -PAD.left, top: -PAD.top, width: PAD.left + 230 + PAD.right, height: PAD.top + 170 + PAD.bottom }}
        />
      </motion.div>
      <span role="status" className="sr-only">
        {pill ? (pill === "accepted" ? acceptedLabel : declinedLabel) : ""}
      </span>
    </div>
  )
}
