"use client"

/* Adapted from distortion-waves by Jakub Antalik (https://libraries.dev/waves).
   MIT License, Copyright (c) 2026 Jakub Antalik. The licence asks that this
   notice stays with the code:

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject } from "react"
import { cn } from "@/lib/utils"

/* How it works. The page stays the page: a clear WebGL canvas lies over the
   element and owns only the pixels the wave changes. Where the wave bends,
   splits or blurs, it draws from a picture of the two views, taken by writing
   the live DOM into an SVG image. The colour, the edge and the dots are laid
   over whatever is there. Every frame is a pure function of one progress
   number, so a wave can turn back at any point.

   Lengths are in points, for a phone-sized area; one point grows with the
   element, so a wide card gets a wave of the same proportions. */

/* ── The timeline ── */

type WaveType = "vertical" | "horizontal" | "center"
type RGB = [number, number, number]

interface Palette {
  colors: RGB[]
  /** The fringe riding ahead of the front. */
  ahead: RGB
  /** The fringe trailing behind it. */
  behind: RGB
}

type PaletteName = "colorful" | "green" | "ocean" | "sunset" | "mono"

function hexToRgb(hex: string): RGB {
  const v = parseInt(hex.replace("#", ""), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

const hexPalette = (colors: string, ahead: string, behind: string): Palette => ({
  colors: colors.split(" ").map(hexToRgb),
  ahead: hexToRgb(ahead),
  behind: hexToRgb(behind),
})

const PALETTES: Record<PaletteName, Palette> = {
  colorful: hexPalette("#ffc915 #7ec4ff #b428e6 #eb64a0 #ffb07a #9aa0ff #7fd9ee", "#ff7ab6", "#5abeff"),
  green: hexPalette("#35ba00 #8ceb5a #00c46e #befa82 #28a03c #6ee1a0 #5ad228", "#c4ff78", "#009646"),
  ocean: hexPalette("#2878ff #5ac8ff #1450c8 #78e6f0 #3c96ff #96b4ff #00b4dc", "#96e6ff", "#1e46dc"),
  sunset: hexPalette("#ff8c3c #ff5a78 #ffc850 #f0465a #ffaa78 #dc5ac8 #ff7850", "#ffdc78", "#c83ca0"),
  mono: hexPalette("#f0f0f5 #c8cdd7 #ffffff #aaafbe #e1e4eb #bec3cd #f5f5fa", "#ffffff", "#a0a5b4"),
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** One colour, lighter ahead of the front and deeper behind it. */
function singlePalette(c: RGB): Palette {
  return {
    colors: [c, mix(c, [255, 255, 255], 0.25), c, mix(c, [0, 0, 0], 0.15)],
    ahead: mix(c, [255, 255, 255], 0.45),
    behind: mix(c, [0, 0, 0], 0.3),
  }
}

/** The palettes on a light surface: the same hues less their pale tints. On
    white the pale greens and blues, and the lighter fringe riding ahead of the
    front, read as a milky ring rather than as colour, so the fringe ahead is
    the palette's own mid colour. Mono, near-white for a dark screen, is mid
    greys, lighter ahead of the front and deeper behind it. */
const LIGHT_PALETTES: Record<PaletteName, Palette> = {
  colorful: hexPalette("#ffba00 #46a0ff #b428e6 #eb5a96 #ff8c50 #786eff #28bedc", "#eb5a96", "#46a0ff"),
  green: hexPalette("#35ba00 #28a03c #00c46e #5ad228 #009646 #3cc878 #46b414", "#35ba00", "#009646"),
  ocean: hexPalette("#2878ff #1450c8 #3c96ff #008cdc #1e46dc #5a82ff #00a0e6", "#3c96ff", "#1e46dc"),
  sunset: hexPalette("#ff8c3c #ff5a78 #f09628 #f0465a #ff7850 #dc5ac8 #eb643c", "#ff8c3c", "#c83ca0"),
  mono: hexPalette("#969aa2 #787c86 #afb2ba #696d76 #8c9098 #a5a8b0 #80848c", "#afb2ba", "#646870"),
}

/** One colour for a light surface: no pale tint ahead of the front. */
function lightSinglePalette(c: RGB): Palette {
  return {
    colors: [c, mix(c, [255, 255, 255], 0.1), c, mix(c, [0, 0, 0], 0.15)],
    ahead: c,
    behind: mix(c, [0, 0, 0], 0.3),
  }
}

/** A palette's light-surface version: a built-in palette's own light one; any
    other palette as it is. */
function lightPalette(p: Palette): Palette {
  for (const name in PALETTES) if (PALETTES[name as PaletteName] === p) return LIGHT_PALETTES[name as PaletteName]
  return p
}

/** How the wave changes on a light surface. Its colour is 40% fainter (the
    front, the edges, the edge line and the glow gathering at the source); the
    lens's blur is about a third, and its trail behind the front half as long,
    since blurred dark text on white turns to a grey fog where on a dark screen
    it hardly shows. Mono has no edge line there. The shaders draw the edge line
    and the particles near-black instead of white and leave out the near-white
    core behind the front (`FrameOptions.light`). */
const LIGHT = { colour: 0.6, blur: 0.35, trail: 0.5 }

/** The style for a light surface (see `LIGHT`), with its palette's light
    version. Applied over everything else, so a style tuned on one surface
    keeps its proportions on the other. */
function lightStyle(s: WaveStyle): WaveStyle {
  const o = { ...s }
  o.strength *= LIGHT.colour
  o.rimStrength *= LIGHT.colour
  o.hairlineOpacity *= LIGHT.colour
  o.gatherGlow *= LIGHT.colour
  o.blur *= LIGHT.blur
  o.blurBehind *= LIGHT.trail
  if (s.palette === PALETTES.mono || s.palette === LIGHT_PALETTES.mono) o.hairlineOpacity = 0
  o.palette = lightPalette(s.palette)
  return o
}

interface WaveStyle {
  type: WaveType
  // Timing
  anticipation: number
  travel: number
  linger: number
  rimFade: number
  returnSpeed: number
  // Gravity
  pull: number
  inhale: number
  gatherGlow: number
  gatherDots: number
  // Swell
  amplitude: number
  lensWidth: number
  aberration: number
  swell: number
  // Progressive blur
  blur: number
  blurAhead: number
  blurBehind: number
  // Colour on the front
  lead: number
  tail: number
  strength: number
  // Colour on the edges
  rimWidth: number
  rimUnevenness: number
  rimStrength: number
  rimSoftness: number
  cornerRadius: number
  rimPulse: number
  hairlineWidth: number
  hairlineOpacity: number
  hairlineWhite: number
  hairlineLinger: number
  hairlineFade: number
  // Touch
  orientation: number
  // Particles
  particleCount: number
  particleSize: number
  particleReach: number
  particleFlight: number
  particleGap: number
  particleLife: number
  particleSpread: number
  // Colour
  palette: Palette
}

/** The tuned defaults for a type. */
function defaultStyle(type: WaveType): WaveStyle {
  const base: WaveStyle = {
    type,
    anticipation: 0.5,
    travel: 2.28,
    linger: -0.35,
    rimFade: 3.03,
    returnSpeed: 1.45,
    pull: 24,
    inhale: 56,
    gatherGlow: 0.33,
    gatherDots: 1,
    amplitude: 34,
    lensWidth: 150,
    aberration: 0.78,
    swell: 22,
    blur: 18,
    blurAhead: 90,
    blurBehind: 240,
    lead: 130,
    tail: 300,
    strength: 0.92,
    rimWidth: 14,
    rimUnevenness: 1,
    rimStrength: 0.82,
    rimSoftness: 343,
    cornerRadius: 62,
    rimPulse: 0.6,
    hairlineWidth: 1.5,
    hairlineOpacity: 0.9,
    hairlineWhite: 0.95,
    hairlineLinger: 0.47,
    hairlineFade: 3,
    orientation: 0.5,
    particleCount: 64,
    particleSize: 1.8,
    particleReach: 150,
    particleFlight: 30,
    particleGap: 24,
    particleLife: 2.19,
    particleSpread: 1,
    palette: PALETTES.colorful,
  }
  if (type !== "center") return base
  return {
    ...base,
    anticipation: 0.25,
    travel: 3.43,
    rimFade: 2.51,
    hairlineLinger: 0.96,
    strength: 0.6,
    rimStrength: 0.6,
    aberration: 0,
    gatherGlow: 0,
    gatherDots: 0,
    particleCount: 89,
    particleLife: 3.93,
    particleSpread: 0.64,
    palette: PALETTES.green,
    cornerRadius: 48,
    pull: 14.4,
    inhale: 33.6,
    amplitude: 20.4,
    lensWidth: 90,
    swell: 13.2,
    blur: 10.8,
    blurAhead: 54,
    blurBehind: 144,
    lead: 78,
    tail: 180,
    rimSoftness: 205.8,
    particleReach: 90,
    particleFlight: 18,
    particleGap: 11,
  }
}

/** Seconds for the whole of it, by when the swell has settled, the edges have
    cleared and the last dot has faded. */
function duration(s: WaveStyle): number {
  return s.anticipation + Math.max(s.travel * 0.6, s.linger + s.rimFade, s.linger + s.hairlineLinger + s.hairlineFade, s.particleLife)
}

/** CSS cubic-bezier(), solved by halving as the Swift easing does. */
function bezierEase(x1: number, y1: number, x2: number, y2: number) {
  const b = (s: number, a: number, c: number) => {
    const r = 1 - s
    return 3 * r * r * s * a + 3 * r * s * s * c + s * s * s
  }
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2
      if (b(s, x1, x2) < x) lo = s
      else hi = s
    }
    return b((lo + hi) / 2, y1, y2)
  }
}

const EASING = bezierEase(0.22, 1, 0.36, 1)

const RIM_EASING = bezierEase(0.42, 0, 0.58, 1)

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}
interface Point {
  x: number
  y: number
}

interface Front {
  ox: number
  oy: number
  tilt: number
  spine: number
  radius: number
  moved: number
  squash: number
  time: number
  energy: number
  swell: number
  width: number
  height: number
  gravity: number
  glow: number
  clearRadius: number
  hairClearRadius: number
  rim: number
  sparkle: number
  flying: number
  launched: boolean
  hasCleared: boolean
  ring: boolean
  sideways: boolean
  hold: number
}

/** A front to hand to `waveFront` as `out`, and keep for the next frame. */
function newFront(): Front {
  return {
    ox: 0,
    oy: 0,
    tilt: 0,
    spine: 0,
    radius: 0,
    moved: 0,
    squash: 1,
    time: 0,
    energy: 0,
    swell: 0,
    width: 0,
    height: 0,
    gravity: 0,
    glow: 0,
    clearRadius: 0,
    hairClearRadius: 0,
    rim: 0,
    sparkle: 0,
    flying: 0,
    launched: false,
    hasCleared: false,
    ring: false,
    sideways: false,
    hold: 0,
  }
}

const COVER_ZONE = 60
const ARC_SQUASH = 1.4
const RELEASE = 0.22
const GATHERED_GLOW = 0.5
const OVERSHOOT = 100
const MAX_TILT = 0.45
const SETTLE_START = 0.2
const SETTLE_END = 0.55

/** Where the wave is at `progress`, 0–1 of its duration.
    Give `out` to have it filled in rather than a new front made: a frame
    loop keeps one, and leaves the collector nothing to pick up. */
function waveFront(progress: number, source: Rect, width: number, height: number, style: WaveStyle, focus?: Point | null, out?: Front): Front {
  const dur = duration(style)
  const t = Math.min(Math.max(progress, 0), 1) * dur
  const sinceLaunch = t - style.anticipation
  const gathered = smooth(0, Math.max(style.anticipation, 0.001), t)
  const x = Math.min(Math.max(sinceLaunch / style.travel, 0), 1)
  const moved = EASING(x)

  const ring = style.type === "center"
  const sideways = style.type === "horizontal"
  const fullSquash = ring ? 1 : ARC_SQUASH
  const midX = source.x + source.w / 2
  const midY = source.y + source.h / 2
  const startRadius = Math.min(source.w, source.h) / 2
  const length = sideways ? source.h : source.w
  const startSpine = ring ? 0 : Math.max(0, length / 2 - startRadius)
  const turned = sideways ? Math.PI / 2 : 0
  const ax = Math.cos(turned)
  const ay = Math.sin(turned)

  let lean = 0
  if (!ring && focus) {
    const off = sideways ? focus.y - midY : focus.x - midX
    lean = Math.min(Math.max(off / Math.max(length / 2, 1), -1), 1)
  }
  const fullShift = ((lean * length) / 2) * style.orientation
  const fullLean = lean * style.orientation * MAX_TILT
  const fullTilt = turned + fullLean
  const opening = smooth(0, 0.45, moved)

  const cs = Math.cos(fullTilt)
  const sn = Math.sin(fullTilt)
  let reach = 0
  // The four corners of the area.
  for (let i = 0; i < 4; i++) {
    const dx = (i & 1 ? width : 0) - midX - fullShift * ax
    const dy = (i & 2 ? height : 0) - midY - fullShift * ay
    reach = Math.max(reach, Math.hypot((cs * dx + sn * dy) * fullSquash, -sn * dx + cs * dy))
  }
  const crossed = reach + (style.swell + COVER_ZONE) * fullSquash
  const settling = 1 - smooth(SETTLE_START, SETTLE_END, x)
  const launchRadius = startRadius
  const radius = sinceLaunch < 0 ? launchRadius + style.inhale * (1 - gathered) : launchRadius + (crossed + OVERSHOOT - launchRadius) * moved
  const gatheredGlow = Math.min(GATHERED_GLOW * Math.max(style.gatherGlow, 0), 1)
  const clearStart = startRadius - style.rimSoftness
  const clearEnd = reach + (style.rimSoftness + style.swell) * fullSquash
  const f = out ?? newFront()
  // The lean toward the press is in place as the front leaves the source: it
  // turns in over the first tenth of the move, not while the front opens.
  const facing = smooth(0, 0.1, moved)
  f.ox = midX + fullShift * facing * ax
  f.oy = midY + fullShift * facing * ay
  f.tilt = turned + fullLean * facing
  f.spine = startSpine * (1 - opening)
  f.radius = radius
  f.moved = moved
  f.squash = 1 + (fullSquash - 1) * smooth(0, 0.5, moved)
  f.time = t
  f.energy = smooth(0, 0.05, x) * settling
  f.swell = style.swell * smooth(0, 0.3, moved)
  f.width = width
  f.height = height
  f.gravity = style.pull * gathered * (1 - smooth(0, RELEASE, sinceLaunch))
  f.glow = sinceLaunch < 0 ? gatheredGlow * gathered : (gatheredGlow + (1 - gatheredGlow) * smooth(0, 0.07, x)) * settling
  f.clearRadius = clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger) / Math.max(style.rimFade, 0.01))
  f.hairClearRadius =
    clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger - style.hairlineLinger) / Math.max(style.hairlineFade, 0.01))
  f.rim = style.rimStrength * smooth(0, 0.1, x) * (1 - smooth(0.9, 1, t / dur))
  f.sparkle = smooth(0, Math.max(style.anticipation, 0.001) * 0.35, t)
  f.flying = Math.max(sinceLaunch, 0)
  f.launched = sinceLaunch > 0
  f.hasCleared = radius > crossed
  f.ring = ring
  f.sideways = sideways
  f.hold = ring ? startRadius : 0
  return f
}

