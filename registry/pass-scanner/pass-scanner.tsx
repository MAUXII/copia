"use client"

// Rebuilt from the boarding pass scanner by Mike Barton (https://x.com/mjbarton_/status/2098082543966867524). Only the video was used.
import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type PassScannerTicket = {
  airline: string
  passenger: string
  flight: string
  date: string
  from: { code: string; city: string }
  to: { code: string; city: string }
  gate: string
  boarding: string
  seat: string
  cabin: string
  sequence: string
  /** Small line under the name. */
  role?: string
  /** Small line next to the airline. */
  tagline?: string
  /** Alliance or partner, printed with a small red badge. */
  partner?: string
  /** Small lines under boarding, seat and class. */
  boardingNote?: string
  seatNote?: string
  cabinNote?: string
}
export type PassScannerResult = "ok" | "fast" | "lifted"
export type PassScannerHandle = {
  /** Swipes the pass by itself, all the way through or lifted out halfway. */
  swipe: (kind?: "good" | "lifted") => void
}

export type PassScannerProps = {
  /** What is printed on the pass. */
  ticket: PassScannerTicket
  /** Called after every swipe, with how it went. */
  onScan?: (result: PassScannerResult) => void
  /** Line under the reader. */
  hint?: string
  /** The same line once the pass was read. */
  doneHint?: string
  /** Milliseconds until the reader comes back after a good swipe. Null leaves it gone, for a login. */
  resetAfter?: number | null
  /** Room between the pass and the reader, in em. */
  distance?: number
  /** Short beeps, as a real reader makes. */
  sound?: boolean
  /** How much the paper bends, 0 to 2. */
  bend?: number
  bodyColor?: string
  paperColor?: string
  inkColor?: string
  accentColor?: string
  readyColor?: string
  readingColor?: string
  errorColor?: string
  successColor?: string
  /** Gives you `swipe()`, so another button can do it. */
  ref?: Ref<PassScannerHandle>
  className?: string
}

// Everything is measured in em.
const PW = 47.5
const PH = 23.2
const LIP = 1.95 // from the far lip down to the front edge
const DEEP = 3.9 // how far the pass sinks in
const FROM = -5 // where a swipe has to start, and where it is complete
const TO = 9
const ROOM = 4 // spare canvas around the paper
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const hash = (n: number) => Math.abs(Math.sin(n * 91.7 + 7.3) * 43758.5453) % 1

