"use client"

// Rebuilt from a smart bulb onboarding by eliza (https://x.com/elizaognyanova1/status/2127497472540868790).

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { cn } from "@/lib/utils"

export type SmartBulbProps = {
  /** Whether the bulb is screwed in. Leave out to let people turn it. */
  on?: boolean
  /** Whether it starts screwed in when uncontrolled. */
  defaultOn?: boolean
  /** Called when the bulb makes contact, and when it loses it. */
  onChange?: (on: boolean) => void
  /** Colour temperature, 2700 (warm) to 6500 (cool). Leave out to use the slider. */
  kelvin?: number
  /** Colour temperature it starts with when uncontrolled. */
  defaultKelvin?: number
  /** Called while the warmth slides. */
  onKelvinChange?: (kelvin: number) => void
  /** Light output, 10 to 100. Leave out to use the slider. */
  brightness?: number
  /** Light output it starts with when uncontrolled. */
  defaultBrightness?: number
  /** Called while the light dims. */
  onBrightnessChange?: (brightness: number) => void
  /** Lines printed on the neck. They turn with the bulb. */
  print?: string[]
  /** Colour of the drawing's lines. Defaults to a grey from the theme. */
  lineColor?: string
  /** Light at 2700 K. */
  warmColor?: string
  /** Light at 6500 K. */
  coolColor?: string
  /** What a screen reader calls the bulb. */
  label?: string
  /** Extra classes. */
  className?: string
}

const PRINT = ["Smart bulb", "Tunable white", "2700-6500 K", "9 W  E27"]
const WARM = 2700
const COOL = 6500

/*
 * The drawing is a lathe: every part is a radius along one axis, seen from 12.6 degrees above.
 * Heights and radii are in the clip's own pixels, with 0 at the mouth of the lamp holder.
 */
const TILT = 12.6 * (Math.PI / 180)
const [SIN, COS, TAN] = [Math.sin(TILT), Math.cos(TILT), Math.tan(TILT)]
const GLOBE = { r: 178, y: 296 }
const NECK = 190
const TURNS = 3.5
/** How far one turn moves the bulb. */
const PITCH = 27
/** Of the last turn, how much touches the contact. */
const CONTACT = 0.32
/** Pixels of drag for one full turn. */
const DRAG = 92
/** What the frame shows, from the top of the seated bulb to the end of the cord. */
const FRAME = { top: 486, bottom: -338 }

type RGB = [number, number, number]
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const css = ([r, g, b]: RGB, a = 1) => `rgba(${r.toFixed(0)},${g.toFixed(0)},${b.toFixed(0)},${a.toFixed(3)})`
const white: RGB = [255, 255, 255]

/** Neck radius: narrow at the collar, opening into the globe with one long curve. */
function neck(y: number) {
  const t = clamp(y / NECK, 0, 1)
  return 83 + 60 * (0.3 * t + 0.95 * t * t - 0.25 * t * t * t)
}

let probe: CanvasRenderingContext2D | null = null
/** Any CSS colour as RGB. */
function rgb(color: string): RGB {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!probe) return [128, 128, 128]
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

type Look = { fg: RGB; bg: RGB; line: RGB; warm: RGB; cool: RGB; font: string }
type State = { turn: number; lean: number; level: number; warmth: number; power: number; hint: number; print: string[] }