/** The lumps on the edges: centre, length and depth of each,
    flattened, worked out once a frame. */
const LUMPS = 7
const LUMP_BUFFER = new Float32Array(LUMPS * 3)
const lumpHash = (i: number, a: number, b: number) => {
  const v = Math.sin(i * a + b) * 43758.5453
  return v - Math.floor(v)
}
/** Fills and returns a shared buffer: read it before the next call. */
function rimLumps(time: number, width: number, height: number, cornerRadius: number, pulse: number): Float32Array {
  const ex = Math.max(width / 2 - cornerRadius, 0)
  const ey = Math.max(height / 2 - cornerRadius, 0)
  const perimeter = 4 * (ex + ey + 0.5 * Math.PI * cornerRadius)
  const out = LUMP_BUFFER
  for (let i = 0; i < LUMPS; i++) {
    const a = lumpHash(i, 12.9898, 1.3)
    const b = lumpHash(i, 78.233, 4.1)
    const c = lumpHash(i, 39.425, 2.7)
    const centre = (perimeter * (i + 0.35 * a)) / LUMPS + time * (-22 + 44 * b) * (1 + 2 * pulse)
    const length = (perimeter / LUMPS) * (0.2 + 0.25 * c)
    const breath = (0.25 + 0.3 * pulse) * Math.sin(time * (1.1 + 1.2 * a) * (1 + pulse) + i * 2.4)
    out[i * 3] = centre
    out[i * 3 + 1] = length
    out[i * 3 + 2] = (0.2 + 2.6 * b) * (1 + breath)
  }
  return out
}

/* ── Particles ─────────────────────────────────── */

const FAN = 0.22
const BOW = 0.3
const pHash = (i: number, n: number, salt: number) => {
  const v = Math.sin(i * 12.9898 + n * 78.233 + salt * 37.719) * 43758.5453
  return v - Math.floor(v)
}

interface Particle {
  index: number
  column: number
  heading: number
  pace: number
  drift: number
  sway: number
  swayRate: number
  twinkleRate: number
  phase: number
  life: number
  size: number
  brightness: number
  hop: number
  hopOffset: number
}

function makeParticles(style: WaveStyle): Particle[] {
  const out: Particle[] = []
  for (let k = 0; k < Math.round(style.particleCount); k++) {
    const i = k + 1
    const scatter = (step: number) => (i * step) % 1
    const small = scatter(0.5497004779)
    out.push({
      index: i,
      column: (scatter(0.7548776662) * 2 - 1) * 0.92,
      heading: scatter(0.7548776662) * 2 * Math.PI,
      pace: 0.35 + 0.72 * Math.sqrt(scatter(0.8191725134)),
      drift: 15 + 50 * scatter(0.6710436067),
      sway: 3 + 11 * scatter(0.4142135624),
      swayRate: 2.5 + 3.5 * scatter(0.7320508076),
      twinkleRate: 8 + 12 * scatter(0.2360679775),
      phase: scatter(0.6180339887) * 2 * Math.PI,
      life: style.particleLife * (0.4 + 0.6 * scatter(0.6457513111)),
      size: style.particleSize * (0.55 + 0.45 * small * small),
      brightness: 0.3 + 0.7 * scatter(0.6055512755),
      hop: 0.16 + 0.14 * scatter(0.1231056256),
      hopOffset: scatter(0.472135955),
    })
  }
  return out
}

/** A particle's place and opacity. */
interface Spot {
  x: number
  y: number
  a: number
}

/** A particle's place and opacity at this point of the wave. Give `out` to
    have it filled in rather than a new spot made for every particle. */
function particleAt(p: Particle, front: Front, source: Rect, style: WaveStyle, out: Spot = { x: 0, y: 0, a: 0 }): Spot {
  const twinkle = 0.5 + 0.5 * Math.sin(front.time * p.twinkleRate + p.phase)
  const glint = p.brightness * (0.7 + 0.3 * twinkle)
  const spread = Math.min(Math.max(style.particleSpread, 0), 1)
  const midX = source.x + source.w / 2
  const midY = source.y + source.h / 2
  if (!front.launched) {
    const hops = front.time / p.hop + p.hopOffset
    const count = Math.floor(hops)
    const along = hops - count
    const hopping = smooth(0, 0.25, along) * (1 - smooth(0.55, 1, along))
    const ending = 1 - smooth(style.anticipation * 0.75, style.anticipation, front.time)
    const a = front.sparkle * hopping * ending * glint * style.gatherDots
    if (front.ring) {
      const angle = pHash(p.index, count, 1) * 2 * Math.PI
      const nearest = Math.min(source.w, source.h) / 2 + style.particleGap + style.particleFlight
      const away = nearest + Math.max(style.particleReach - nearest, 0) * pHash(p.index, count, 2)
      const d = away - style.particleFlight * along * along
      out.x = midX + Math.cos(angle) * d
      out.y = midY + Math.sin(angle) * d
      out.a = a
      return out
    }
    const half = (front.sideways ? source.h : source.w) / 2
    const face = (front.sideways ? source.w : source.h) / 2
    const x = (pHash(p.index, count, 1) * 2 - 1) * (half + 24)
    const nearest = style.particleGap + style.particleFlight
    const away = nearest + Math.max(style.particleReach - nearest, 0) * pHash(p.index, count, 2)
    const corner = Math.min(source.w, source.h) / 2
    // From `far` off the source's face to the face itself: `x` along its
    // long side, kept off the rounded ends where it lands.
    const far = face + away
    const landing = Math.min(Math.max(x, -half + corner), half - corner)
    const startX = front.sideways ? midX + far : midX + x
    const startY = front.sideways ? midY + x : midY - far
    const dx = (front.sideways ? midX + face : midX + landing) - startX
    const dy = (front.sideways ? midY + landing : midY - face) - startY
    const len = Math.max(Math.hypot(dx, dy), 1)
    const travelled = style.particleFlight * along * along
    out.x = startX + (dx / len) * travelled
    out.y = startY + (dy / len) * travelled
    out.a = a
    return out
  }
  const burning = 1 - smooth(p.life * 0.55, p.life, front.flying)
  const a = burning * glint
  const swaying = p.sway * Math.sin(p.swayRate * front.flying + p.phase) * Math.min(front.flying / 0.25, 1)
  if (front.ring) {
    const edge = Math.min(source.w, source.h) / 2
    const d = edge + ((front.radius - edge) * p.pace + p.drift * front.flying) * spread
    const dx = Math.cos(p.heading)
    const dy = Math.sin(p.heading)
    out.x = front.ox + dx * d - dy * swaying
    out.y = front.oy + dy * d + dx * swaying
    out.a = a
    return out
  }
  const start = Math.min(source.w, source.h) / 2
  const widening = 1 + FAN * front.moved * p.pace * spread
  const xx = ((p.column * (front.sideways ? source.h : source.w)) / 2) * widening + swaying
  const h = (start + (front.radius - start) * p.pace * spread) * (1 - BOW * p.column * p.column) + p.drift * front.flying * spread
  const cs = Math.cos(front.tilt)
  const sn = Math.sin(front.tilt)
  out.x = front.ox + cs * xx + sn * h
  out.y = front.oy + sn * xx - cs * h
  out.a = a
  return out
}

/* ── Colour ───────────────────────────────────────────────────── */

function oklab(c: RGB): [number, number, number] {
  const lin = (v: number) => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  }
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/* ── The renderer ── */

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

/* Separable gaussian, one axis per pass; the input is already downsampled. */
const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`

/* Plain copy, for the downsample (bilinear from a mipmapped source). */
const COPY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`

const MAIN_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uSame;
uniform float uFloor;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform float uLight;
uniform vec3 uLumps[${LUMPS}];
out vec4 outColor;

const float coverZone = ${COVER_ZONE.toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < ${LUMPS}; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // ─── The two screens, through the swell (waveLens) ───
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    if (uSame == 0 && uContent == 1) own = max(own, 1.0 - smoothstep(0.9, 1.0, cover));
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // ─── The colour (waveBand) ───
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow((d - 30.0) / 50.0, 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow((d + 84.0) / 72.0, 2.0)));
  lab.yz *= 1.22;
  // the near-white core just behind the front: a glow on a dark screen, a milky ring on a light one
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * (1.0 - uLight) * exp(-pow((d + 8.0) / 26.0, 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    // the edge line leans to white on a dark surface, to near-black on a light one
    vec3 hair = mix(oklabToSRGB(rimLab), mix(vec3(1.0), vec3(0.05), uLight), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition —
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`

const DOT_VERT = `#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`
/* aDot.z packs opacity (fraction) and size in pt (integer part / 10). */
const DOT_FRAG = `#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
uniform float uLight;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  // white particles on a dark surface, near-black on a light one
  outColor = vec4(mix(vec3(1.0), vec3(0.05), uLight) * a * cov, a * cov);
}`

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`${type === gl.VERTEX_SHADER ? "vertex" : "fragment"} shader: ${gl.isContextLost() ? "context lost" : gl.getShaderInfoLog(sh)}`)
  }
  return sh
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs))
  gl.bindAttribLocation(p, 0, "aPos")
  gl.bindAttribLocation(p, 0, "aDot")
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link")
  const cache = new Map<string, WebGLUniformLocation | null>()
  const loc = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name))
    return cache.get(name)!
  }
  return { p, loc }
}

interface Target {
  tex: WebGLTexture
  fb: WebGLFramebuffer
  w: number
  h: number
}

/** One screen: sharp, and its near and far blurred copies. */
interface Screen {
  sharp: WebGLTexture
  near: Target | null
  far: Target | null
  w: number
  h: number
}

/** The samplers of the two screens: sharp, near blur and far blur of each. */
const SCREEN_UNIFORMS = ["uC0", "uC1", "uC2", "uR0", "uR1", "uR2"]

interface DotBuffer {
  data: Float32Array
  count: number
}

/** Which of the two screens a picture is for. */
type ScreenSlot = "content" | "revealed"

interface FrameOptions {
  /** The least share of every pixel the canvas owns, 0–1. At 1 the canvas is
      the whole picture; at 0 it covers only what the wave changes. Defaults
      to 0. */
  floor?: number
  /** Scales the lens and the blur, 0–1 — to ease them in when a screen
      arrives after the wave has started. Default 1. */
  gain?: number
  /** One screen on both sides of the wave, whatever was given for the
      revealed one. Default false. */
  same?: boolean
  /** Drawn on a light surface: the edge line and the particles near-black
      rather than white, and no near-white core behind the front. Pair it with
      `lightStyle`. Default false. */
  light?: boolean
}

/** Near copy's blur radius, pt. */
const NEAR = 7

/** A picture's size in its own pixels. */
function pixelSize(source: TexImageSource): { w: number; h: number } {
  const s = source as unknown as Record<string, number>
  return {
    w: s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 1,
    h: s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 1,
  }
}