/** The lit strokes of each letter: a-f run round the outside, g and G are the two middle bars, h-m the inner ones. */
const GLYPHS: Record<string, string> = { A: "abcefgG", D: "abcdef", E: "adefgG", G: "acdefG", I: "il", N: "bcefhm", O: "abcdef", R: "abefgGm", S: "acdfgG", U: "bcdef", C: "adef", Y: "bcdfgG" }
const STROKES: Record<string, string> = {
  a: "M2.2 1H9.8", b: "M11 2V8", c: "M11 10V16", d: "M2.2 17H9.8", e: "M1 10V16", f: "M1 2V8", g: "M2.2 9H5.2", G: "M6.8 9H9.8",
  h: "M2.4 2.8L5 7.6", i: "M6 2V8.1", j: "M9.6 2.8L7 7.6", k: "M5 10.4L2.4 15.2", l: "M6 9.9V16", m: "M7 10.4L9.6 15.2",
}
const WORDS = { ready: "READY", reading: "READING", error: "ERROR", success: "SUCCESS" }
type Phase = keyof typeof WORDS

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** Prints the pass on a canvas once, so it can be bent afterwards. */
function print(t: PassScannerTicket, em: number, paper: string, ink: string, accent: string, mono: string, sans: string) {
  const el = document.createElement("canvas")
  el.width = Math.ceil(PW * em)
  el.height = Math.ceil(PH * em)
  const c = el.getContext("2d")!
  c.scale(em, em)
  c.beginPath()
  c.roundRect(0, 0, PW, PH, 1.4)
  c.clip()
  c.fillStyle = paper
  c.fillRect(0, 0, PW, PH)
  // Two corners of marbled ink: folds of a cloud that cross each other
  for (const [x, y, w, h, seed] of [[-0.8, 11, 7.6, 7, 1], [PW + 0.9, -0.6, 7, 6.8, 5]]) {
    for (let n = 0; n < 6; n++) {
      const size = 1 - n * 0.13
      c.beginPath()
      for (let a = 0; a <= 220; a++) {
        const k = (a / 220) * Math.PI * 2
        const fold = Math.abs(Math.sin(k * 2 + seed + n * 1.3)) * 0.2 + Math.abs(Math.sin(k * 5 - seed * 2 + n * 2.1)) * 0.13 + Math.abs(Math.sin(k * 11 + n * 3 + seed)) * 0.045 + Math.sin(k * 23 + n + seed) * 0.008
        const r = size * (0.72 + fold)
        const p = [x + Math.cos(k) * r * w, y + Math.sin(k) * r * h] as const
        if (a) c.lineTo(...p)
        else c.moveTo(...p)
      }
      c.globalAlpha = 0.03
      c.fillStyle = accent
      c.fill()
      c.globalAlpha = 0.17
      c.strokeStyle = accent
      c.lineWidth = 0.045
      c.stroke()
    }
  }
  type Look = { color?: string; weight?: number; alpha?: number; gap?: number; align?: CanvasTextAlign; font?: string }
  const text = (s: string, x: number, y: number, size: number, { color = ink, weight = 500, alpha = 0.92, gap = 0.05, align = "left", font = mono }: Look = {}) => {
    c.globalAlpha = alpha
    c.fillStyle = color
    c.textAlign = align
    c.font = `${weight} ${size}px ${font}`
    c.letterSpacing = `${size * gap}px`
    c.fillText(s.toUpperCase(), x + (align === "center" ? (size * gap) / 2 : 0), y)
  }
  const label = (s: string, x: number, y: number, size = 0.44, align: CanvasTextAlign = "left") => text(s, x, y, size, { color: accent, weight: 600, alpha: 0.85, gap: 0.05, font: sans, align })
  const small = (s: string, x: number, y: number, size = 0.44, look: Look = {}) => text(s, x, y, size, { gap: 0.24, alpha: 0.75, ...look })
  const globe = (x: number, y: number, w: number, h: number) => {
    c.beginPath()
    for (const k of [1, 0.52]) c.ellipse(x, y, w * k, h, 0, 0, Math.PI * 2)
    c.moveTo(x, y - h)
    c.lineTo(x, y + h)
    for (const k of [-0.5, 0, 0.5]) {
      const half = w * Math.sqrt(1 - k * k)
      c.moveTo(x - half, y + h * k)
      c.lineTo(x + half, y + h * k)
    }
    c.stroke()
  }
  const logo = (x: number, y: number, r: number) => {
    c.globalAlpha = 1
    c.fillStyle = accent
    c.fillRect(x - r, y - r * 0.77, r * 2, r * 1.54)
    c.strokeStyle = paper
    c.lineWidth = r * 0.09
    globe(x, y, r * 0.8, r * 0.64)
  }
  const plane = (x: number, y: number, s: number) => {
    c.globalAlpha = 1
    c.fillStyle = accent
    c.beginPath()
    for (const [i, [a, b]] of [[-1, -0.5], [-0.75, -0.5], [-0.45, -0.12], [-0.1, -0.12], [-0.4, -1], [-0.1, -1], [0.4, -0.12], [1, 0], [0.4, 0.12], [-0.1, 1], [-0.4, 1], [-0.1, 0.12], [-0.45, 0.12], [-0.75, 0.5], [-1, 0.5], [-0.85, 0]].entries()) c[i ? "lineTo" : "moveTo"](x + a * s, y + b * s)
    c.fill()
  }
  const fill = (color: string, alpha: number, x: number, y: number, w: number, h: number) => {
    c.globalAlpha = alpha
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }

  // Head
  logo(3.15, 1.98, 0.95)
  text(t.airline, 4.9, 2.22, 0.63, { weight: 600, alpha: 0.82, gap: 0.2, font: sans })
  if (t.tagline) {
    c.font = `600 .63px ${sans}`
    const x = 4.9 + t.airline.length * 0.53 + 0.5
    fill(ink, 0.6, x, 1.62, 0.07, 0.72)
    small(t.tagline, x + 0.95, 2.14, 0.32, { alpha: 0.62, gap: 0.3, font: sans })
  }
  if (t.partner) {
    small(t.partner, 29.9, 2.1, 0.27, { alpha: 0.7, gap: 0.1, font: sans, align: "right" })
    c.globalAlpha = 0.85
    c.strokeStyle = c.fillStyle = "#c9343f"
    c.lineWidth = 0.05
    c.beginPath()
    c.arc(30.6, 1.98, 0.52, 0, Math.PI * 2)
    c.stroke()
    c.globalAlpha = 0.6
    for (let n = 0; n < 6; n++) {
      c.beginPath()
      c.arc(30.6 + Math.cos(n * 2.4) * n * 0.045, 1.94 + Math.sin(n * 2.4) * n * 0.045, 0.1, 0, Math.PI * 2)
      c.fill()
    }
  }
  // The body
  label("Passenger", 2.2, 4.76)
  text(t.passenger, 2.2, 6.38, 1.5, { gap: 0.06 })
  if (t.role) small(t.role, 2.2, 7.3, 0.48)
  label("Flight", 19.8, 4.8)
  text(t.flight, 19.8, 6.26, 1.12, { alpha: 0.86, gap: 0.06 })
  label("Date", 26.7, 4.8)
  text(t.date, 26.7, 6.26, 1.12, { alpha: 0.86, gap: 0.06 })
  label("From", 19.8, 8.5)
  text(t.from.code, 19.8, 10.3, 1.5, { gap: 0.04 })
  small(t.from.city, 19.8, 11.2, 0.4)
  label("To", 26.7, 8.5)
  text(t.to.code, 26.7, 10.3, 1.5, { gap: 0.04 })
  small(t.to.city, 26.7, 11.2, 0.4)
  fill("#ffffff", 0.16, 1.9, 12.3, 23.5, 4.5)
  c.globalAlpha = 0.16
  c.strokeStyle = ink
  c.lineWidth = 0.05
  c.strokeRect(1.9, 12.3, 23.5, 4.5)
  const cells: [string, string, number, string?][] = [["Gate", t.gate, 4], ["Boarding", t.boarding, 8.9, t.boardingNote], ["Seat", t.seat, 13.7, t.seatNote], ["Class", t.cabin, 18.6, t.cabinNote], ["Seq", t.sequence, 22.9]]
  for (const [name, value, x, note] of cells) {
    label(name, x, 13.5, 0.44, "center")
    text(value, x, 15.06, 1.12, { alpha: 0.86, gap: 0.06, align: "center" })
    if (note) small(note, x, 15.86, 0.42, { alpha: 0.4, gap: 0.14, align: "center" })
  }
  plane(2.65, 18.08, 0.5)
  small("Boarding gate closes 15 minutes before departure", 4.1, 18.04, 0.41, { gap: 0.1 })
  small("Please be at the gate on time", 4.1, 18.76, 0.41, { gap: 0.1, color: accent })
  small(`${t.airline} Inc.`, 2.2, 20, 0.29, { alpha: 0.5, gap: 0.1, font: sans })
  small("Printed in the air", 18.4, 20, 0.29, { alpha: 0.5, gap: 0.1, font: sans })
  small("Secure document", 24.4, 20, 0.29, { alpha: 0.5, gap: 0.1, font: sans })
  small(`Serial ${t.sequence}150`, 31, 20, 0.29, { alpha: 0.5, gap: 0.1, font: sans })
  c.globalAlpha = 0.65
  c.strokeStyle = c.fillStyle = ink
  c.lineWidth = 0.07
  c.fillRect(23.04, 19.76, 0.4, 0.3)
  c.beginPath()
  c.arc(23.24, 19.76, 0.13, Math.PI, 0)
  c.stroke()
  // The seal, with the airline running round it
  c.globalAlpha = 0.3
  c.lineWidth = 0.05
  for (const r of [2.42, 1.68]) {
    c.beginPath()
    c.arc(31.1, 15.4, r, 0, Math.PI * 2)
    c.stroke()
  }
  globe(31.1, 15.4, 1.42, 1.42)
  const round = `${t.airline} \u2022 ${t.from.code} ${t.to.code} \u2022 `
  for (const [i, letter] of [...round].entries()) {
    c.save()
    c.translate(31.1, 15.4)
    c.rotate((i / round.length) * Math.PI * 2)
    text(letter, 0, -1.89, 0.5, { alpha: 0.32, align: "center", gap: 0, font: sans })
    c.restore()
  }
  // The stub on the right
  fill(accent, 0.09, 36.6, 19.5, 9.1, PH - 19.5)
  fill(ink, 0.13, 36.6, 0, 0.05, PH)
  fill(ink, 0.13, 45.7, 0, 0.05, PH)
  logo(38.35, 2.08, 0.66)
  text(t.airline, 39.45, 2.24, 0.42, { weight: 600, alpha: 0.75, gap: 0.16, font: sans })
  const stub: [string, string, number, number, number?][] = [["Passenger", t.passenger, 37.55, 5.84, 0.74], ["Flight", t.flight, 37.55, 9.42], ["Date", t.date, 41.4, 9.42], ["From", t.from.code, 37.55, 12.72], ["To", t.to.code, 42.9, 12.72], ["Seat", t.seat, 37.55, 15.74], ["Class", t.cabin, 42.9, 15.74], ["Seq", t.sequence, 37.55, 18.6]]
  for (const [name, value, x, y, size = 0.58] of stub) {
    label(name, x, y - size - 0.34, 0.33)
    text(value, x, y, size, { alpha: 0.85, gap: 0.05 })
  }
  plane(41.05, 12.5, 0.42)
  c.globalAlpha = 0.4
  c.strokeStyle = accent
  c.lineWidth = 0.05
  c.strokeRect(39.9, 20.7, 2.5, 1.05)
  text("Stub", 41.15, 21.38, 0.4, { color: accent, alpha: 0.6, gap: 0.12, align: "center" })
  c.save()
  c.translate(46.78, 11.8)
  c.rotate(-Math.PI / 2)
  small("Swipe \u25b2 Do not fold \u25b2", 0, 0, 0.4, { alpha: 0.7, align: "center" })
  c.restore()
  c.globalAlpha = 1
  c.fillStyle = accent
  for (let n = 0; n < 6; n++) {
    c.beginPath()
    c.moveTo(0, 1.95 + n * 0.55)
    c.lineTo(0.5, 1.4 + n * 0.55)
    c.lineTo(0.5, 1.66 + n * 0.55)
    c.lineTo(0, 2.21 + n * 0.55)
    c.fill()
  }
  // The code: guard bars at both ends, and rows of little blocks between them
  for (const [x, w] of [[1.45, 0.5], [2.05, 0.1], [2.25, 0.16], [31.55, 0.34], [32.05, 0.1], [32.3, 0.16], [33.05, 0.13], [33.4, 0.09], [33.7, 0.16]]) fill(ink, 1, x, 20.84, w, 1.52)
  c.beginPath()
  for (let x = 0; x < 190; x++) for (let y = 0; y < 10; y++) if (hash(x * 13 + y * 7.7) > 0.48) c.rect(2.6 + x * 0.152, 20.84 + y * 0.152, 0.158, 0.158)
  c.fill()
  return el
}