/** One frame of the whole drawing, with the mouth of the holder at the origin. */
function draw(c: CanvasRenderingContext2D, k: number, look: Look, s: State) {
  const { fg, bg, line } = look
  const dark = fg[0] + fg[1] + fg[2] > bg[0] + bg[1] + bg[2]
  // Warm, then plain white, then cool: the light never goes through green or grey.
  const t = s.warmth
  const light = t < 0.62 ? mix(look.warm, white, (t / 0.62) ** 1.15) : mix(white, look.cool, (t - 0.62) / 0.38)
  const glow = s.level * (0.18 + 0.82 * s.power)
  const plain = dark ? mix(bg, fg, 0.17) : white
  const body = mix(bg, fg, dark ? 0.09 : 0.075)
  const up = (TURNS - s.turn) * PITCH
  const thin = 1.15 / k

  const ink = (a = 1) => css(line, a)
  const at = (y: number) => -y * COS
  const ring = (y: number, r: number, from = 0, to = Math.PI) => c.ellipse(0, at(y), r, r * SIN, 0, from, to)
  /** The outline of a turned part between two heights: silhouette, front edge below, back edge on top. */
  const part = (lo: number, hi: number, radius: (y: number) => number) => {
    const sides: [number, number][] = []
    const steps = 26
    for (let i = 0; i <= steps; i++) {
      const y = lo + ((hi - lo) * i) / steps
      const r = radius(y)
      const slope = (radius(Math.min(hi, y + 0.5)) - radius(Math.max(lo, y - 0.5))) / (Math.min(hi, y + 0.5) - Math.max(lo, y - 0.5))
      const sine = clamp(slope * TAN, -1, 1)
      sides.push([r * Math.sqrt(1 - sine * sine), at(y) + r * sine * SIN])
    }
    c.beginPath()
    ring(lo, radius(lo), 0, Math.PI)
    for (const [x, y] of sides) c.lineTo(-x, y)
    ring(hi, radius(hi), Math.PI, 0)
    for (const [x, y] of sides.reverse()) c.lineTo(x, y)
    c.closePath()
  }
  /** Fills with the material, then with the light that reaches this height. */
  const fill = (color: RGB, y: number, reach = 1) => {
    const lit = glow * reach * Math.exp(-Math.max(0, NECK - y) / 330)
    c.fillStyle = css(mix(color, light, clamp(lit * (dark ? 0.42 : 0.2), 0, 1)))
    c.fill()
  }
  const stroke = (a = 1, width = 1) => {
    c.strokeStyle = ink(a)
    c.lineWidth = thin * width
    c.stroke()
  }
  c.lineJoin = c.lineCap = "round"

  // The light in the room, behind everything.
  const middle = at(GLOBE.y + up)
  if (glow > 0.002) {
    const reach = GLOBE.r * (2.2 + 1.05 * s.power)
    const g = c.createRadialGradient(0, middle, GLOBE.r * 0.9, 0, middle, reach)
    const strength = glow * (dark ? 0.55 : 0.46)
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, css(light, strength * (1 - i / 10) ** 2.3))
    c.fillStyle = g
    c.fillRect(-reach, middle - reach, reach * 2, reach * 2)
  }

  // Cord, strain relief, holder.
  const cord = c.createLinearGradient(0, at(-262), 0, at(FRAME.bottom))
  cord.addColorStop(0, css(body))
  cord.addColorStop(1, css(body, 0))
  c.fillStyle = cord
  c.fillRect(-18, at(-262), 36, at(FRAME.bottom) - at(-262))
  const thread = c.createLinearGradient(0, at(-262), 0, at(FRAME.bottom))
  thread.addColorStop(0, ink())
  thread.addColorStop(1, ink(0))
  c.beginPath()
  c.moveTo(-18, at(-262))
  c.lineTo(-18, at(FRAME.bottom))
  c.moveTo(18, at(-262))
  c.lineTo(18, at(FRAME.bottom))
  c.strokeStyle = thread
  c.lineWidth = thin
  c.stroke()
  part(-262, -200, () => 33)
  fill(mix(body, fg, 0.03), -266)
  stroke()
  part(-206, -30, () => 108)
  fill(body, -110)
  stroke()
  for (const y of [-156, -168]) {
    c.beginPath()
    ring(y, 108)
    stroke()
  }
  part(-30, 0, () => 115)
  fill(mix(body, plain, 0.45), 0, 1.3)
  stroke()
  c.beginPath()
  ring(0, 115, 0, Math.PI * 2)
  fill(plain, 40, 1.6)
  stroke()

  // The mouth: rings of thread going down into the dark.
  c.save()
  c.beginPath()
  ring(0, 87, 0, Math.PI * 2)
  c.fillStyle = css(mix(body, dark ? [0, 0, 0] : fg, dark ? 0.45 : 0.14))
  c.fill()
  c.save()
  c.clip()
  for (let i = 1; i < 5; i++) {
    c.beginPath()
    ring(-i * 9, 84 - i, Math.PI, Math.PI * 2)
    stroke(0.5, 0.8)
  }
  c.restore()
  c.beginPath()
  ring(0, 87, 0, Math.PI * 2)
  stroke()

  // What is inside the holder shows only through the mouth.
  c.beginPath()
  c.rect(-900, -2000, 1800, 2000)
  c.ellipse(0, 0, 86, 86 * SIN, 0, 0, Math.PI)
  c.clip()
  c.rotate(s.lean)
  c.translate(0, at(up))

  // Contact, insulator, screw thread.
  const spin = s.turn * Math.PI * 2
  part(-126, -114, () => 17)
  fill(mix(body, fg, 0.2), 0)
  stroke()
  part(-116, -104, (y) => 28 + ((y + 116) / 12) * 26)
  fill(mix(body, fg, 0.42), 0)
  stroke()
  const wave = (y: number, angle: number) => 66 + 5.5 * Math.cos((y / PITCH) * Math.PI * 2 - angle + spin)
  c.beginPath()
  ring(-104, 62)
  for (let y = -104; y <= -12; y += 1.5) c.lineTo(-wave(y, Math.PI), at(y))
  for (let y = -12; y >= -104; y -= 1.5) c.lineTo(wave(y, 0), at(y))
  c.closePath()
  fill(mix(body, fg, 0.07), 0)
  stroke()
  // Crest and foot of the thread, winding across the front as the bulb turns.
  c.save()
  c.clip()
  for (const [phase, a, w] of [[0, 0.85, 1], [0.32, 0.35, 0.8], [-0.24, 0.3, 0.8]]) {
    c.beginPath()
    for (let n = -9; n < 7; n++) {
      for (let i = 0; i <= 24; i++) {
        const angle = (i / 24) * Math.PI
        const y = (n + phase + (angle - spin) / (Math.PI * 2) + Math.floor(s.turn)) * PITCH
        const r = 66 + 5.5 * Math.cos(phase * Math.PI * 2)
        c[i ? "lineTo" : "moveTo"](Math.cos(angle) * r, at(y) + Math.sin(angle) * r * SIN)
      }
    }
    stroke(a, w)
  }
  c.restore()
  for (const [lo, hi, r] of [[-13, -6, 80], [-6, 0, 82]]) {
    part(lo, hi, () => r)
    fill(mix(body, fg, 0.12), 0)
    stroke()
  }

  // Neck.
  part(0, NECK, neck)
  fill(body, 95, 1.25)
  if (glow > 0.01) {
    const g = c.createLinearGradient(0, at(NECK) - 10, 0, at(10))
    g.addColorStop(0, css(light, glow * (dark ? 0.5 : 0.34)))
    g.addColorStop(1, css(light, 0))
    c.fillStyle = g
    c.fill()
  }
  stroke()
  // The print, letter by letter around the cone.
  s.print.forEach((text, row) => {
    const y = 128 - row * 21 + (row ? -5 : 0)
    const r = neck(y)
    const size = row ? 13 : 17
    c.font = `${row ? 400 : 600} ${size}px ${look.font}`
    c.textAlign = "center"
    const widths = Array.from(text, (ch) => c.measureText(ch).width)
    let along = -widths.reduce((a, b) => a + b, 0) / 2
    Array.from(text).forEach((ch, i) => {
      // Seated, the print faces a little to the left, as in the clip.
      const angle = (along + widths[i] / 2) / r - 0.62 + (TURNS - s.turn) * Math.PI * 2
      along += widths[i]
      const facing = Math.cos(angle)
      if (facing < 0.06) return
      c.save()
      c.translate(Math.sin(angle) * r, at(y) + facing * r * SIN)
      c.transform(facing, -Math.sin(angle) * SIN, -Math.sin(angle) * 0.34, COS, 0, 0)
      c.fillStyle = ink(clamp(facing * 1.5, 0, 1) * (row ? 0.62 : 0.95))
      c.fillText(ch, 0, 0)
      c.restore()
    })
  })

  // Globe: a full circle that the edge of the neck cuts off.
  const y = at(GLOBE.y)
  const [rim, half] = [neck(NECK), Math.asin(neck(NECK) / GLOBE.r)]
  c.beginPath()
  c.arc(0, y, GLOBE.r, Math.PI / 2 + half * 0.985, Math.PI / 2 - half * 0.985)
  c.ellipse(0, at(NECK), rim, rim * SIN, 0, 0, Math.PI)
  c.closePath()
  c.fillStyle = css(plain)
  c.fill()
  if (glow > 0.002) {
    const g = c.createRadialGradient(-22, y - 24, 8, 0, y, GLOBE.r * 1.04)
    const core = mix(light, white, 0.78)
    const edge = dark ? mix(light, white, 0.08) : light
    g.addColorStop(0, css(core, clamp(glow * 1.5, 0, 1)))
    g.addColorStop(0.35, css(mix(core, edge, 0.38), clamp(glow * 1.35, 0, 1)))
    g.addColorStop(1, css(edge, clamp(glow * 1.15, 0, 1)))
    c.fillStyle = g
    c.fill()
  } else {
    const g = c.createRadialGradient(-50, y - 60, 20, 0, y, GLOBE.r)
    g.addColorStop(0.5, css(fg, 0))
    g.addColorStop(1, css(fg, 0.05))
    c.fillStyle = g
    c.fill()
  }
  stroke()
  c.restore()

  // Which way to turn it, until it is turned.
  if (s.hint > 0.01) {
    const [r, h] = [150, at(up + 62)]
    c.beginPath()
    c.ellipse(0, h, r, r * SIN * 1.2, 0, 0.42, Math.PI - 0.42)
    c.strokeStyle = css(fg, 0.75 * s.hint)
    c.lineWidth = thin * 1.5
    c.stroke()
    const [x, tip] = [Math.cos(Math.PI - 0.42) * r, h + Math.sin(Math.PI - 0.42) * r * SIN * 1.2]
    c.beginPath()
    c.moveTo(x + 15, tip - 7)
    c.lineTo(x, tip)
    c.lineTo(x + 8, tip + 17)
    c.stroke()
  }
}