class WaveRenderer {
  private gl: WebGL2RenderingContext
  private quad: WebGLBuffer
  private dots: WebGLBuffer
  private main: ReturnType<typeof program>
  private blur: ReturnType<typeof program>
  private copy: ReturnType<typeof program>
  private dot: ReturnType<typeof program>
  private screens: Record<ScreenSlot, Screen | null> = { content: null, revealed: null }
  private blank: WebGLTexture | null = null
  private sizePt = { w: 1, h: 1 }
  private farBlur = -1
  /* Reused every frame, so a wave allocates nothing as it plays. */
  private field = new Float32Array(19)
  private dotsSize = 0
  private pal = new Float32Array(27)
  private palKey: unknown = null
  private ahead = new Float32Array(3)
  private behind = new Float32Array(3)
  readonly ok: boolean

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      premultipliedAlpha: true,
      alpha: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    })
    this.ok = !!gl
    this.gl = gl as WebGL2RenderingContext
    if (!gl) {
      this.quad = this.dots = null as unknown as WebGLBuffer
      this.main = this.blur = this.copy = this.dot = null as unknown as ReturnType<typeof program>
      return
    }
    this.main = program(gl, VERT, MAIN_FRAG)
    this.blur = program(gl, VERT, BLUR_FRAG)
    this.copy = program(gl, VERT, COPY_FRAG)
    this.dot = program(gl, DOT_VERT, DOT_FRAG)
    this.quad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    this.dots = gl.createBuffer()!
  }

  /** True once the browser has taken the context away; make a new renderer
      on the canvas when `webglcontextrestored` fires. */
  get lost(): boolean {
    return !this.ok || this.gl.isContextLost()
  }

  /** The largest picture a screen can hold, per side, in pixels. */
  get maxTextureSize(): number {
    return this.ok ? (this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number) : 0
  }

  /** Whether a screen has been given for this slot. */
  has(which: ScreenSlot): boolean {
    return !!this.screens[which]
  }

  private texture(w: number, h: number, source?: TexImageSource, mip = false): WebGLTexture {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mip) gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }

  private target(w: number, h: number): Target {
    const gl = this.gl
    const tex = this.texture(w, h)
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fb, w, h }
  }

  private drop(t: Target | null) {
    if (!t) return
    this.gl.deleteTexture(t.tex)
    this.gl.deleteFramebuffer(t.fb)
  }

  private quadDraw(prog: ReturnType<typeof program>) {
    const gl = this.gl
    gl.useProgram(prog.p)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** A blurred copy of `sharp` into `into` (made, or remade at a new size):
      downsampled so the kernel stays short, then blurred along x and y.
      `sigmaPt` is the blur radius in points. */
  private blurred(sharp: WebGLTexture, w: number, h: number, sigmaPt: number, into: Target | null): Target {
    const gl = this.gl
    const pxPerPt = w / this.sizePt.w
    const sigmaPx = sigmaPt * pxPerPt
    const f = Math.max(1, Math.round(sigmaPx / 5))
    const dw = Math.max(1, Math.round(w / f))
    const dh = Math.max(1, Math.round(h / f))
    let small = into
    if (!small || small.w !== dw || small.h !== dh) {
      this.drop(small)
      small = this.target(dw, dh)
    }
    const tmp = this.scratch(dw, dh)
    gl.viewport(0, 0, dw, dh)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sharp)
    gl.useProgram(this.copy.p)
    gl.uniform1i(this.copy.loc("uTex"), 0)
    gl.uniform1f(this.copy.loc("uLod"), Math.log2(f))
    this.quadDraw(this.copy)
    const sigma = sigmaPx / f
    gl.useProgram(this.blur.p)
    gl.uniform1i(this.blur.loc("uTex"), 0)
    gl.uniform1f(this.blur.loc("uSigma"), Math.max(sigma, 0.01))
    gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb)
    gl.bindTexture(gl.TEXTURE_2D, small.tex)
    gl.uniform2f(this.blur.loc("uStep"), 1 / dw, 0)
    this.quadDraw(this.blur)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb)
    gl.bindTexture(gl.TEXTURE_2D, tmp.tex)
    gl.uniform2f(this.blur.loc("uStep"), 0, 1 / dh)
    this.quadDraw(this.blur)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return small
  }

  /** A scratch target per size, kept for the next blur. */
  private scratches = new Map<string, Target>()
  private scratch(w: number, h: number) {
    const key = `${w}x${h}`
    let t = this.scratches.get(key)
    if (!t) {
      t = this.target(w, h)
      this.scratches.set(key, t)
    }
    return t
  }

  /** A screen — any picture WebGL can read, drawn at the backing resolution —
      with its blurred copies. `widthPt` × `heightPt` is the wave's area.

      With only the content given, both sides of the wave show it, as both
      sides of the app's wave show the same morphing view; give the revealed
      screen too and the wave carries one into the other. Called again while
      a screen changes: the textures are refilled in place. */
  setScreen(source: TexImageSource, widthPt: number, heightPt: number, blurPt: number, which: ScreenSlot = "content") {
    if (!this.ok) return
    const gl = this.gl
    const { w, h } = pixelSize(source)
    this.sizePt.w = widthPt
    this.sizePt.h = heightPt
    let s = this.screens[which]
    if (s && (s.w !== w || s.h !== h)) {
      this.dropScreen(s)
      s = null
    }
    if (!s) {
      s = { sharp: this.texture(w, h, source, true), near: null, far: null, w, h }
    } else {
      gl.bindTexture(gl.TEXTURE_2D, s.sharp)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    s.near = this.blurred(s.sharp, s.w, s.h, NEAR, s.near)
    s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far)
    this.screens[which] = s
    this.farBlur = blurPt
  }

  /** The wave's area in points, where no screen has said it: a renderer
      over a page can draw the colour alone. */
  setSize(widthPt: number, heightPt: number) {
    this.sizePt.w = Math.max(widthPt, 1)
    this.sizePt.h = Math.max(heightPt, 1)
  }

  /** The view just revealed becomes the one the next wave leaves. */
  swapScreens() {
    this.screens = { content: this.screens.revealed, revealed: this.screens.content }
  }

  /** Lets a screen go: the revealed one, to go back to one screen on both
      sides, or the content, to draw the colour alone. */
  clearScreen(which: ScreenSlot) {
    if (!this.ok) return
    this.dropScreen(this.screens[which])
    this.screens[which] = null
  }

  private dropScreen(s: Screen | null) {
    if (!s) return
    this.gl.deleteTexture(s.sharp)
    this.drop(s.near)
    this.drop(s.far)
  }

  /** Remake the far copies when the style's blur radius moves. */
  setBlur(blurPt: number) {
    if (!this.ok || blurPt === this.farBlur) return
    this.farBlur = blurPt
    for (const s of [this.screens.content, this.screens.revealed]) {
      if (s) s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far)
    }
  }

  /** Empties the canvas: over a page, the page alone shows. */
  clear() {
    if (!this.ok) return
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /** A single clear texel, bound where a screen is missing. */
  private blankTexture(): WebGLTexture {
    if (!this.blank) {
      const gl = this.gl
      this.blank = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, this.blank)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    }
    return this.blank
  }

  render(front: Front, style: WaveStyle, lumps: Float32Array, dots: DotBuffer | null, options: FrameOptions = {}) {
    if (!this.ok) return
    const content = this.screens.content
    const revealed = options.same ? content : (this.screens.revealed ?? content)
    const gl = this.gl
    const pw = this.canvas.width
    const ph = this.canvas.height
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, pw, ph)
    gl.disable(gl.BLEND)
    const m = this.main
    gl.useProgram(m.p)
    const blank = content ? null : this.blankTexture()
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? content : revealed
      const t = !s ? blank! : i % 3 === 0 ? s.sharp : i % 3 === 1 ? s.near!.tex : s.far!.tex
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(m.loc(SCREEN_UNIFORMS[i]), i)
    }
    gl.uniform2f(m.loc("uSize"), this.sizePt.w, this.sizePt.h)
    gl.uniform2f(m.loc("uPx"), pw, ph)
    const gain = content ? Math.min(Math.max(options.gain ?? 1, 0), 1) : 0
    const energy = front.energy * gain
    const gravity = front.gravity * gain
    const f = this.field
    f[0] = front.ox
    f[1] = front.oy
    f[2] = front.spine
    f[3] = front.radius
    f[4] = front.squash
    f[5] = front.time
    f[6] = energy
    f[7] = front.swell
    f[8] = front.width
    f[9] = front.height
    f[10] = gravity
    f[11] = front.glow
    f[12] = front.clearRadius
    f[13] = front.rim
    f[14] = front.tilt
    f[15] = front.ring ? 1 : 0
    f[16] = front.hold
    f[17] = front.launched ? 1 : 0
    f[18] = front.hairClearRadius
    gl.uniform1fv(m.loc("uF"), f)
    const acting = energy > 0
    gl.uniform1i(m.loc("uContent"), front.hasCleared ? 0 : 1)
    gl.uniform1i(m.loc("uRevealed"), front.launched ? 1 : 0)
    gl.uniform1i(m.loc("uLens"), acting || gravity > 0 ? 1 : 0)
    gl.uniform1i(m.loc("uSame"), options.same || revealed === content ? 1 : 0)
    gl.uniform1f(m.loc("uFloor"), Math.min(Math.max(options.floor ?? 0, 0), 1))
    gl.uniform1f(m.loc("uAmplitude"), style.amplitude)
    gl.uniform1f(m.loc("uLensWidth"), style.lensWidth)
    gl.uniform1f(m.loc("uAberration"), style.aberration)
    gl.uniform1f(m.loc("uBlur"), acting ? Math.max(style.blur, NEAR) : 0)
    gl.uniform1f(m.loc("uBlurAhead"), style.blurAhead)
    gl.uniform1f(m.loc("uBlurBehind"), style.blurBehind)
    gl.uniform1f(m.loc("uNear"), NEAR)
    const colors = Math.min(style.palette.colors.length, 9)
    if (this.palKey !== style.palette) {
      this.palKey = style.palette
      for (let i = 0; i < colors; i++) this.pal.set(oklab(style.palette.colors[i]), i * 3)
      this.ahead.set(oklab(style.palette.ahead))
      this.behind.set(oklab(style.palette.behind))
    }
    gl.uniform3fv(m.loc("uPal"), this.pal)
    gl.uniform1i(m.loc("uPalCount"), Math.max(colors, 1))
    gl.uniform3fv(m.loc("uAhead"), this.ahead)
    gl.uniform3fv(m.loc("uBehind"), this.behind)
    gl.uniform1f(m.loc("uLead"), style.lead)
    gl.uniform1f(m.loc("uTail"), style.tail)
    gl.uniform1f(m.loc("uStrength"), style.strength)
    gl.uniform1f(m.loc("uRimWidth"), style.rimWidth)
    gl.uniform1f(m.loc("uRimSoftness"), style.rimSoftness)
    gl.uniform1f(m.loc("uCorner"), style.cornerRadius)
    gl.uniform1f(m.loc("uUneven"), style.rimUnevenness)
    gl.uniform1f(m.loc("uPulse"), style.rimPulse)
    gl.uniform1f(m.loc("uHairW"), style.hairlineWidth)
    gl.uniform1f(m.loc("uHairO"), style.hairlineOpacity)
    gl.uniform1f(m.loc("uHairWhite"), style.hairlineWhite)
    gl.uniform1f(m.loc("uLight"), options.light ? 1 : 0)
    gl.uniform3fv(m.loc("uLumps"), lumps)
    this.quadDraw(m)

    if (dots && dots.count > 0) {
      const d = this.dot
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(d.p)
      gl.uniform2f(d.loc("uSize"), this.sizePt.w, this.sizePt.h)
      const scale = pw / this.sizePt.w
      gl.uniform1f(d.loc("uScale"), scale)
      gl.uniform1f(d.loc("uLight"), options.light ? 1 : 0)
      // Big enough for the largest dot, with a pixel to spare for its edge.
      gl.uniform1f(d.loc("uPoint"), Math.ceil((style.particleSize + 1) * scale) + 2)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dots)
      // Sized once for every dot, then refilled in place.
      if (this.dotsSize < dots.data.length) {
        gl.bufferData(gl.ARRAY_BUFFER, dots.data.byteLength, gl.DYNAMIC_DRAW)
        this.dotsSize = dots.data.length
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots.data, 0, dots.count * 3)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.POINTS, 0, dots.count)
      gl.disable(gl.BLEND)
    }
  }

  /** Draws a frame nobody sees. A driver puts off the last of the work on a
      program until it first draws with it, and that would otherwise land in
      the first frame of the first wave. Call it with the screens in, at
      rest: the canvas is left clear. */
  prime(front: Front, style: WaveStyle, lumps: Float32Array, dots: DotBuffer | null, options: FrameOptions = {}) {
    if (!this.ok) return
    const gl = this.gl
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, 0, 1, 1)
    this.render(front, style, lumps, dots, options)
    gl.disable(gl.SCISSOR_TEST)
    this.clear()
  }

  /* Frees the textures and programs, but keeps the context: React's strict
     mode mounts the same canvas again straight after, and a lost context
     would not come back. The canvas going away frees it. */
  dispose() {
    if (!this.ok) return
    const gl = this.gl
    this.dropScreen(this.screens.content)
    this.dropScreen(this.screens.revealed)
    this.screens = { content: null, revealed: null }
    if (this.blank) gl.deleteTexture(this.blank)
    this.blank = null
    for (const t of this.scratches.values()) this.drop(t)
    this.scratches.clear()
    for (const p of [this.main, this.blur, this.copy, this.dot]) gl.deleteProgram(p.p)
    gl.deleteBuffer(this.quad)
    gl.deleteBuffer(this.dots)
  }
}

/* ── A picture of live DOM ── */

const XHTML_NS = "http://www.w3.org/1999/xhtml"
const SVG_NS = "http://www.w3.org/2000/svg"

interface SnapshotOptions {
  width: number
  height: number
  scale: number
  background: string
  /** Elements to leave out, with all they hold. */
  skip?: (el: Element) => boolean
  /** Declarations written over an element's computed ones. */
  force?: (el: Element) => Record<string, string> | undefined
  /** A canvas to draw into, kept from the last picture. */
  into?: HTMLCanvasElement
}

// ─── What is written ───

/* Properties that do not change a still picture. */
const DROP = new RegExp(
  "^(?:" +
    [
      "animation",
      "transition",
      "view-timeline",
      "scroll-timeline",
      "timeline-scope",
      "view-transition",
      "scroll-behavior",
      "scroll-snap",
      "scroll-margin",
      "scroll-padding",
      "scroll-marker",
      "scroll-target",
      "overscroll-behavior",
      "anchor-",
      "position-anchor",
      "position-area",
      "position-try",
      "position-visibility",
      "cursor$",
      "pointer-events$",
      "user-select$",
      "-webkit-user-",
      "-moz-user-",
      "touch-action$",
      "will-change$",
      "resize$",
      "caret-",
      "interactivity$",
      "app-region$",
      "-webkit-app-region$",
      "-webkit-tap-highlight",
      "orphans$",
      "widows$",
      "page",
      "break-",
      "speak",
      "interpolate-size$",
      "field-sizing$",
      "reading-flow$",
      "reading-order$",
      "-moz-window",
      "-moz-force-broken",
      "-moz-context-properties$",
      "-moz-orient$",
      "-webkit-line-grid",
      "-webkit-nbsp-mode",
      "-webkit-cursor",
      "-webkit-touch-callout",
    ].join("|") +
    ")",
)
/* The flow-relative names of properties also listed by their physical ones. */
const LOGICAL = /(?:^|-)(?:block|inline)(?:-|$)|^border-(?:start|end)-(?:start|end)-radius$/