/** The plastic, drawn from the outside in. Units are fortieths of an em, taken off the reference frame. */
function Machine({ part, body }: { part: "back" | "front"; body: string }) {
  const id = useId().replace(/[^\w-]/g, "")
  const tone = (by: number) => `color-mix(in oklab, ${body}, ${by > 0 ? "#fdf3cf" : "#241c06"} ${Math.abs(by)}%)`
  const stops = (list: [number, number, number?][]) => list.map(([at, by, alpha]) => <stop key={at} offset={`${at}%`} style={{ stopColor: tone(by), stopOpacity: alpha }} />)
  if (part === "back")
    return (
      <svg aria-hidden viewBox="78 48 1942 90" className="absolute inset-x-0 overflow-visible" style={{ top: 0, height: "2.25em" }} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${id}a`} x2="0" y2="1">{stops([[0, 34], [16, 44], [58, 52], [78, 30], [90, -4], [100, -34]])}</linearGradient>
          <linearGradient id={`${id}b`}>{stops([[0, -46, 0.75], [2.6, -20, 0.2], [5, 0, 0], [95, 0, 0], [97.4, -20, 0.2], [100, -46, 0.75]])}</linearGradient>
        </defs>
        {["a", "b"].map((g) => (
          <path key={g} d="M108 138V128Q112 52 162 50H1936Q1984 52 1990 128V138Z" fill={`url(#${id}${g})`} />
        ))}
        <path d="M150 52H1948" stroke={tone(-12)} strokeOpacity=".5" strokeWidth="2" />
      </svg>
    )
  const plate = "M160 392Q160 377 172 377H560Q572 377 572 390V664H164Z"
  const shape = "M78 188Q80 132 134 128H1964Q2018 132 2020 188L2007 646Q2004 684 1966 684H132Q94 684 91 646Z"
  return (
    <svg aria-hidden viewBox="78 128 1942 558" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}a`} x2="0" y2="1">{stops([[0, 40], [5, 56], [6.6, 60], [8.4, 22], [12, 10], [18.5, 0], [41, -2], [44, -9], [94, -15], [97, -24], [100, -52]])}</linearGradient>
        <linearGradient id={`${id}b`}>{stops([[0, -48, 0.9], [0.9, -30, 0.55], [2.4, -18, 0.32], [3.7, -26, 0.4], [3.9, 0, 0], [96, 0, 0], [96.2, -10, 0.2], [98, -14, 0.26], [99.3, -30, 0.5], [100, -44, 0.85]])}</linearGradient>
        <linearGradient id={`${id}c`} x2="0" y2="1">{stops([[0, 78], [8, 62], [16, 12], [30, 3], [92, -3], [100, -10]])}</linearGradient>
        <linearGradient id={`${id}d`} x2="0" y2="1">{stops([[0, 74], [4.5, 60], [8, 14], [20, 2], [100, -6]])}</linearGradient>
        <linearGradient id={`${id}e`} x2="0" y2="1">
          <stop offset="0" stopColor="#24201d" />
          <stop offset=".06" stopColor="#151211" />
          <stop offset="1" stopColor="#191615" />
        </linearGradient>
        <linearGradient id={`${id}f`}>{stops([[0, 0, 0], [45, 30, 0.22], [75, 30, 0.12], [100, 0, 0]])}</linearGradient>
        <filter id={`${id}g`} x="-5%" y="-20%" width="110%" height="140%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <ellipse cx="1049" cy="690" rx="930" ry="9" fill="#000" fillOpacity=".22" filter={`url(#${id}g)`} />
      <path d={shape} fill={`url(#${id}a)`} />
      <path d={shape} fill={`url(#${id}b)`} />
      {/* The rounded shoulders catch the light */}
      <path d="M84 186Q90 138 138 133H150L146 166Q110 168 92 192Z" fill={tone(46)} fillOpacity=".5" />
      <path d="M2014 186Q2008 138 1960 133H1948L1952 166Q1988 168 2006 192Z" fill={tone(46)} fillOpacity=".5" />
      <g fill="none" stroke={tone(-62)} strokeWidth="4.5" strokeLinecap="round">
        <path d="M168 122Q153 136 150 164M1930 122Q1945 136 1948 164" />
        <path d="M152 170V222Q152 233 164 233H1934Q1944 233 1944 222V170" strokeWidth="3" strokeOpacity=".75" />
      </g>
      <path d="M160 170H1940" stroke={tone(72)} strokeWidth="5" strokeOpacity=".8" />
      <g fill={tone(-66)}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={`M${239 + i * 34.3} 126h11l-11 32h-11zM${1477 + i * 34.3} 126h11l9 32h-11z`} />
        ))}
      </g>
      {/* The long plate, and the two short ones beside the display */}
      <path d="M154 250Q154 236 168 236H1930Q1944 236 1944 250L1941 348Q1941 360 1928 360H170Q157 360 157 348Z" fill={`url(#${id}c)`} />
      <path d="M154 250Q154 236 168 236H1930Q1944 236 1944 250L1941 348Q1941 360 1928 360H170Q157 360 157 348Z" fill={`url(#${id}f)`} />
      <path d="M157 346Q158 361 170 361H1928Q1941 361 1941 346" fill="none" stroke={tone(-46)} strokeWidth="4" />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? "translate(2098 0) scale(-1 1)" : undefined}>
          <path d={plate} fill={`url(#${id}d)`} />
          <path d="M572 388V664" stroke={tone(side ? -34 : 48)} strokeWidth="4" />
          <path d="M160 392L164 664" stroke={tone(side ? 48 : -34)} strokeWidth="3" strokeOpacity=".7" />
        </g>
      ))}
      <path d="M610 402Q610 391 621 391H1477Q1488 391 1488 402L1485 630Q1484 641 1474 641H624Q613 641 612 630Z" fill={`url(#${id}e)`} stroke={tone(-58)} strokeWidth="2" />
      <path d="M622 643H1476" stroke={tone(44)} strokeWidth="3" strokeOpacity=".6" />
      <path d="M646 424H1450V612H646Z" fill="#0a0d0b" stroke="#000" strokeOpacity=".5" strokeWidth="5" />
      <circle cx="1868" cy="527" r="41" fill="#1b1613" />
      <circle cx="1868" cy="527" r="33" fill="none" stroke="#4a4338" strokeWidth="4" />
    </svg>
  )
}