type Live = { turn: number; speed: number; goal: number | null; held: boolean; level: number; warmth: number; power: number; hint: number; lit: boolean }

const RANGE =
  "h-5 w-full cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-default [&::-webkit-slider-runnable-track]:h-[3px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:[background:var(--track)] [&::-moz-range-track]:h-[3px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:[background:var(--track)] [&::-webkit-slider-thumb]:-mt-[6.5px] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[1.5px] [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-foreground [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:transition-[scale] [&::-webkit-slider-thumb]:duration-150 hover:[&::-webkit-slider-thumb]:scale-115 active:[&::-webkit-slider-thumb]:scale-95 [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[1.5px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-foreground [&::-moz-range-thumb]:bg-background focus-visible:[&::-webkit-slider-thumb]:ring-3 focus-visible:[&::-webkit-slider-thumb]:ring-foreground/25"

/** A line drawing of a bulb. Screw it in and it lights; then set how warm and how bright. */
export function SmartBulb({
  on,
  defaultOn = false,
  onChange,
  kelvin,
  defaultKelvin = 2900,
  onKelvinChange,
  brightness,
  defaultBrightness = 100,
  onBrightnessChange,
  print = PRINT,
  lineColor,
  warmColor = "#f7bd82",
  coolColor = "#b9d3ff",
  label = "Bulb",
  className,
}: SmartBulbProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Whether the contact is made right now, wherever the bulb is heading. */
  const [ownOn, setOwnOn] = useState(on ?? defaultOn)
  const [ownKelvin, setOwnKelvin] = useState(defaultKelvin)
  const [ownPower, setOwnPower] = useState(defaultBrightness)
  const seated = on ?? ownOn
  const heat = clamp(kelvin ?? ownKelvin, WARM, COOL)
  const power = clamp(brightness ?? ownPower, 10, 100)

  const live = useRef<Live>({
    turn: seated ? TURNS : 0,
    speed: 0,
    goal: null,
    held: false,
    level: seated ? 1 : 0,
    warmth: (heat - WARM) / (COOL - WARM),
    power: power / 100,
    hint: seated ? 0 : 1,
    lit: seated,
  })
  const want = useRef({ heat, power, print, lineColor, warmColor, coolColor, seated, onChange })
  const wake = useRef<(theme?: boolean) => void>(() => {})
  const grab = useRef<{ id: number; x: number; turn: number; moved: boolean } | null>(null)

  useEffect(() => {
    want.current = { heat, power, print, lineColor, warmColor, coolColor, seated, onChange }
    wake.current(true)
  }, [heat, power, print, lineColor, warmColor, coolColor, seated, onChange])

  // A controlled bulb turns by itself to where it should be.
  useEffect(() => {
    const l = live.current
    if (on === undefined || l.held || on === l.lit) return
    l.goal = on ? TURNS : 0
    wake.current()
  }, [on])

  useEffect(() => {
    const el = canvas.current
    const box = root.current
    const c = el?.getContext("2d")
    if (!el || !box || !c) return
    const still = matchMedia("(prefers-reduced-motion: reduce)")
    let look: Look | null = null
    let [raf, last, w, h] = [0, 0, 0, 0]

    const read = () => {
      const style = getComputedStyle(box)
      const fg = rgb(style.color)
      const bg = rgb(style.getPropertyValue("--background") || "#fff")
      const o = want.current
      look = { fg, bg, line: o.lineColor ? rgb(o.lineColor) : mix(bg, fg, 0.66), warm: rgb(o.warmColor), cool: rgb(o.coolColor), font: style.fontFamily }
    }

    const tick = (now: number) => {
      raf = 0
      if (!w) return
      if (!look) read()
      const l = live.current
      const o = want.current
      const dt = last ? clamp((now - last) / 1000, 0.001, 0.04) : 1 / 60
      last = now
      const calm = still.matches

      if (l.goal !== null) {
        // A hand turning it: quick in the middle, easing onto the end.
        const left = l.goal - l.turn
        const pull = clamp(left * 7, -5.2, 5.2)
        l.speed += (pull - l.speed) * (1 - Math.exp(-dt * 11))
        l.turn += l.speed * dt
        if (calm || (Math.abs(left) < 0.004 && Math.abs(l.speed) < 0.05)) {
          l.turn = l.goal
          l.speed = 0
          l.goal = null
        }
      } else if (!l.held && l.speed) {
        // Let go, it runs on a little against the thread.
        l.turn += l.speed * dt
        l.speed *= Math.exp(-dt * 4.2)
        if (Math.abs(l.speed) < 0.02) l.speed = 0
      }
      if (l.turn > TURNS) {
        l.turn = TURNS
        if (!l.held) l.speed = l.speed > 1.2 ? l.speed * -0.05 : 0
      } else if (l.turn < 0) l.turn = l.speed = 0

      const touch = clamp((l.turn - (TURNS - CONTACT)) / CONTACT, 0, 1)
      const lit = touch > 0.55
      if (lit !== l.lit) {
        l.lit = lit
        setOwnOn(lit)
        if (lit !== o.seated) o.onChange?.(lit)
      }
      // Before it is tight the contact comes and goes, so the light stutters.
      const loose = touch <= 0 ? 0 : touch >= 0.97 ? 1 : calm ? touch : clamp(touch * 0.75 + Math.sin(now * 0.047) * 0.35 + Math.sin(now * 0.113 + 2) * 0.4, 0, 0.9)
      l.level += (loose - l.level) * (1 - Math.exp(-dt * (loose > l.level ? (touch < 0.97 ? 40 : 9) : 24)))
      if (Math.abs(loose - l.level) < 0.002) l.level = loose
      const slide = calm ? 1 : 1 - Math.exp(-dt * 16)
      const warmth = (o.heat - WARM) / (COOL - WARM)
      l.warmth += (warmth - l.warmth) * slide
      l.power += (o.power / 100 - l.power) * slide
      const hint = l.turn < 0.05 && !l.held && l.goal === null ? 1 : 0
      l.hint += (hint - l.hint) * (calm ? 1 : 1 - Math.exp(-dt * 9))

      const k = h / (FRAME.top - FRAME.bottom) / COS
      const dpr = el.width / el.clientWidth
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, el.width, el.height)
      c.setTransform(k * dpr, 0, 0, k * dpr, el.width / 2, (el.clientHeight - h + FRAME.top * COS * k) * dpr)
      if (look) draw(c, k, look, { ...l, lean: (1 - l.turn / TURNS) ** 2 * 0.045 + clamp(l.speed, -4, 4) * -0.0022 * (1 - touch), print: o.print })

      const busy =
        l.held ||
        l.goal !== null ||
        l.speed !== 0 ||
        (touch > 0 && touch < 0.97 && !calm) ||
        l.level !== loose ||
        Math.abs(warmth - l.warmth) > 0.001 ||
        Math.abs(o.power / 100 - l.power) > 0.001 ||
        Math.abs(hint - l.hint) > 0.005
      if (busy) raf = requestAnimationFrame(tick)
      else last = 0
    }
    wake.current = (theme) => {
      if (theme) look = null
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const watch = new ResizeObserver(() => {
      w = el.clientWidth
      h = box.clientHeight
      const dpr = Math.min(3, devicePixelRatio || 1)
      el.width = Math.round(w * dpr)
      el.height = Math.round(el.clientHeight * dpr)
      wake.current()
    })
    watch.observe(box)
    const theme = new MutationObserver(() => wake.current(true))
    for (let n: HTMLElement | null = box; n; n = n.parentElement) theme.observe(n, { attributes: true, attributeFilter: ["class", "data-theme"] })
    wake.current(true)
    return () => {
      watch.disconnect()
      theme.disconnect()
      cancelAnimationFrame(raf)
      wake.current = () => {}
    }
  }, [])

  const turnTo = useCallback((goal: number) => {
    live.current.goal = clamp(goal, 0, TURNS)
    wake.current()
  }, [])
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const l = live.current
    l.held = true
    l.goal = null
    l.speed = 0
    grab.current = { id: e.pointerId, x: e.clientX, turn: l.turn, moved: false }
    wake.current()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    if (!g.moved && Math.abs(e.clientX - g.x) < 4) return
    g.moved = true
    const l = live.current
    // Clockwise from above: the front of the bulb goes left as it goes in.
    const next = clamp(g.turn + (g.x - e.clientX) / DRAG, 0, TURNS)
    l.speed = l.speed * 0.6 + (next - l.turn) * 60 * 0.4
    l.turn = next
    // At either end the hand keeps its grip, so turning back answers at once.
    if (next === 0 || next === TURNS) [g.x, g.turn] = [e.clientX, next]
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    grab.current = null
    const l = live.current
    l.held = false
    if (!g.moved && e.type === "pointerup") turnTo(l.turn > TURNS / 2 ? 0 : TURNS)
    else if (l.turn > TURNS - CONTACT * 1.6 && l.speed > -0.4) turnTo(TURNS)
    l.speed = clamp(l.speed, -7, 7)
    wake.current()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const from = live.current.goal ?? live.current.turn
    if ((e.key === " " || e.key === "Enter") && !e.repeat) turnTo(from > TURNS / 2 ? 0 : TURNS)
    else if (e.key === "ArrowLeft") turnTo(from + 0.5)
    else if (e.key === "ArrowRight") turnTo(from - 0.5)
    else return
    e.preventDefault()
  }

  const track = (value: string) => ({ "--track": value }) as CSSProperties
  return (
    <div className={cn("flex w-full max-w-90 flex-col items-center select-none", className)}>
      <div
        ref={root}
        role="switch"
        tabIndex={0}
        aria-checked={ownOn}
        aria-label={label}
        aria-roledescription="bulb, turn it in to switch it on"
        className="relative aspect-[3/2] w-full cursor-grab touch-pan-y rounded-3xl text-foreground focus-visible:outline-2 focus-visible:outline-foreground/50 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKeyDown}
      >
        {/* Larger than its box, so the light is not cut off. */}
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-[150%] w-[140%] max-w-none -translate-x-1/2" />
      </div>
      <div
        className="relative mt-3 grid w-full grid-cols-2 gap-6 transition-[opacity,translate] duration-500 ease-out"
        style={{ opacity: ownOn ? 1 : 0.35, translate: ownOn ? "0 0" : "0 4px" }}
      >
        <label className="grid grid-cols-[1fr_auto] items-center gap-2.5">
          <span className="sr-only">Warmth</span>
          <input
            type="range"
            min={WARM}
            max={COOL}
            step={50}
            value={heat}
            disabled={!ownOn}
            aria-valuetext={`${heat} kelvin`}
            onChange={(e) => {
              setOwnKelvin(+e.target.value)
              onKelvinChange?.(+e.target.value)
            }}
            className={RANGE}
            style={track(`linear-gradient(90deg, ${warmColor}, color-mix(in srgb, ${warmColor}, #fff 75%) 60%, ${coolColor})`)}
          />
          <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">{heat} K</span>
        </label>
        <label className="grid grid-cols-[1fr_auto] items-center gap-2.5">
          <span className="sr-only">Brightness</span>
          <input
            type="range"
            min={10}
            max={100}
            value={power}
            disabled={!ownOn}
            aria-valuetext={`${power} percent`}
            onChange={(e) => {
              setOwnPower(+e.target.value)
              onBrightnessChange?.(+e.target.value)
            }}
            className={RANGE}
            style={track("linear-gradient(90deg, color-mix(in srgb, var(--foreground) 12%, transparent), color-mix(in srgb, var(--foreground) 60%, transparent))")}
          />
          <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">{power}%</span>
        </label>
      </div>
    </div>
  )
}