/* Properties a child takes from its parent. */
const INHERITED = new Set(
  (
    "border-collapse border-spacing caption-side color color-scheme direction empty-cells " +
    "font-family font-feature-settings font-kerning font-language-override font-optical-sizing font-palette " +
    "font-size font-size-adjust font-stretch font-width font-style font-synthesis-weight font-synthesis-style " +
    "font-synthesis-small-caps font-synthesis-position font-variant-alternates font-variant-caps " +
    "font-variant-east-asian font-variant-emoji font-variant-ligatures font-variant-numeric font-variant-position " +
    "font-variation-settings font-weight forced-color-adjust hanging-punctuation hyphenate-character " +
    "hyphenate-limit-chars hyphens image-orientation image-rendering letter-spacing line-break line-height " +
    "line-height-step list-style-image list-style-position list-style-type math-depth math-shift math-style " +
    "overflow-wrap paint-order print-color-adjust quotes ruby-align ruby-position tab-size text-align " +
    "text-align-last text-anchor text-autospace text-combine-upright text-decoration-skip-ink text-emphasis-color " +
    "text-emphasis-position text-emphasis-style text-indent text-justify text-orientation text-rendering " +
    "text-shadow text-size-adjust text-spacing-trim text-transform text-underline-offset text-underline-position " +
    "text-wrap-mode text-wrap-style text-wrap white-space-collapse white-space visibility word-break word-spacing " +
    "writing-mode fill fill-opacity fill-rule stroke stroke-dasharray stroke-dashoffset stroke-linecap " +
    "stroke-linejoin stroke-miterlimit stroke-opacity stroke-width clip-rule color-interpolation " +
    "color-interpolation-filters color-rendering shape-rendering marker-start marker-mid marker-end " +
    "-webkit-font-smoothing -moz-osx-font-smoothing -webkit-text-fill-color -webkit-text-stroke-color " +
    "-webkit-text-stroke-width -webkit-text-security -webkit-locale -webkit-rtl-ordering -webkit-text-orientation " +
    "-webkit-writing-mode -webkit-line-break -webkit-border-horizontal-spacing -webkit-border-vertical-spacing " +
    "-webkit-print-color-adjust -webkit-text-decorations-in-effect -webkit-text-size-adjust " +
    "-webkit-hyphenate-character -webkit-text-emphasis-color -webkit-text-emphasis-position " +
    "-webkit-text-emphasis-style -webkit-text-combine -webkit-ruby-position -webkit-text-zoom " +
    "-webkit-box-direction -webkit-user-modify -moz-text-size-adjust -moz-tab-size -moz-box-direction " +
    "-webkit-hyphens -webkit-text-underline-position -webkit-font-kerning -webkit-font-feature-settings"
  ).split(" "),
)

/* Properties that follow the text colour unless told otherwise. */
const FOLLOWS_COLOR = new Set([
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "column-rule-color",
  "-webkit-text-decoration-color",
])

const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "link",
  "meta",
  "title",
  "head",
  "base",
  "source",
  "track",
  "param",
  "datalist",
])
const VOID_TAGS = new Set(["area", "br", "col", "embed", "hr", "img", "input", "wbr"])
const NAME = /^[A-Za-z_][\w.-]*$/
const SVG_ATTRIBUTE = /^(?:(?:xlink|xml):)?[A-Za-z_][\w.-]*$/

/* Attributes that change how an element draws, per tag ("*" for any). */
const ATTRIBUTES: Record<string, string[]> = {
  "*": ["dir", "lang"],
  input: ["type", "placeholder", "disabled", "min", "max", "step", "size", "multiple", "readonly"],
  textarea: ["placeholder", "rows", "cols", "disabled", "readonly"],
  select: ["multiple", "size", "disabled"],
  button: ["disabled", "type"],
  option: ["disabled", "label"],
  optgroup: ["disabled", "label"],
  progress: ["value", "max"],
  meter: ["value", "min", "max", "low", "high", "optimum"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan"],
  col: ["span"],
  colgroup: ["span"],
  ol: ["start", "reversed", "type"],
  li: ["value"],
  details: ["open"],
  dialog: ["open"],
}

// ─── The blank page the defaults are read from ───

interface Base {
  inh: string[]
  non: string[]
}

interface Sandbox {
  frame: HTMLIFrameElement
  win: Window
  doc: Document
  hidden: HTMLElement
  svg: Element
}

let sandbox: Sandbox | null = null
let INH: string[] = []
let NON: string[] = []
let FOLLOWS: boolean[] = []
/* For a line's width, the property that says whether the line is there. */
let LINE_STYLE: string[] = []
let COLOR = 0
let FAMILY = 0
let TRANSFORM = -1
let TRANSFORM_ORIGIN = -1
let PERSPECTIVE_ORIGIN = -1
let APPEARANCE = -1
/* The box of a control: what tells a styled one from a bare one, and what a
   styled one must carry whole. */
let STYLES_BOX: number[] = []
let IN_BOX: boolean[] = []
let DIV: Base = { inh: [], non: [] }
const bases = new Map<string, Base>()

function setup(): boolean {
  if (sandbox && sandbox.frame.isConnected && sandbox.frame.contentDocument === sandbox.doc && sandbox.hidden.isConnected) return true
  if (typeof document === "undefined") return false
  sandbox?.frame.remove()
  sandbox = null
  bases.clear()
  const frame = document.createElement("iframe")
  frame.setAttribute("aria-hidden", "true")
  frame.setAttribute("tabindex", "-1")
  frame.setAttribute("data-dw-skip", "")
  frame.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;border:0;margin:0;padding:0;visibility:hidden;pointer-events:none;"
  ;(document.body ?? document.documentElement).appendChild(frame)
  const doc = frame.contentDocument
  const win = frame.contentWindow
  if (!doc || !win) {
    frame.remove()
    return false
  }
  // A doctype, so the defaults are the standards-mode ones an XML document gets.
  doc.open()
  doc.write(`<!doctype html><html><head></head><body><div id="h" style="display:none"><svg xmlns="${SVG_NS}"></svg></div></body></html>`)
  doc.close()
  const hidden = doc.getElementById("h")
  if (!hidden) {
    frame.remove()
    return false
  }
  sandbox = { frame, win: win as Window, doc, hidden, svg: hidden.firstElementChild! }

  if (!INH.length) {
    const probe = doc.createElement("div")
    hidden.appendChild(probe)
    const cs = win.getComputedStyle(probe)
    const inh: string[] = []
    const non: string[] = []
    for (let i = 0; i < cs.length; i++) {
      const name = cs[i]
      if (name.startsWith("--") || DROP.test(name) || LOGICAL.test(name)) continue
      ;(INHERITED.has(name) ? inh : non).push(name)
    }
    probe.remove()
    INH = inh
    NON = non
    FOLLOWS = non.map((n) => FOLLOWS_COLOR.has(n))
    LINE_STYLE = non.map((n) => (/^(?:border-\w+|outline|column-rule)-width$/.test(n) ? n.replace(/width$/, "style") : ""))
    COLOR = inh.indexOf("color")
    FAMILY = inh.indexOf("font-family")
    TRANSFORM = non.indexOf("transform")
    TRANSFORM_ORIGIN = non.indexOf("transform-origin")
    PERSPECTIVE_ORIGIN = non.indexOf("perspective-origin")
    APPEARANCE = non.indexOf("appearance")
    if (APPEARANCE < 0) APPEARANCE = non.indexOf("-webkit-appearance")
    const edge = /^border-(?:top|right|bottom|left)-(?:width|style|color)$/
    const fill = /^background-(?:color|image)$/
    const pad = /^padding-(?:top|right|bottom|left)$/
    IN_BOX = non.map((n) => edge.test(n) || fill.test(n) || pad.test(n))
    STYLES_BOX = non.map((n, i) => (edge.test(n) || fill.test(n) ? i : -1)).filter((i) => i >= 0)
  }
  DIV = base("div", XHTML_NS, "")
  return true
}

/* The computed style of a bare element of this kind: what the browser alone
   gives it. Read inside a `display: none` parent, so sizes come back as
   written (`auto`) rather than as laid out. */
function base(tag: string, ns: string | null, type: string): Base {
  const svg = ns === SVG_NS
  const key = svg ? "svg:" + tag : type ? tag + ":" + type : tag
  const hit = bases.get(key)
  if (hit) return hit
  const sb = sandbox!
  let el: Element
  try {
    el = svg ? sb.doc.createElementNS(SVG_NS, tag) : sb.doc.createElement(tag)
  } catch {
    el = sb.doc.createElement("span")
  }
  if (type) el.setAttribute("type", type)
  ;(svg && tag !== "svg" ? sb.svg : sb.hidden).appendChild(el)
  const cs = sb.win.getComputedStyle(el)
  const made: Base = { inh: INH.map((p) => cs.getPropertyValue(p)), non: NON.map((p) => cs.getPropertyValue(p)) }
  el.remove()
  bases.set(key, made)
  return made
}

// ─── Things fetched once and kept ───

/* key → data URL, or null when it could not be had. */
const store = new Map<string, string | null>()
const loading = new Map<string, Promise<void>>()
const STORE_LIMIT = 400

function keep(key: string, value: string | null) {
  if (store.size >= STORE_LIMIT) {
    const first = store.keys().next().value
    if (first !== undefined) store.delete(first)
  }
  store.set(key, value)
}

function blobToData(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null)
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(blob)
  })
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 4000)
    const res = await fetch(url, { signal: stop.signal })
    clearTimeout(timer)
    return res.ok ? await res.text() : null
  } catch {
    return null
  }
}

async function fetchData(url: string): Promise<string | null> {
  try {
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 4000)
    const res = await fetch(url, { signal: stop.signal })
    clearTimeout(timer)
    if (!res.ok) return null
    return await blobToData(await res.blob())
  } catch {
    return null
  }
}

/* A large image, redrawn at the size it shows at — so a photograph far
   bigger than its box does not travel, and get decoded, whole each time. */
async function resample(img: HTMLImageElement, src: string, w: number, h: number): Promise<string | null> {
  try {
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const x = c.getContext("2d")
    if (!x) return fetchData(src)
    x.imageSmoothingQuality = "high"
    x.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/webp", 0.96))
    if (blob) return await blobToData(blob)
  } catch {
    // A cross-origin image taints the canvas; the bytes may still be had.
  }
  return fetchData(src)
}

type Loader = () => Promise<string | null>

function load(key: string, loader: Loader): Promise<void> {
  let job = loading.get(key)
  if (!job) {
    job = loader()
      .catch(() => null)
      .then((value) => {
        keep(key, value)
        loading.delete(key)
      })
    loading.set(key, job)
  }
  return job
}

// ─── Fonts ───

interface Face {
  family: string
  key: string
  descriptors: string
  src: string
  base: string
}

let faces: Face[] = []
let facesStamp = ""
const sheetText = new Map<string, Promise<string | null>>()

const unquote = (s: string) => s.trim().replace(/^(["'])(.*)\1$/, "$2")
const familyKey = (s: string) => unquote(s).toLowerCase()
const weightKey = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/\bnormal\b/g, "400")
    .replace(/\bbold\b/g, "700") || "400"
const rangeKey = (s: string) =>
  s
    .toLowerCase()
    .split(",")
    .map((r) =>
      r
        .trim()
        .replace(/^u\+/, "")
        .split("-")
        .map((n) => n.replace(/^0+(?=.)/, ""))
        .join("-"),
    )
    .filter(Boolean)
    .join(",") || "0-10ffff"
const faceKey = (family: string, style: string, weight: string, range: string) =>
  `${familyKey(family)}|${style.trim().toLowerCase() || "normal"}|${weightKey(weight)}|${rangeKey(range)}`

/* `a: b; c: d` into pairs, minding the quotes and brackets a `src` holds. */
function declarations(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  let depth = 0
  let quote = ""
  let start = 0
  const push = (end: number) => {
    const part = body.slice(start, end)
    const colon = part.indexOf(":")
    if (colon > 0) out[part.slice(0, colon).trim().toLowerCase()] = part.slice(colon + 1).trim()
  }
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quote) {
      if (ch === "\\") i++
      else if (ch === quote) quote = ""
    } else if (ch === '"' || ch === "'") quote = ch
    else if (ch === "(") depth++
    else if (ch === ")") depth = Math.max(0, depth - 1)
    else if (ch === ";" && depth === 0) {
      push(i)
      start = i + 1
    }
  }
  push(body.length)
  return out
}

const KEPT_DESCRIPTORS = [
  "font-style",
  "font-weight",
  "font-stretch",
  "font-width",
  "unicode-range",
  "font-feature-settings",
  "font-variation-settings",
  "ascent-override",
  "descent-override",
  "line-gap-override",
  "size-adjust",
]

function facesIn(text: string, base: string, out: Face[]) {
  const re = /@font-face\s*\{([^}]*)\}/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const d = declarations(m[1])
    const family = d["font-family"]
    const src = d.src
    if (!family || !src) continue
    let descriptors = `font-family:"${unquote(family).replace(/["\\]/g, "\\$&")}";`
    for (const name of KEPT_DESCRIPTORS) if (d[name]) descriptors += `${name}:${d[name]};`
    out.push({
      family: familyKey(family),
      key: faceKey(family, d["font-style"] ?? "", d["font-weight"] ?? "", d["unicode-range"] ?? ""),
      descriptors,
      src,
      base,
    })
  }
}

async function collectFaces(): Promise<Face[]> {
  const sheets = Array.from(document.styleSheets)
  const stamp = sheets.length + "|" + sheets.map((s) => s.href ?? (s.ownerNode as Element | null)?.textContent?.length ?? 0).join(",")
  if (stamp === facesStamp) return faces
  const out: Face[] = []
  const pending: Promise<void>[] = []
  const visit = (sheet: CSSStyleSheet, depth: number) => {
    const base = sheet.href ?? document.baseURI
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      // Another origin's sheet: its rules are closed, its text may not be.
      if (sheet.href) {
        const href = sheet.href
        let text = sheetText.get(href)
        if (!text) sheetText.set(href, (text = fetchText(href)))
        pending.push(text.then((t) => void (t && facesIn(t, href, out))))
      }
      return
    }
    const each = (list: CSSRuleList) => {
      for (let i = 0; i < list.length; i++) {
        const rule = list[i] as CSSRule & { styleSheet?: CSSStyleSheet; cssRules?: CSSRuleList }
        if (rule.constructor.name === "CSSFontFaceRule" || rule.cssText.startsWith("@font-face")) facesIn(rule.cssText, base, out)
        else if (rule.styleSheet && depth < 4) visit(rule.styleSheet, depth + 1)
        else if (rule.cssRules && !rule.cssText.startsWith("@keyframes")) {
          try {
            each(rule.cssRules)
          } catch {
            // A rule that will not open holds no fonts we can use.
          }
        }
      }
    }
    each(rules)
  }
  for (const sheet of sheets) visit(sheet, 0)
  if (document.adoptedStyleSheets) for (const sheet of document.adoptedStyleSheets) visit(sheet, 0)
  await Promise.all(pending)
  faces = out
  facesStamp = stamp
  return out
}