/**
 * A boarding pass and an old card reader. Take the pass, sink it into the slot and pull it through: the
 * lamp turns yellow while it reads, green when it worked and red when you lifted it out too early.
 */
export function PassScanner({
  ticket,
  onScan,
  hint = "Swipe boarding pass to enter",
  doneHint = "Access granted",
  resetAfter = 1500,
  distance = 12,
  sound = false,
  bend = 1,
  bodyColor = "#aba28c",
  paperColor = "#e4e4de",
  inkColor = "#1e1f24",
  accentColor = "#4a3fd6",
  readyColor = "#a3a59e",
  readingColor = "#ffd21a",
  errorColor = "#ff3b30",
  successColor = "#3ee07a",
  ref,
  className,
}: PassScannerProps) {
  const reduce = useStill()
  const [phase, setPhase] = useState<Phase>("ready")
  const [out, setOut] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const mono = useRef<HTMLSpanElement>(null)
  const pass = useMemo(() => JSON.stringify(ticket), [ticket])
  const calls = useRef({ onScan, sound, resetAfter })
  useEffect(() => {
    calls.current = { onScan, sound, resetAfter }
  })
  const actions = useRef<{ grab: (x: number, y: number) => void; move: (x: number, y: number) => void; hover: (lean: number) => void; drop: () => void; swipe: (kind: "good" | "lifted") => void } | null>(null)
  const drag = useRef<{ id: number } | null>(null)
  const top = PH + distance

  useEffect(() => {
    const el = root.current
    const body = card.current
    const view = sheet.current
    const c = view?.getContext("2d")
    if (!el || !body || !view || !c) return
    const spec: PassScannerTicket = JSON.parse(pass)
    const low = distance + LIP
    const rail = low + DEEP
    let em = 0
    let paper: HTMLCanvasElement | null = null
    let frame = 0
    let last = 0
    let live = true
    let audio: AudioContext | null = null
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const later = (ms: number, fn: () => void) => {
      const timer = setTimeout(() => {
        timers.delete(timer)
        fn()
      }, ms)
      timers.add(timer)
    }
    const still = reduce
    // Where the pass is, where it wants to be, and how the paper hangs
    const p = { x: 0, y: 0, r: 1, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: 1, wave: 0.35, vw: 0, shade: 0, mode: "home" as "home" | "hand" | "auto" | "away" }
    const swipe = { on: false, from: 0, far: 0, left: false }
    let now_: Phase = "ready"
    let grip = { x: 0, y: 0 }
    let script: { at: number; keys: number[][] } | null = null

    const beep = (...notes: number[]) => {
      if (!calls.current.sound) return
      audio ??= new AudioContext()
      notes.forEach((hz, i) => {
        const tone = audio!.createOscillator()
        const gain = audio!.createGain()
        const at = audio!.currentTime + i * 0.11
        tone.type = "square"
        tone.frequency.value = hz
        gain.gain.setValueAtTime(0.035, at)
        gain.gain.setTargetAtTime(0, at + 0.07, 0.01)
        tone.connect(gain).connect(audio!.destination)
        tone.start(at)
        tone.stop(at + 0.16)
      })
    }
    const say = (next: Phase) => {
      now_ = next
      setPhase(next)
    }
    const fail = (why: PassScannerResult) => {
      swipe.on = false
      say("error")
      beep(220, 180)
      calls.current.onScan?.(why)
    }
    const win = () => {
      swipe.on = false
      say("success")
      beep(880, 1320)
      calls.current.onScan?.("ok")
      // It keeps the speed of the hand, tips over the edge and everything fades with it
      script = null
      p.mode = "away"
      p.vx = clamp(p.vx, 70, 150)
      const wait = calls.current.resetAfter
      later(still ? 700 : 240, () => setOut(true))
      if (wait === null) return
      later(700 + wait, () => {
        Object.assign(p, { x: 0, y: 0, r: 1, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: 1, wave: 0.35, shade: 0, mode: "home" })
        say("ready")
        setOut(false)
        wake()
      })
    }

    const render = () => {
      if (!paper) return
      const [w, h] = [view.width, view.height]
      const m = ROOM * em
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, w, h)
      const slice = Math.max(2, Math.round(em / 6))
      const amp = p.wave * em * bend
      const height = (u: number) => amp * (Math.sin(u * 5.2 + 0.7) * 0.75 + Math.sin(u * 9.4 - 0.4) * 0.22)
      for (let x = 0; x < paper.width; x += slice) c.drawImage(paper, x, 0, slice + 0.6, paper.height, m + x, m + height(x / paper.width), slice + 0.6, paper.height)
      // The slope of the paper decides how much light it takes
      const light = c.createLinearGradient(m, 0, m + paper.width, 0)
      for (let i = 0; i <= 30; i++) {
        const u = i / 30
        const s = p.wave * bend * (Math.cos(u * 5.2 + 0.7) * 3.9 + Math.cos(u * 9.4 - 0.4) * 2.1)
        light.addColorStop(u, s > 0 ? `rgb(40 40 50 / ${Math.min(0.12, s * 0.024)})` : `rgb(255 255 250 / ${Math.min(0.3, -s * 0.06)})`)
      }
      c.globalCompositeOperation = "source-atop"
      c.fillStyle = light
      c.fillRect(0, 0, w, h)
      // In the slot it stands in the shade of the reader
      c.fillStyle = `rgb(30 30 34 / ${0.1 * p.shade})`
      c.fillRect(0, 0, w, h)
      c.globalCompositeOperation = "source-over"
    }
    const fit = (again = false) => {
      const size = parseFloat(getComputedStyle(el).fontSize) * Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1))
      if (!again && Math.abs(size - em) < 0.01) return
      em = size
      view.width = Math.ceil((PW + ROOM * 2) * em)
      view.height = Math.ceil((PH + ROOM * 2) * em)
      paper = print(spec, em, paperColor, inkColor, accentColor, getComputedStyle(mono.current!).fontFamily, getComputedStyle(el).fontFamily)
      render()
      wake()
    }

    const step = (now: number) => {
      frame = 0
      const dt = clamp((now - (last || now - 16)) / 1000, 0.001, 0.034)
      last = now
      if (script) {
        const t = (now - script.at) / 1000
        const next = script.keys.findIndex((k) => k[0] > t)
        if (next < 0) {
          script = null
          if (p.mode === "auto") home()
        } else if (next > 0) {
          const [a, b] = [script.keys[next - 1], script.keys[next]]
          const u = (t - a[0]) / (b[0] - a[0])
          const e = u * u * (3 - 2 * u)
          p.tx = a[1] + (b[1] - a[1]) * e
          p.ty = a[2] + (b[2] - a[2]) * e
        }
      }
      const held = p.mode === "hand" || p.mode === "auto"
      const over = Math.abs(p.tx) < PW - 2
      // Between the lips it can only slide: never deeper than the slot, and it does not turn
      const inside = held && over && p.ty > low + 0.9
      if (p.mode === "away") {
        p.vx *= Math.exp(-dt * 0.9)
        p.vy += 34 * dt
        p.vr += 420 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vw += ((0.6 - p.wave) * 60 - p.vw * 7) * dt
      } else {
        const [gx, gy] = [p.tx, over ? Math.min(p.ty, rail) : p.ty]
        const [k, d] = held ? [780, 44] : [120, 17]
        const before = p.vx
        p.vx += ((gx - p.x) * k - p.vx * d) * dt
        p.vy += ((gy - p.y) * k - p.vy * d) * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const turn = inside ? 0 : held ? clamp(p.vx * 0.09, -9, 9) : p.tr
        p.vr += ((turn - p.r) * (inside ? 520 : 130) - p.vr * (inside ? 40 : 15)) * dt
        // Paper lags behind the hand, so a jerk runs through it as a wave
        const calm = inside ? 0.05 : held ? 0.5 : 0.35
        p.vw += ((calm - p.wave) * 90 - p.vw * 7 + clamp((p.vx - before) * 1.6 + p.vy * 0.5, -60, 60) * (inside ? 0.1 : 1)) * dt
      }
      p.r += p.vr * dt
      p.wave = clamp(p.wave + p.vw * dt, -1.3, 1.5)
      p.shade += ((p.y > low - 2 ? 1 : 0) - p.shade) * (1 - Math.exp(-dt * 12))
      if (still && !held) Object.assign(p, { x: p.tx, y: p.ty, r: p.tr, vx: 0, vy: 0, vr: 0, wave: 0.35, vw: 0, shade: 0 })

      if (held && inside) {
        if (!swipe.on && now_ !== "success") {
          Object.assign(swipe, { on: true, from: now, far: p.x, left: p.x <= FROM })
          say("reading")
        }
        // Started in the middle and pulled back to the left edge: that counts as a fresh start
        if (p.x <= FROM) Object.assign(swipe, { left: true, far: p.x, from: now })
        swipe.far = Math.max(swipe.far, p.x)
        if (swipe.left && swipe.far - p.x > 4) swipe.left = false
        if (p.x >= TO) {
          if (swipe.on && swipe.left && now - swipe.from > 110) win()
          else if (swipe.on && swipe.left) {
            swipe.left = false
            fail("fast")
            home()
          }
        }
      } else if (held && swipe.on && p.ty < low + 0.4) fail("lifted")
      body.style.transform = `translate(${p.x}em, ${p.y}em) rotate(${p.r}deg)`
      render()
      const quiet = !held && p.mode === "home" && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vr) + Math.abs(p.vw) < 0.02 && Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) + Math.abs(p.tr - p.r) < 0.02 && p.shade < 0.01
      if (p.mode === "away" && p.x > 200) return
      if (!quiet) wake()
      else last = 0
    }
    function wake() {
      if (!frame && live) frame = requestAnimationFrame(step)
    }
    function home() {
      if (swipe.on) fail("lifted")
      Object.assign(p, { mode: "home", tx: 0, ty: 0, tr: 1 })
      wake()
    }
    const take = (mode: "hand" | "auto") => {
      if (p.mode === "away") return false
      p.mode = mode
      script = null
      swipe.on = false
      wake()
      return true
    }
    const unit = () => parseFloat(getComputedStyle(el).fontSize) * (el.getBoundingClientRect().width / (el.offsetWidth || 1))
    actions.current = {
      grab(x, y) {
        if (!take("hand")) return
        const u = unit()
        grip = { x: x / u - p.x, y: y / u - p.y }
        p.tx = p.x
        p.ty = p.y
      },
      move(x, y) {
        if (p.mode !== "hand") return
        const u = unit()
        p.tx = x / u - grip.x
        p.ty = y / u - grip.y
        wake()
      },
      hover(lean) {
        if (p.mode !== "home" || still) return
        p.tr = 1 + lean * 3
        wake()
      },
      drop() {
        if (p.mode === "hand") home()
      },
      swipe(kind) {
        if (p.mode === "hand" || !take("auto")) return
        const run = still ? 0.4 : 0.75
        const deep = rail + 1
        // Time, x and y
        script = {
          at: performance.now(),
          keys: kind === "lifted" ? [[0, p.x, p.y], [0.5, -9, low - 5], [0.85, -7, deep], [1.25, -4, deep], [1.6, 0, low - 3], [1.95, 0, low - 5]] : [[0, p.x, p.y], [0.5, -17, low - 4], [0.8, -17, deep], [0.95, -16, deep], [0.95 + run, 26, deep]],
        }
      },
    }
    fit()
    document.fonts?.ready.then(() => live && fit(true))
    const watch = new ResizeObserver(() => fit())
    watch.observe(el)
    return () => {
      live = false
      cancelAnimationFrame(frame)
      watch.disconnect()
      timers.forEach(clearTimeout)
      void audio?.close()
      actions.current = null
      setPhase("ready")
      setOut(false)
    }
  }, [pass, reduce, bend, distance, paperColor, inkColor, accentColor])

  useImperativeHandle(ref, () => ({ swipe: (kind = "good") => actions.current?.swipe(kind) }), [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || drag.current) return
    drag.current = { id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    actions.current?.grab(e.clientX, e.clientY)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) return drag.current.id === e.pointerId && actions.current?.move(e.clientX, e.clientY)
    if (e.pointerType !== "mouse") return
    const box = e.currentTarget.getBoundingClientRect()
    actions.current?.hover(clamp((e.clientX - box.left) / box.width) * 2 - 1)
  }
  const onPointerEnd = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    actions.current?.drop()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== "Enter" && e.key !== " ") || e.repeat) return
    e.preventDefault()
    actions.current?.swipe("good")
  }

  const light = { ready: readyColor, reading: readingColor, success: successColor, error: errorColor }[phase]
  const lit = phase !== "ready"
  const word = WORDS[phase]
  const line = phase === "success" ? doneHint : hint
  return (
    <div
      ref={root}
      inert={out}
      className={cn("relative shrink-0 text-[10px] leading-none transition-opacity duration-350 ease-out select-none", out && "opacity-0", className)}
      style={{ width: "48.55em", height: `${top + 20.8}em` } as CSSProperties}
    >
      <span ref={mono} className="hidden font-mono" />
      <style>{"@keyframes pass-scanner-shine{from{background-position:120% 0}to{background-position:-60% 0}}"}</style>
      <div aria-hidden className="absolute inset-x-0" style={{ top: `${top}em` }}>
        <Machine part="back" body={bodyColor} />
      </div>
      <div
        ref={card}
        role="button"
        tabIndex={0}
        aria-label={`Boarding pass of ${ticket.passenger}. Press Enter to swipe it`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerLeave={() => actions.current?.hover(0)}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
        className="absolute top-0 left-[.5em] cursor-grab touch-none rounded-[1.4em] outline-offset-[.6em] outline-ring will-change-transform focus-visible:outline-2 active:cursor-grabbing"
        style={{ width: `${PW}em`, height: `${PH}em`, transform: "rotate(1deg)" }}
      >
        <canvas ref={sheet} aria-hidden className="pointer-events-none absolute [filter:drop-shadow(0_.15em_.35em_rgb(0_0_0/.1))]" style={{ left: `${-ROOM}em`, top: `${-ROOM}em`, width: `${PW + ROOM * 2}em`, height: `${PH + ROOM * 2}em` }} />
      </div>
      {/* The reader, in front of the pass */}
      <div aria-hidden className="absolute inset-x-0 h-[13.95em]" style={{ top: `${top + LIP + 0.05}em` }}>
        <Machine part="front" body={bodyColor} />
        <svg viewBox={`-2 -1 ${word.length * 18.3 + 0.5} 20`} className="absolute top-[10.05em] left-[24.3em] h-[1.66em] -translate-x-1/2 -translate-y-1/2 overflow-visible" style={{ color: light }}>
          <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square">
            {[...word].map((letter, i) => (
              <g key={i} transform={`translate(${i * 18.3 + 1} 0)`}>
                <path d={Object.values(STROKES).join("")} strokeWidth="1.6" className="opacity-[.045]" />
                <path d={[...(GLYPHS[letter] ?? "")].map((s) => STROKES[s]).join("")} className="opacity-85 [filter:drop-shadow(0_0_2.5px_currentColor)]" />
              </g>
            ))}
          </g>
        </svg>
        <div className="absolute top-[9.98em] left-[44.75em]">
          <span className="absolute -inset-[5.8em] rounded-full transition-opacity duration-150" style={{ opacity: lit ? 1 : 0, background: `radial-gradient(closest-side, color-mix(in oklab, ${light}, #fff 46%) 12%, color-mix(in srgb, color-mix(in oklab, ${light}, #fff 20%) 72%, transparent) 38%, color-mix(in srgb, ${light} 24%, transparent) 66%, transparent)` }} />
          <span className="absolute -inset-[.86em] rounded-full transition-[background-color] duration-150" style={{ backgroundColor: lit ? `color-mix(in oklab, ${light}, #2a1c00 52%)` : "#1b1613" }} />
          <span
            className="absolute -inset-[.6em] rounded-full shadow-[inset_0_-.12em_.25em_rgb(0_0_0/.25)] transition-[background-color] duration-150"
            style={{ backgroundColor: lit ? `color-mix(in oklab, ${light}, #fff 12%)` : "#a9a9a7", backgroundImage: "radial-gradient(circle at 42% 30%, rgb(255 255 255/.5), transparent 60%)" }}
          />
        </div>
      </div>
      <p className="absolute inset-x-0 bottom-0 grid h-[2em] place-items-center text-[max(1.4em,11px)]">
        <AnimatePresence initial={false}>
          <motion.span
            key={line}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={{ duration: 0.15 }}
            className="absolute bg-[linear-gradient(90deg,transparent_30%,var(--foreground)_44%,var(--foreground)_56%,transparent_70%),linear-gradient(var(--muted-foreground),var(--muted-foreground))] bg-[length:55%_100%,100%_100%] bg-clip-text bg-no-repeat py-[.2em] whitespace-nowrap text-transparent"
            style={{ animation: reduce || phase === "success" ? undefined : "pass-scanner-shine 2.3s linear infinite", backgroundPosition: "-200% 0, 0 0" }}
          >
            {line}
          </motion.span>
        </AnimatePresence>
      </p>
      <span role="status" className="sr-only">
        {word}
      </span>
    </div>
  )
}