/* The first source of a `src` list the browser can surely read: woff2 if
   there is one, else the first URL. */
function pickSource(src: string, base: string): { url: string; format: string } | null {
  const re = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)(?:\s*format\(\s*["']?([\w-]+)["']?\s*\))?/g
  let first: { url: string; format: string } | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    const raw = m[1] ?? m[2] ?? m[3] ?? ""
    let url = raw
    if (!raw.startsWith("data:")) {
      try {
        url = new URL(raw, base).href
      } catch {
        continue
      }
    }
    const format = (m[4] ?? "").toLowerCase()
    if (format === "woff2" || /\.woff2(?:[?#]|$)/i.test(url)) return { url, format: "woff2" }
    first ??= { url, format }
  }
  return first
}

/* The @font-face rules the picture needs: those of the families it uses
   whose font the page has in fact loaded, with the font inside. */
async function fontCSS(families: Set<string>): Promise<string> {
  if (!families.size || !document.fonts) return ""
  const all = await collectFaces()
  if (!all.length) return ""
  const loaded = new Set<string>()
  document.fonts.forEach((f) => {
    if (f.status === "loaded") loaded.add(faceKey(f.family, f.style, f.weight, f.unicodeRange))
  })
  const wanted = all.filter((f) => families.has(f.family) && (loaded.has(f.key) || !/url\(/i.test(f.src)))
  const jobs: Promise<void>[] = []
  const picked = wanted.map((f) => {
    if (!/url\(/i.test(f.src)) return { f, source: null as { url: string; format: string } | null }
    const source = pickSource(f.src, f.base)
    if (source && !source.url.startsWith("data:") && store.get("u:" + source.url) === undefined) {
      jobs.push(load("u:" + source.url, () => fetchData(source.url)))
    }
    return { f, source }
  })
  if (jobs.length) await Promise.all(jobs)
  let css = ""
  for (const { f, source } of picked) {
    if (!source) {
      css += `@font-face{${f.descriptors}src:${f.src};}`
      continue
    }
    const data = source.url.startsWith("data:") ? source.url : store.get("u:" + source.url)
    if (!data) continue
    css += `@font-face{${f.descriptors}src:url("${data}")${source.format ? ` format("${source.format}")` : ""};}`
  }
  return css
}

// ─── Writing the tree ───

interface Walk {
  o: SnapshotOptions
  root: Element
  out: string[]
  rules: string[]
  classes: number
  missing: Map<string, Loader>
  families: Set<string>
}

// Characters XML will not carry.
const INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g
const escapeText = (s: string) =>
  /[&<>\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(s)
    ? s.replace(INVALID, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    : s
const escapeAttribute = (s: string) =>
  /[&<"\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(s)
    ? s.replace(INVALID, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")
    : s

function want(w: Walk, key: string, loader: Loader): string | null {
  const hit = store.get(key)
  if (hit !== undefined) return hit
  if (!w.missing.has(key)) w.missing.set(key, loader)
  return null
}

const URL_IN_CSS = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/g

/* `url(…)` in a value, turned into the data it points to. */
function embedURLs(value: string, w: Walk): string {
  return value.replace(URL_IN_CSS, (whole, a?: string, b?: string, c?: string) => {
    const raw = a ?? b ?? c ?? ""
    if (!raw || raw.startsWith("data:") || raw.startsWith("#")) return whole
    let abs: string
    try {
      abs = new URL(raw, document.baseURI).href
    } catch {
      return whole
    }
    const hash = abs.indexOf("#")
    if (hash >= 0 && abs.slice(0, hash) === location.href.split("#")[0]) return `url("${abs.slice(hash)}")`
    const data = want(w, "u:" + abs, () => fetchData(abs))
    return data ? `url("${data}")` : "none"
  })
}

function noteFamilies(value: string, w: Walk) {
  for (const part of value.split(",")) w.families.add(familyKey(part))
}

function imageSource(img: HTMLImageElement, w: Walk): string | null {
  const src = img.currentSrc || img.src
  if (!src) return null
  if (src.startsWith("data:")) return src
  if (!img.complete || !img.naturalWidth) return null
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  const bw = Math.max(img.clientWidth, 1) * w.o.scale
  const bh = Math.max(img.clientHeight, 1) * w.o.scale
  // Enough pixels to fill the box however it is fitted.
  const f = Math.min(1, Math.max(bw / nw, bh / nh))
  if (f > 0.62 || nw * nh < 400_000 || /\.svg(?:[?#]|$)/i.test(src)) return want(w, "u:" + src, () => fetchData(src))
  const tw = Math.max(1, Math.ceil((nw * f) / 16) * 16)
  const th = Math.max(1, Math.round((tw * nh) / nw))
  return want(w, `i:${src}|${tw}`, () => resample(img, src, tw, th))
}

function frameOf(el: HTMLCanvasElement | HTMLVideoElement): string | null {
  try {
    if (el instanceof HTMLCanvasElement) return el.width && el.height ? el.toDataURL() : null
    if (!el.videoWidth || el.readyState < 2) return null
    const c = document.createElement("canvas")
    c.width = el.videoWidth
    c.height = el.videoHeight
    c.getContext("2d")!.drawImage(el, 0, 0)
    return c.toDataURL("image/jpeg", 0.92)
  } catch {
    return null
  }
}

function declare(record: Record<string, string> | undefined): string {
  if (!record) return ""
  let css = ""
  for (const key in record) css += `${key}:${record[key]};`
  return css
}

/* A width of 0 is what an absent line reports, so it looks like the default;
   but once the line's style is written (Tailwind sets `solid` on everything)
   the width must be too, or the copy falls back to a medium line. */
const drawsLine = (cs: CSSStyleDeclaration, i: number) => LINE_STYLE[i] !== "" && cs.getPropertyValue(LINE_STYLE[i]) !== "none"

/* One pseudo-element, as a class rule: there is no other way to style one. */
function pseudo(el: Element, which: "::before" | "::after", mine: string[], w: Walk): string {
  const ps = getComputedStyle(el, which)
  const content = ps.getPropertyValue("content")
  if (!content || content === "none" || content === "normal" || content === "-moz-alt-content") return ""
  if (ps.getPropertyValue("display") === "none") return ""
  let css = ""
  let color = ""
  for (let i = 0; i < INH.length; i++) {
    const v = ps.getPropertyValue(INH[i])
    if (i === COLOR) color = v
    if (v !== mine[i]) css += `${INH[i]}:${v};`
  }
  const d = DIV.non
  for (let i = 0; i < NON.length; i++) {
    let v = ps.getPropertyValue(NON[i])
    if (v === d[i] && !drawsLine(ps, i)) continue
    if (FOLLOWS[i] && v === color) continue
    if (v.indexOf("url(") >= 0) v = embedURLs(v, w)
    css += `${NON[i]}:${v};`
  }
  const name = "dw" + w.classes++
  w.rules.push(`.${name}${which}{${css}}`)
  return name
}

/* Text laid out at another scale can come out a hair wider than its box and
   wrap. What sits on one line on the page is told to stay on one. */
let range: Range | undefined
function onOneLine(el: Element, cs: CSSStyleDeclaration): boolean {
  if (cs.getPropertyValue("white-space") !== "normal") return false
  let text = false
  for (let n = el.firstChild; n && !text; n = n.nextSibling) text = n.nodeType === 3 && /\S/.test((n as Text).data)
  if (!text) return false
  range ??= document.createRange()
  range.selectNodeContents(el)
  let top = -Infinity
  let bottom = Infinity
  for (const r of range.getClientRects()) {
    top = Math.max(top, r.top)
    bottom = Math.min(bottom, r.bottom)
  }
  return top < bottom
}

function element(el: Element, parent: string[] | null, parentNS: string | null, shift: string, w: Walk) {
  const isRoot = el === w.root
  if (!isRoot && w.o.skip?.(el)) return
  const ns = el.namespaceURI
  const svg = ns === SVG_NS
  if (!svg && ns !== XHTML_NS) return
  let tag = el.localName
  if (!svg && SKIPPED_TAGS.has(tag)) return
  if (!NAME.test(tag)) return
  const cs = getComputedStyle(el)
  if (cs.getPropertyValue("display") === "none") return

  // What stands in for things an image cannot hold.
  let attributes = ""
  let text: string | null = null
  let childless = false
  if (!svg) {
    if (tag === "img") {
      const src = imageSource(el as HTMLImageElement, w)
      if (src) attributes += ` src="${escapeAttribute(src)}"`
    } else if (tag === "canvas" || tag === "video") {
      const src = frameOf(el as HTMLCanvasElement | HTMLVideoElement)
      tag = "img"
      if (src) attributes += ` src="${escapeAttribute(src)}"`
    } else if (tag === "iframe" || tag === "object" || tag === "embed" || tag === "audio") {
      tag = "div"
      childless = true
    } else if (tag === "textarea") {
      text = (el as HTMLTextAreaElement).value
    } else if (tag === "input") {
      const input = el as HTMLInputElement
      if (input.type !== "file") attributes += ` value="${escapeAttribute(input.value)}"`
      if (input.checked) attributes += ` checked=""`
    } else if (tag === "option") {
      if ((el as HTMLOptionElement).selected) attributes += ` selected=""`
    }
  }
  const type = !svg && (tag === "input" || tag === "button") ? (el.getAttribute("type") ?? "").toLowerCase() : ""
  const tb = base(tag, ns, type)
  const db = svg ? tb : DIV

  // Inherited properties: written where they part from the parent, or where
  // the browser styles this tag itself and would otherwise override it.
  const mine = new Array<string>(INH.length)
  let css = ""
  const tI = tb.inh
  const dI = db.inh
  for (let i = 0; i < INH.length; i++) {
    const v = cs.getPropertyValue(INH[i])
    mine[i] = v
    if (parent === null || tI[i] !== dI[i] || v !== parent[i]) css += `${INH[i]}:${v};`
  }
  const color = mine[COLOR]
  if (parent === null || mine[FAMILY] !== parent[FAMILY]) noteFamilies(mine[FAMILY], w)

  // The rest: written where they part from the initial value, or where the
  // browser styles this tag itself.
  const tN = tb.non
  const dN = db.non
  const flat =
    !shift &&
    cs.getPropertyValue("transform") === "none" &&
    (cs.getPropertyValue("translate") || "none") === "none" &&
    (cs.getPropertyValue("rotate") || "none") === "none" &&
    (cs.getPropertyValue("scale") || "none") === "none" &&
    (cs.getPropertyValue("offset-path") || "none") === "none"
  // A control the browser draws itself gives that up once the page styles its
  // box, and falls back to the stylesheet's plain border and padding. A bare
  // control does not always report those (WebKit's button says it has no top
  // or bottom border), so a styled one carries its whole box.
  let boxed = false
  if (!svg && APPEARANCE >= 0 && tN[APPEARANCE] !== "none") {
    for (let k = 0; k < STYLES_BOX.length; k++) {
      const i = STYLES_BOX[k]
      if (cs.getPropertyValue(NON[i]) !== tN[i]) {
        boxed = true
        break
      }
    }
  }
  for (let i = 0; i < NON.length; i++) {
    let v = cs.getPropertyValue(NON[i])
    const d = dN[i]
    const plain = tN[i] === d && !(boxed && IN_BOX[i])
    if (i === TRANSFORM && shift) {
      // A scrolled parent: its children are moved by hand.
      v = v === "none" ? shift : `${shift} ${v}`
    } else if (plain) {
      if (v === d && !drawsLine(cs, i)) continue
      if (FOLLOWS[i] && v === color) continue
      if (i === TRANSFORM_ORIGIN && flat) continue
      if (i === PERSPECTIVE_ORIGIN && cs.getPropertyValue("perspective") === "none") continue
    }
    if (v.indexOf("url(") >= 0) v = embedURLs(v, w)
    css += `${NON[i]}:${v};`
  }
  if (!svg && onOneLine(el, cs)) css += "white-space:nowrap;"
  css += declare(w.o.force?.(el))

  const before = pseudo(el, "::before", mine, w)
  const after = pseudo(el, "::after", mine, w)

  if (svg) {
    const list = el.attributes
    for (let i = 0; i < list.length; i++) {
      const { name, value } = list[i]
      if (name === "style" || name === "class" || name === "xmlns" || name.startsWith("on") || name.startsWith("xmlns:") || !SVG_ATTRIBUTE.test(name))
        continue
      let v = value
      if ((name === "href" || name === "xlink:href") && v && !v.startsWith("#") && !v.startsWith("data:")) {
        let abs = v
        try {
          abs = new URL(v, document.baseURI).href
        } catch {
          continue
        }
        const data = want(w, "u:" + abs, () => fetchData(abs))
        if (!data) continue
        v = data
      }
      attributes += ` ${name}="${escapeAttribute(v)}"`
    }
  } else {
    for (const name of ATTRIBUTES["*"]) {
      const v = el.getAttribute(name)
      if (v !== null) attributes += ` ${name}="${escapeAttribute(v)}"`
    }
    const own = ATTRIBUTES[tag]
    if (own) {
      for (const name of own) {
        const v = el.getAttribute(name)
        if (v !== null) attributes += ` ${name}="${escapeAttribute(v)}"`
      }
    }
  }
  const classes = before && after ? `${before} ${after}` : before || after
  const open = `<${tag}${ns !== parentNS ? ` xmlns="${ns}"` : ""}${classes ? ` class="${classes}"` : ""} style="${escapeAttribute(css)}"${attributes}`
  if (!svg && VOID_TAGS.has(tag)) {
    w.out.push(open + "/>")
    return
  }
  w.out.push(open + ">")
  if (text !== null) w.out.push(escapeText(text))
  else if (!childless) {
    const sl = el.scrollLeft
    const st = el.scrollTop
    const childShift = sl || st ? `translate(${-sl}px,${-st}px)` : ""
    const shadow = (el as HTMLElement).shadowRoot
    let kids: ArrayLike<Node> = shadow ? shadow.childNodes : el.childNodes
    if (!svg && tag === "slot") {
      const assigned = (el as HTMLSlotElement).assignedNodes({ flatten: true })
      if (assigned.length) kids = assigned
    }
    for (let i = 0; i < kids.length; i++) {
      const kid = kids[i]
      if (kid.nodeType === 1) element(kid as Element, mine, ns, childShift, w)
      else if (kid.nodeType === 3) w.out.push(escapeText((kid as Text).data))
    }
  }
  w.out.push(`</${tag}>`)
}

function write(root: Element, o: SnapshotOptions): Walk {
  const w: Walk = { o, root, out: [], rules: [], classes: 0, missing: new Map(), families: new Set() }
  element(root, null, XHTML_NS, "", w)
  return w
}

// ─── From tree to picture ───

const PERCENT: Record<string, string> = { "%": "%25", "#": "%23", "\n": "%0A", "\r": "%0D", "\t": "%09" }

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("distortion-wave: the snapshot would not load"))
    // A data URL, not a blob: a canvas stays readable after drawing it.
    img.src = "data:image/svg+xml;charset=utf-8," + svg.replace(/[%#\n\r\t]/g, (c) => PERCENT[c])
  })
}

/** True for a colour that shows nothing. */
function clear(color: string): boolean {
  return !color || color === "transparent" || /(?:,|\/)\s*0(?:\.0+)?%?\s*\)$/.test(color)
}

let probe: CanvasRenderingContext2D | null | undefined
/** A CSS colour as sRGB 0–255 and its alpha 0–1, whatever notation the
    browser computed it in (rgb(), color(), oklch()…). */
function rgbaOf(color: string): [number, number, number, number] | null {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(color)
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[5] ? +m[4] / 100 : +m[4]]
  if (probe === undefined)
    probe = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d", { willReadFrequently: true }) : null
  if (!probe) return null
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = "#000"
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const d = probe.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2], d[3] / 255]
}

/** Whether an element sits on a light surface: the first background colour
    set on its content layer, itself or an ancestor, by its luminance; with
    none set, the page's colour scheme. */
function onLightSurface(el: Element): boolean {
  if (typeof getComputedStyle !== "function") return false
  const content = el.querySelector(':scope > [data-dw-layer="content"]')
  const chain: Element[] = content ? [content] : []
  for (let n: Element | null = el; n; n = n.parentElement) chain.push(n)
  for (const n of chain) {
    const c = getComputedStyle(n).backgroundColor
    if (clear(c)) continue
    const v = rgbaOf(c)
    if (!v || v[3] < 0.5) continue
    const lin = (x: number) => ((x /= 255) <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))
    return 0.2126 * lin(v[0]) + 0.7152 * lin(v[1]) + 0.0722 * lin(v[2]) > 0.3
  }
  const scheme = getComputedStyle(document.documentElement).colorScheme || "normal"
  if (!/dark/.test(scheme)) return true
  if (!/light/.test(scheme)) return false
  return !(typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches)
}

/** The colour behind an element: its nearest ancestor's that has one. */
function backgroundOf(el: Element): string {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor
    if (!clear(c)) return c
  }
  return "#fff"
}

/* WebKit lays out a picture's embedded images and fonts a beat after it
   reports the picture loaded: the first draw can come out without them. */
const SETTLES = typeof navigator !== "undefined" && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent)

/* Chromium and WebKit lay a picture out at the backing scale with CSS zoom.
   Firefox's zoom inside a <foreignObject> rounds text widths up and wraps
   lines that fit, and drops some images, so it keeps the 1× layout. */
const ZOOMS =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("zoom", "2") &&
  !(typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent))

/** A picture of `root` as it is now, `width × scale` by `height × scale`
    pixels, with the root's padding box at the origin. */
async function snapshot(root: HTMLElement, o: SnapshotOptions): Promise<HTMLCanvasElement> {
  if (!setup()) throw new Error("distortion-wave: no document to read styles in")
  let w = write(root, o)
  if (w.missing.size) {
    await Promise.all(Array.from(w.missing, ([key, loader]) => load(key, loader)))
    w = write(root, o)
  }
  const fonts = await fontCSS(w.families)
  const cw = +o.width.toFixed(3)
  const ch = +o.height.toFixed(3)
  const W = Math.max(1, Math.round(o.width * o.scale))
  const H = Math.max(1, Math.round(o.height * o.scale))
  const embedded = fonts.length > 0 || w.out.some((s) => s.indexOf("data:") >= 0)
  const body = `<style>${escapeText(fonts + w.rules.join(""))}</style>` + w.out.join("")
  // The picture is laid out at the backing scale, as the page is on screen:
  // text on a half CSS pixel (common in centred rows) then snaps to the same
  // device pixel as the live text. Laid out at 1× and scaled as it draws, it
  // snaps to a whole CSS pixel instead and lands a device pixel off, which
  // shows as a 1px jump where the wave hands back to the live element.
  // CSS zoom does the scaling inside the <foreignObject>; a viewBox would not,
  // since WebKit does not carry a viewBox's scale into a <foreignObject>'s
  // layers and draws them at 1× in a corner.
  const svg =
    ZOOMS && o.scale !== 1
      ? `<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
        `<foreignObject x="0" y="0" width="${W}" height="${H}">` +
        `<div xmlns="${XHTML_NS}" style="position:relative;width:${W}px;height:${H}px;overflow:hidden;">` +
        `<div style="position:relative;width:${cw}px;height:${ch}px;overflow:hidden;zoom:${+o.scale.toFixed(4)};">` +
        body +
        `</div></div></foreignObject></svg>`
      : `<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}">` +
        `<foreignObject x="0" y="0" width="${cw}" height="${ch}">` +
        `<div xmlns="${XHTML_NS}" style="position:relative;width:${cw}px;height:${ch}px;overflow:hidden;">` +
        body +
        `</div></foreignObject></svg>`
  const img = await loadImage(svg)
  try {
    await img.decode()
  } catch {
    // Loaded is enough where decode() will not take an SVG.
  }
  if (SETTLES && embedded) await new Promise((resolve) => setTimeout(resolve, 60))
  const canvas = o.into ?? document.createElement("canvas")
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W
    canvas.height = H
  }
  const x = canvas.getContext("2d", { alpha: false }) as CanvasRenderingContext2D | null
  if (!x) throw new Error("distortion-wave: no 2D canvas")
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.fillStyle = "#fff"
  x.fillRect(0, 0, W, H)
  x.fillStyle = o.background
  x.fillRect(0, 0, W, H)
  x.drawImage(img, 0, 0, W, H)
  return canvas
}

/** Forget the fonts worked out so far — after the page loads another. */
function forgetFonts() {
  facesStamp = ""
}

/* ── The wave over live DOM ── */

interface WaveOptions {
  type: WaveType
  palette: DistortionWavePalette
  color: string
  source?: RefObject<Element | null>
  speed: number
  distortion: number
  blur: number
  glow: number
  edge: number
  particles: number
  lean: number
  onFinish: () => void
}

interface Geometry {
  /** The padding box, in CSS pixels before any ancestor's transform. */
  w: number
  h: number
  /** The border box and the left and top borders. */
  bw: number
  bh: number
  bl: number
  bt: number
  /** How much the ancestors scale the element. */
  anc: number
  /** CSS pixels per point, and the area in points. */
  k: number
  vw: number
  vh: number
  /** Canvas pixels per CSS pixel, and the canvas. */
  bs: number
  W: number
  H: number
  radius: number
}

interface Slot {
  canvas: HTMLCanvasElement | null
  /** The renderer holds a picture for this view. */
  ready: boolean
  /** The view has changed since that picture. */
  stale: boolean
  busy: boolean
  /** Counts changes, so a picture knows if one came while it was taken. */
  dirty: number
  /** Milliseconds the last picture took, and when it landed. */
  cost: number
  last: number
  /** The last try threw; wait for a change before the next. */
  broken: boolean
}

interface Run {
  from: number
  to: 0 | 1
  /** The frame time it started at, -1 until its first frame. */
  t0: number
  dur: number
  ease: (x: number) => number
}

const PHONE_AREA = 393 * 852
const LINEAR = (x: number) => x
/** Seconds for the picture of the revealed view to fade into the view. */
const HANDOVER = 0.12
/** Milliseconds for the lens to ease in when its picture arrives late. */
const LENS_IN = 150
/** Milliseconds of the reduced-motion crossfade. */
const FADE = 300
const MAX_PIXELS = 9_000_000
const RELEASE_AFTER = 30_000
const PRESS_WINDOW = 2000
const INTERACTIVE = "button, a[href], [role=button], input, select, textarea, summary, label"
const VIEWS: readonly ScreenSlot[] = ["content", "revealed"]

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
const px = (v: string) => parseFloat(v) || 0

const idle = (fn: () => void) => {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 600 })
  else setTimeout(fn, 1)
}

/* A palette keeps its identity between renders: the renderer reads its
   colours again only when the object changes. */
const HEX_PALETTES = new Map<string, Palette>()
function paletteOf(name: DistortionWavePalette, color: string, fallback: Palette, light: boolean): Palette {
  if (name === "auto") return fallback
  if (name !== "single") return PALETTES[name] ?? fallback
  if (!/^#[0-9a-f]{6}$/i.test(color)) return fallback
  const key = color + light
  let p = HEX_PALETTES.get(key)
  if (!p) {
    p = light ? lightSinglePalette(hexToRgb(color)) : singlePalette(hexToRgb(color))
    HEX_PALETTES.set(key, p)
  }
  return p
}

const newSlot = (): Slot => ({ canvas: null, ready: false, stale: true, busy: false, dirty: 0, cost: 0, last: 0, broken: false })

function setLayer(el: HTMLElement, opacity: number, active: boolean) {
  el.style.opacity = opacity >= 1 ? "" : String(Math.max(opacity, 0))
  el.style.pointerEvents = active ? "" : "none"
  el.toggleAttribute("inert", !active)
  if (active) el.removeAttribute("aria-hidden")
  else el.setAttribute("aria-hidden", "true")
}

class WaveController {
  /** The view a wave leaves, and the one it reveals. They trade places. */
  private a: HTMLElement
  private b: HTMLElement
  private destroyed = false

  private canvas: HTMLCanvasElement | null = null
  private renderer: WaveRenderer | null = null
  /** No WebGL 2 here: crossfade instead. */
  private failed = false

  private geom: Geometry | null = null
  private geomDirty = true
  /** Counts changes of geometry: a picture taken for another is dropped. */
  private epoch = 0
  private style: WaveStyle = defaultStyle("vertical")
  private styleDirty = true
  private total = duration(this.style)
  private particles: Particle[] = []
  private particlesKey = ""
  private dots: DotBuffer = { data: new Float32Array(3), count: 0 }
  /* Kept from frame to frame, so a running wave allocates nothing. */
  private front = newFront()
  private probe = newFront()
  private spot: Spot = { x: 0, y: 0, a: 0 }
  private frame = { floor: 0, gain: 0, same: true, light: false }
  private light = false
  /** This renderer has drawn its unseen first frame. */
  private primed = false

  private slots: Record<ScreenSlot, Slot> = { content: newSlot(), revealed: newSlot() }
  /** Views whose picture must land before the lens comes on, this run. */
  private waiting: Record<ScreenSlot, boolean> = { content: false, revealed: false }

  /** Progress, 0 to 1 of the wave's duration. */
  private p = 0
  private run: Run | null = null
  private runAt = 0
  private raf = 0
  /** This run is the plain crossfade. */
  private fading = false
  /** How this run brings the second view in, once it has had to choose. */
  private mode: "lens" | "plain" | null = null
  /** When the lens came on; -Infinity if it was there from the start. */
  private lensAt: number | null = null
  private shown = NaN

  /** Where this wave started, in the element's CSS pixels, then in points. */
  private srcEl: Element | null = null
  private srcCss: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private focusCss: Point | null = null
  private src: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private focus: Point | null = null
  private launchAt = 0
  private clearAt = 1

  private press: { el: Element | null; x: number; y: number; t: number } | null = null
  private pointerInside = false
  private focusInside = false
  private refreshTimer = 0
  private releaseTimer = 0

  private observer: MutationObserver
  private resizer: ResizeObserver
  private abort = new AbortController()
  private still = matchMedia("(prefers-reduced-motion: reduce)")

  constructor(
    private root: HTMLElement,
    content: HTMLElement,
    revealed: HTMLElement,
    private opts: WaveOptions,
  ) {
    this.a = content
    this.b = revealed
    this.observer = new MutationObserver((records) => this.onMutations(records))
    this.observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true })
    this.resizer = new ResizeObserver(() => {
      this.geomDirty = true
      if (this.geom && !this.run) this.scheduleRefresh(true)
    })
    this.resizer.observe(root)
    this.listen()
    this.show(0)
    this.warm()
  }

  update(next: WaveOptions) {
    const prev = this.opts
    this.opts = next
    for (const key in next) {
      const k = key as keyof WaveOptions
      if (k !== "onFinish" && k !== "source" && prev[k] !== next[k]) this.styleDirty = true
    }
  }

  /** Carries the element to the view in `layer`. `back` when that view is
      the one the last wave left: the wave collapses into its source. */
  to(layer: HTMLElement, back: boolean) {
    if (this.destroyed) return
    if (back) {
      this.go(layer === this.b ? 1 : 0)
      return
    }
    // A new view where the last wave began: settle there and leave from here.
    if (layer === this.a) this.flip()
    else if (this.p > 0) this.land(0)
    this.go(1)
  }

  private flip() {
    this.land(0)
    const { a, b, slots } = this
    this.a = b
    this.b = a
    this.slots = { content: slots.revealed, revealed: slots.content }
    this.renderer?.swapScreens()
    // Pictures on their way were for the other slot: let them drop.
    this.epoch++
    this.shown = NaN
    this.show(0)
  }

  /** Stops any wave with the first view showing. */
  private land(p: 0) {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.run = null
    this.fading = false
    this.mode = null
    this.lensAt = null
    this.p = p
    this.renderer?.clear()
    if (this.canvas) this.canvas.style.display = "none"
    this.show(p)
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    clearTimeout(this.refreshTimer)
    clearTimeout(this.releaseTimer)
    this.abort.abort()
    this.observer.disconnect()
    this.resizer.disconnect()
    this.dropRenderer()
  }

  /* Geometry and style */

  private measure() {
    this.geomDirty = false
    const root = this.root
    const box = root.getBoundingClientRect()
    const cs = getComputedStyle(root)
    const ow = root.offsetWidth
    let anc = ow > 0 && box.width > 0 ? box.width / ow : 1
    if (!(anc > 0) || Math.abs(anc - 1) < 0.01) anc = 1
    const bl = px(cs.borderLeftWidth)
    const bt = px(cs.borderTopWidth)
    const bw = box.width / anc
    const bh = box.height / anc
    const w = Math.max(bw - bl - px(cs.borderRightWidth), 1)
    const h = Math.max(bh - bt - px(cs.borderBottomWidth), 1)

    // The padding box's corners: the border's, less the border.
    const corner = (value: string) => {
      const n = parseFloat(value) || 0
      return Math.max(Math.min(value.split(" ")[0].endsWith("%") ? (n / 100) * bw : n, Math.min(bw, bh) / 2) - bl, 0)
    }
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(corner)
    const radius = Math.max(...corners)

    const k = clamp(Math.sqrt((w * h) / PHONE_AREA), 0.6, 2.2)
    const most = this.renderer?.maxTextureSize || 4096
    const bs = Math.min((window.devicePixelRatio || 1) * anc, Math.sqrt(MAX_PIXELS / (w * h)), most / w, most / h)
    const W = Math.max(1, Math.round(w * bs))
    const H = Math.max(1, Math.round(h * bs))

    const was = this.geom
    const moved = !was || was.W !== W || was.H !== H || was.w !== w || was.h !== h || was.bl !== bl || was.bt !== bt
    const restyled = !was || was.k !== k || was.radius !== radius
    this.geom = { w, h, bw, bh, bl, bt, anc, k, vw: w / k, vh: h / k, bs, W, H, radius }
    const canvas = this.canvas
    if (canvas) {
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W
        canvas.height = H
      }
      canvas.style.borderRadius = corners.map((c) => `${c}px`).join(" ")
    }
    if (moved) {
      this.epoch++
      this.slots.content.stale = true
      this.slots.revealed.stale = true
    }
    if (moved || restyled || this.styleDirty) {
      this.restyle()
      // Mid-flight, the wave keeps to the element it left from.
      if (this.run) {
        if (this.srcEl?.isConnected) {
          const r = this.srcEl.getBoundingClientRect()
          if (r.width > 0 && r.height > 0) this.srcCss = this.local(r)
        }
        this.retime()
      }
    }
  }

  /** A viewport rectangle in the element's own CSS pixels. */
  private local(r: { left: number; top: number; width: number; height: number }): Rect {
    const g = this.geom!
    const box = this.root.getBoundingClientRect()
    return { x: (r.left - box.left) / g.anc - g.bl, y: (r.top - box.top) / g.anc - g.bt, w: r.width / g.anc, h: r.height / g.anc }
  }

  private restyle() {
    const g = this.geom
    if (!g) return
    this.styleDirty = false
    const o = this.opts
    const s = defaultStyle(o.type)
    const speed = clamp(o.speed, 0.25, 4)
    for (const key of ["anticipation", "travel", "linger", "rimFade", "hairlineLinger", "hairlineFade", "particleLife"] as const) s[key] /= speed
    for (const key of ["amplitude", "swell", "aberration", "pull", "inhale"] as const) s[key] *= o.distortion
    s.blur *= o.blur
    for (const key of ["strength", "gatherGlow"] as const) s[key] *= o.glow
    for (const key of ["rimStrength", "hairlineOpacity"] as const) s[key] = Math.min(s[key] * o.edge, 1)
    s.rimWidth *= o.edge
    s.particleCount *= o.particles
    s.orientation = o.lean
    this.light = onLightSurface(this.root)
    s.palette = paletteOf(o.palette, o.color, s.palette, this.light)
    s.cornerRadius = g.radius / g.k
    // The edge line and the dots grow with the square root of the scale: a
    // card twice the size wants a firmer line, not one twice as thick.
    const thin = Math.sqrt(g.k)
    s.hairlineWidth /= thin
    s.particleSize /= thin
    this.style = this.light ? lightStyle(s) : s
    this.total = duration(s)
    const key = `${Math.round(s.particleCount)}|${s.particleSize}|${s.particleLife}`
    if (key !== this.particlesKey) {
      this.particlesKey = key
      this.particles = makeParticles(s)
      if (this.dots.data.length < this.particles.length * 3) this.dots = { data: new Float32Array(this.particles.length * 3), count: 0 }
    }
  }

  /** Where the wave starts, read as it leaves. */
  private aim() {
    const g = this.geom!
    const press = this.press && performance.now() - this.press.t < PRESS_WINDOW ? this.press : null
    let el: Element | null = this.opts.source?.current ?? null
    if (!el) {
      if (press?.el?.isConnected) el = press.el
      else if (!press) {
        const active = document.activeElement
        if (active && active !== this.root && this.root.contains(active)) el = active
      }
    }
    let rect: Rect | null = null
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) rect = this.local(r)
      else el = null
    }
    const at = press ? this.local({ left: press.x, top: press.y, width: 0, height: 0 }) : null
    const focus = at && (!el || el === press!.el) ? { x: at.x, y: at.y } : null
    if (!rect) {
      const k = g.k
      if (this.opts.type === "center") {
        const c = at ?? { x: g.w / 2, y: g.h / 2 }
        rect = { x: c.x - 29 * k, y: c.y - 29 * k, w: 58 * k, h: 58 * k }
      } else if (this.opts.type === "horizontal") {
        const len = Math.min(g.h * 0.5, 240 * k)
        rect = { x: -20 * k, y: (g.h - len) / 2, w: 40 * k, h: len }
      } else {
        const len = Math.min(g.w - 48 * k, 345 * k)
        rect = { x: (g.w - len) / 2, y: g.h - 82 * k, w: len, h: 58 * k }
      }
    }
    this.srcEl = el
    this.srcCss = rect
    this.focusCss = focus
  }

  /** The source in points, and the moments the run turns on. */
  private retime() {
    const g = this.geom!
    const s = this.style
    const k = g.k
    const c = this.srcCss
    this.src = { x: c.x / k, y: c.y / k, w: c.w / k, h: c.h / k }
    this.focus = this.focusCss ? { x: this.focusCss.x / k, y: this.focusCss.y / k } : null
    this.total = duration(s)
    this.launchAt = s.anticipation / this.total
    const cleared = (p: number) => waveFront(p, this.src, g.vw, g.vh, s, this.focus, this.probe).hasCleared
    if (!cleared(1)) {
      this.clearAt = 1
      return
    }
    let lo = this.launchAt
    let hi = 1
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2
      if (cleared(mid)) hi = mid
      else lo = mid
    }
    this.clearAt = hi
  }

  /* The run */

  private fresh(which: ScreenSlot): boolean {
    const s = this.slots[which]
    return s.ready && !s.stale
  }

  private go(to: 0 | 1) {
    clearTimeout(this.refreshTimer)
    clearTimeout(this.releaseTimer)
    this.flush()
    const resting = !this.run
    if (resting && this.p === to) {
      this.opts.onFinish()
      return
    }
    cancelAnimationFrame(this.raf)
    if (this.still.matches || !this.ensureRenderer()) {
      this.renderer?.clear()
      if (this.canvas) this.canvas.style.display = "none"
      this.fading = true
      this.mode = null
      this.run = { from: this.p, to, t0: -1, dur: FADE * Math.abs(to - this.p), ease: LINEAR }
      this.raf = requestAnimationFrame(this.tick)
      return
    }
    this.fading = false
    // The surface may have changed since the last wave (a theme switch).
    if (resting && onLightSurface(this.root) !== this.light) this.styleDirty = true
    this.measure()
    if (resting) {
      // Coming back, the wave returns to where it left from.
      if (to === 1) this.aim()
      this.mode = null
    }
    this.retime()
    this.run = {
      from: this.p,
      to,
      t0: -1,
      dur: (to === 1 ? this.total : this.total / this.style.returnSpeed) * 1000,
      ease: to === 1 ? LINEAR : EASING,
    }
    if (resting) {
      // A picture from before the last change would show the old view: take
      // new ones, and keep the lens off until they are in.
      this.runAt = performance.now()
      let all = true
      for (const which of VIEWS) {
        const ok = this.fresh(which)
        this.waiting[which] = !ok
        if (!ok) {
          all = false
          if (!this.slots[which].busy) void this.capture(which)
        }
      }
      this.lensAt = all ? -Infinity : null
    }
    this.canvas!.style.display = "block"
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (ts: number) => {
    this.raf = 0
    const run = this.run
    if (!run) return
    if (run.t0 < 0) run.t0 = ts
    const x = run.dur > 0 ? (ts - run.t0) / run.dur : 1
    if (x >= 1) {
      this.finish()
      return
    }
    this.p = run.from + (run.to - run.from) * run.ease(x)
    if (this.fading || !this.renderer || this.renderer.lost) this.show(this.p)
    else this.draw(ts)
    this.raf = requestAnimationFrame(this.tick)
  }

  private finish() {
    const to = this.run!.to
    this.run = null
    this.p = to
    this.fading = false
    this.mode = null
    this.lensAt = null
    this.waiting.content = this.waiting.revealed = false
    if (this.renderer && !this.renderer.lost) this.renderer.clear()
    if (this.canvas) this.canvas.style.display = "none"
    this.show(to)
    this.rest()
    this.opts.onFinish()
  }

  /** One frame of the wave at `this.p`. */
  private draw(ts: number) {
    const r = this.renderer!
    if (this.geomDirty) this.measure()
    else if (this.styleDirty) {
      this.restyle()
      this.retime()
    }
    const g = this.geom!
    const s = this.style
    const p = this.p
    if (p <= 0 || p >= 1) {
      r.clear()
      this.show(p >= 1 ? 1 : 0)
      return
    }
    const front = waveFront(p, this.src, g.vw, g.vh, s, this.focus, this.front)
    const open = VIEWS.every((which) => this.slots[which].ready && !this.waiting[which])
    let gain = 0
    if (open) {
      if (this.lensAt === null) this.lensAt = ts
      gain = this.lensAt === -Infinity ? 1 : smooth(0, LENS_IN, ts - this.lensAt)
    }

    // Once the second view has to show, the run keeps to one way of bringing
    // it in: a picture landing late does not switch it over.
    const span = HANDOVER / this.total
    if (this.mode === null && p > this.launchAt && p < this.clearAt + span) this.mode = open ? "lens" : "plain"
    const lens = this.mode === null ? open : this.mode === "lens"
    let floor = 0
    if (lens) {
      if (p >= this.clearAt) {
        this.show(1)
        floor = 1 - smooth(this.clearAt, this.clearAt + span, p)
      } else this.show(0)
    } else {
      gain = 0
      this.show(front.hasCleared ? 1 : front.launched ? smooth(0.08, 0.7, front.moved) : 0)
    }

    r.setSize(g.vw, g.vh)
    r.setBlur(s.blur)
    const buf = this.dots
    let n = 0
    if (front.time > 0) {
      const at = this.spot
      for (const part of this.particles) {
        particleAt(part, front, this.src, s, at)
        if (at.a <= 0.002) continue
        buf.data[n * 3] = at.x
        buf.data[n * 3 + 1] = at.y
        buf.data[n * 3 + 2] = Math.floor(part.size * 10) + Math.min(at.a, 0.999)
        n++
      }
    }
    buf.count = n
    const frame = this.frame
    frame.floor = floor
    frame.gain = gain
    frame.same = !lens
    frame.light = this.light
    r.render(front, s, rimLumps(p * this.total, g.vw, g.vh, s.cornerRadius, s.rimPulse), buf, frame)

    const using = (gain > 0 && (front.energy > 0 || front.gravity > 0)) || floor > 0 || (lens && front.launched && p < this.clearAt + span)
    this.chase(ts, using)
  }

  /** Keeps the pictures up with the element while the wave is out. */
  private chase(ts: number, using: boolean) {
    for (const which of VIEWS) {
      const slot = this.slots[which]
      if (slot.busy || slot.broken) continue
      if (this.waiting[which] || !slot.ready) void this.capture(which)
      else if (using && slot.stale && ts - slot.last >= Math.max(90, slot.cost * 6)) void this.capture(which)
    }
  }

  /** Which view shows: 0 the first, 1 the second, between them the second
      fading in over the first. */
  private show(k: number) {
    if (k === this.shown) return
    this.shown = k
    const second = k > 0.5
    this.a.style.zIndex = "0"
    this.b.style.zIndex = "1"
    setLayer(this.a, k >= 1 ? 0 : 1, !second)
    setLayer(this.b, k, second)
    this.flush()
  }

  /* Pictures */

  private ensureRenderer(): WaveRenderer | null {
    if (this.renderer) return this.renderer.lost ? null : this.renderer
    if (this.failed || this.destroyed) return null
    const canvas = document.createElement("canvas")
    canvas.setAttribute("data-dw-skip", "")
    canvas.setAttribute("aria-hidden", "true")
    canvas.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2;display:none"
    const renderer = new WaveRenderer(canvas)
    if (!renderer.ok) {
      this.failed = true
      return null
    }
    const o = { signal: this.abort.signal }
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault()
        this.slots.content.ready = this.slots.revealed.ready = false
        // Nothing can be drawn now: end where the wave was going.
        if (this.run) this.finish()
      },
      o,
    )
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        if (this.destroyed || this.canvas !== canvas) return
        this.renderer = new WaveRenderer(canvas)
        this.primed = false
        this.slots.content.stale = this.slots.revealed.stale = true
        this.scheduleRefresh(true)
      },
      o,
    )
    this.root.appendChild(canvas)
    this.canvas = canvas
    this.renderer = renderer
    this.primed = false
    this.slots.content.ready = this.slots.revealed.ready = false
    this.geomDirty = true
    this.flush()
    return renderer
  }

  private dropRenderer() {
    const { renderer, canvas } = this
    this.renderer = null
    this.canvas = null
    for (const which of VIEWS) Object.assign(this.slots[which], { ready: false, stale: true, canvas: null })
    if (renderer) {
      renderer.dispose()
      // Give the context back now: browsers allow only so many.
      canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
    }
    canvas?.remove()
    this.flush()
  }

  private async capture(which: ScreenSlot): Promise<void> {
    const slot = this.slots[which]
    const layer = which === "content" ? this.a : this.b
    const other = which === "content" ? this.b : this.a
    const { renderer, canvas, root } = this
    if (slot.busy || this.destroyed || !renderer || renderer.lost) return
    this.flush()
    if (this.geomDirty || !this.geom) this.measure()
    const g = this.geom!
    const { dirty } = slot
    const epoch = this.epoch
    const began = performance.now()
    slot.busy = true
    let landed = false
    try {
      // The element alone, its padding box at the corner, as it lies when
      // nothing moves or hides it. Its corners stay square: the canvas is cut
      // to the rounded shape, and where the lens reaches past the edge it
      // should find the card, not what is behind it.
      const rootForce: Record<string, string> = {
        "border-radius": "0",
        position: "absolute",
        left: `${-g.bl}px`,
        top: `${-g.bt}px`,
        right: "auto",
        bottom: "auto",
        margin: "0",
        transform: "none",
        translate: "none",
        rotate: "none",
        scale: "none",
        opacity: "1",
        visibility: "visible",
        width: `${g.bw}px`,
        height: `${g.bh}px`,
        "box-sizing": "border-box",
        "min-width": "0",
        "min-height": "0",
        "max-width": "none",
        "max-height": "none",
      }
      const layerForce: Record<string, string> = { opacity: "1", visibility: "visible" }
      const shot = await snapshot(root, {
        width: g.w,
        height: g.h,
        scale: g.bs,
        background: backgroundOf(root),
        skip: (el) => el === canvas || el === other || el.hasAttribute("data-dw-skip"),
        force: (el) => (el === root ? rootForce : el === layer ? layerForce : undefined),
        into: slot.canvas ?? undefined,
      })
      slot.canvas = shot
      if (this.destroyed || this.renderer !== renderer || renderer.lost) return
      // The element changed size, or the views traded places, meanwhile.
      if (epoch !== this.epoch) return
      renderer.setScreen(shot, g.vw, g.vh, this.style.blur, which)
      slot.ready = true
      slot.stale = slot.dirty !== dirty
      slot.broken = false
      landed = true
    } catch (error) {
      slot.broken = true
      console.warn("distortion-wave: could not picture the element; the wave runs without its lens.", error)
    } finally {
      slot.busy = false
      slot.last = performance.now()
      slot.cost = slot.last - began
    }
    if (this.destroyed) return
    // A picture that began before this run may predate what set it off.
    if (slot.broken || (landed && (began >= this.runAt || !slot.stale))) this.waiting[which] = false
    if (!this.run) {
      if (landed) this.prime()
      this.scheduleRefresh()
    }
  }

  /** One frame nobody sees, once the pictures are in at rest, so that the
      first frame of the first wave does not wait on the GPU. */
  private prime() {
    const r = this.renderer
    const g = this.geom
    if (this.primed || !r || r.lost || !g || !VIEWS.every((which) => this.slots[which].ready)) return
    this.primed = true
    const s = this.style
    const side = Math.min(g.vw, g.vh) / 4
    const source = { x: (g.vw - side) / 2, y: (g.vh - side) / 2, w: side, h: side }
    const front = waveFront((s.anticipation + s.travel * 0.1) / duration(s), source, g.vw, g.vh, s, null, this.probe)
    this.dots.data.set([g.vw / 2, g.vh / 2, 10.5])
    this.dots.count = 1
    r.setSize(g.vw, g.vh)
    r.setBlur(s.blur)
    r.prime(front, s, rimLumps(0, g.vw, g.vh, s.cornerRadius, s.rimPulse), this.dots, { floor: 0, gain: 1, same: false })
    this.dots.count = 0
  }

  /** Makes the renderer and takes the first pictures, when the browser has
      a moment. */
  private warm() {
    idle(() => {
      if (this.destroyed || this.run || this.still.matches || !this.ensureRenderer()) return
      this.refresh()
      this.rest()
    })
  }

  private refresh() {
    if (this.destroyed || this.run || !this.renderer || this.renderer.lost) return
    this.flush()
    for (const which of VIEWS) {
      const s = this.slots[which]
      if (!this.fresh(which) && !s.busy && !s.broken) void this.capture(which)
    }
  }

  /** At rest the pictures are kept up only while someone is near: a pointer
      over the element, or focus inside it. `eager` is for the rare changes
      worth a picture anyway: a new size, an image or a font arriving. */
  private scheduleRefresh(eager = false) {
    if (this.destroyed || this.run || !this.renderer || this.renderer.lost) return
    if (!eager && !this.pointerInside && !this.focusInside) return
    if (VIEWS.every((which) => this.fresh(which))) return
    clearTimeout(this.refreshTimer)
    const cost = Math.max(this.slots.content.cost, this.slots.revealed.cost)
    this.refreshTimer = window.setTimeout(() => idle(() => this.refresh()), Math.max(140, cost * 8))
  }

  /** Nothing to do: keep the pictures fresh if someone is near, and let the
      GPU memory go if nobody is for a while. */
  private rest() {
    if (this.destroyed) return
    this.scheduleRefresh()
    clearTimeout(this.releaseTimer)
    if (this.pointerInside || this.focusInside || !this.renderer) return
    this.releaseTimer = window.setTimeout(() => {
      if (!this.destroyed && !this.run && !this.pointerInside && !this.focusInside) this.dropRenderer()
    }, RELEASE_AFTER)
  }

  /* What changes a picture */

  /** Notes a change to what the pictures show. False when the change is in
      something they leave out, such as the overlay. */
  private mark(node: Node | null): boolean {
    if (node && node !== this.root) {
      const el = node.nodeType === 1 ? (node as Element) : node.parentElement
      const left = el?.closest?.("[data-dw-skip]")
      if (left && this.root.contains(left)) return false
    }
    const inA = !!node && this.a.contains(node)
    const inB = !!node && this.b.contains(node)
    for (const which of VIEWS) {
      if (which === "content" ? inB : inA) continue
      const s = this.slots[which]
      s.dirty++
      s.stale = true
      s.broken = false
    }
    return true
  }

  private onMutations(records: MutationRecord[]) {
    let any = false
    for (const rec of records) {
      const t = rec.target
      if (t === this.canvas) continue
      if (rec.type === "attributes") {
        // The wave's own switching of the two views.
        if ((t === this.a || t === this.b) && /^(?:style|inert|aria-hidden)$/.test(rec.attributeName ?? "")) continue
      } else if (rec.type === "childList" && t === this.root) {
        const nodes = [...rec.addedNodes, ...rec.removedNodes]
        if (nodes.every((n) => n.nodeType === 1 && (n as Element).hasAttribute("data-dw-skip"))) continue
      }
      if (this.mark(t)) any = true
    }
    if (any) this.scheduleRefresh()
  }

  /** Counts the changes the observer has not yet reported. */
  private flush() {
    const records = this.observer.takeRecords()
    if (records.length) this.onMutations(records)
  }

  private listen() {
    const root = this.root
    const o = { signal: this.abort.signal, passive: true } as const
    const oc = { ...o, capture: true } as const
    const touched = (e: Event) => {
      if (this.mark(e.target as Node | null)) this.scheduleRefresh()
    }
    root.addEventListener(
      "pointerdown",
      (e) => {
        const el = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null
        this.press = { el: el && root.contains(el) ? el : null, x: e.clientX, y: e.clientY, t: performance.now() }
      },
      oc,
    )
    root.addEventListener(
      "pointerenter",
      () => {
        this.pointerInside = true
        clearTimeout(this.releaseTimer)
        if (!this.renderer && !this.run) this.warm()
        else this.scheduleRefresh()
      },
      o,
    )
    root.addEventListener(
      "pointerleave",
      () => {
        this.pointerInside = false
        if (!this.run) this.rest()
      },
      o,
    )
    root.addEventListener(
      "focusin",
      (e) => {
        this.focusInside = true
        clearTimeout(this.releaseTimer)
        touched(e)
      },
      o,
    )
    root.addEventListener(
      "focusout",
      (e) => {
        const next = e.relatedTarget as Node | null
        this.focusInside = !!next && root.contains(next)
        touched(e)
        if (!this.focusInside && !this.run) this.rest()
      },
      o,
    )
    for (const type of ["pointerover", "pointerout", "input", "change", "transitionend", "animationend"]) root.addEventListener(type, touched, o)
    root.addEventListener("scroll", touched, oc)
    root.addEventListener(
      "load",
      (e) => {
        this.mark(e.target as Node | null)
        this.scheduleRefresh(true)
      },
      oc,
    )
    document.fonts?.addEventListener(
      "loadingdone",
      () => {
        forgetFonts()
        this.mark(null)
        this.scheduleRefresh(true)
      },
      o,
    )
  }
}

/* ── The component ── */

export type DistortionWavePalette = "auto" | PaletteName | "single"

export interface DistortionWaveProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "color"> {
  /** Which view shows. Changing it sends a wave across; going back to the
      view it just left makes the wave collapse into where it started. */
  view: string
  /** Draws a view by its name. Give the views, or the element, an opaque background. */
  children: (view: string) => ReactNode
  /** The view that most likely comes next, mounted and pictured ahead. */
  next?: string
  /** Stays sharp and pressable above the wave: the button that starts it. */
  overlay?: ReactNode
  /** Where the wave leaves from. Default: the control just pressed. */
  source?: RefObject<Element | null>
  /** Up from a button, across from an edge, or a ring round a point. */
  type?: WaveType
  /** "auto" is the type's own; "single" builds one from `color`. */
  palette?: DistortionWavePalette
  /** The one colour of the "single" palette, as #rrggbb. */
  color?: string
  speed?: number
  /** How far the view bends, splits and is pulled in. */
  distortion?: number
  blur?: number
  /** Colour on the front of the wave. */
  glow?: number
  /** Colour left on the edges. */
  edge?: number
  particles?: number
  /** How far the wave leans toward the point pressed, 0 to 1. */
  lean?: number
  /** Called when a wave ends, with the view now showing. */
  onFinish?: (view: string) => void
}

/* These objects never change, so React never writes over what the controller
   sets on the layers as it runs. */
const LAYER: CSSProperties = { gridArea: "1 / 1", minWidth: 0, minHeight: 0, isolation: "isolate" }
const LAYER_HIDDEN: CSSProperties = { ...LAYER, opacity: 0, pointerEvents: "none" }

interface Stack {
  /** The view each of the two layers holds. */
  views: [string, string | null]
  active: 0 | 1
  /** The resting layer holds the view the last wave left. */
  cameFrom: boolean
  /** The change that led here was a return. */
  back: boolean
  moving: boolean
  /** Counts changes, so each is sent to the controller once. */
  turn: number
}

const withView = (views: Stack["views"], at: 0 | 1, view: string): Stack["views"] => (at === 0 ? [view, views[1]] : [views[0]!, view])

export function DistortionWave({
  view,
  children,
  next,
  overlay,
  source,
  type = "vertical",
  palette = "auto",
  color = "#7c5cff",
  speed = 1,
  distortion = 1,
  blur = 1,
  glow = 1,
  edge = 1,
  particles = 1,
  lean = 0.5,
  onFinish,
  className,
  ...rest
}: DistortionWaveProps) {
  const root = useRef<HTMLDivElement>(null)
  const layers = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null])
  const controller = useRef<WaveController | null>(null)
  const [stack, setStack] = useState<Stack>({ views: [view, next ?? null], active: 0, cameFrom: false, back: false, moving: false, turn: 0 })

  const other = stack.active === 0 ? 1 : 0
  if (view !== stack.views[stack.active]) {
    const held = stack.views[other] === view
    setStack({
      views: held ? stack.views : withView(stack.views, other, view),
      active: other,
      cameFrom: true,
      back: held && stack.cameFrom,
      moving: true,
      turn: stack.turn + 1,
    })
  } else if (next !== undefined && next !== view && !stack.moving && next !== stack.views[other]) {
    setStack({ ...stack, views: withView(stack.views, other, next), cameFrom: false })
  }

  const options: WaveOptions = {
    type,
    palette,
    color,
    source,
    speed,
    distortion,
    blur,
    glow,
    edge,
    particles,
    lean,
    onFinish: () => {
      setStack((s) => (s.moving ? { ...s, moving: false } : s))
      onFinish?.(view)
    },
  }
  const latest = useRef(options)

  useLayoutEffect(() => {
    latest.current = options
    controller.current?.update(options)
  })

  // Which change the controller has already been sent.
  const sent = useRef(stack.turn)
  const active = useRef(stack.active)
  useLayoutEffect(() => {
    active.current = stack.active
    if (sent.current === stack.turn) return
    sent.current = stack.turn
    controller.current?.to(layers.current[stack.active]!, stack.back)
  }, [stack])

  useEffect(() => {
    const [first, second] = layers.current
    const flipped = active.current === 1
    const made = new WaveController(root.current!, (flipped ? second : first)!, (flipped ? first : second)!, latest.current)
    controller.current = made
    return () => {
      made.destroy()
      controller.current = null
    }
  }, [])

  return (
    <div ref={root} className={cn("relative isolate grid overflow-hidden", className)} {...rest}>
      {stack.views.map((name, i) => (
        <div
          key={i}
          ref={(el) => {
            layers.current[i as 0 | 1] = el
          }}
          style={i === 0 ? LAYER : LAYER_HIDDEN}
        >
          {name !== null && children(name)}
        </div>
      ))}
      {overlay != null && (
        <div data-dw-skip="" className="pointer-events-none relative z-[3] min-h-0 min-w-0 [grid-area:1/1] *:pointer-events-auto">
          {overlay}
        </div>
      )}
    </div>
  )
}
