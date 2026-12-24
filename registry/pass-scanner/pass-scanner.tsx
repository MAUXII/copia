"use client"

// Rebuilt from the boarding pass scanner by Mike Barton (https://x.com/mjbarton_/status/2098082543966867524). Only the video was used.
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react"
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
}
export type PassScannerResult = "ok" | "fast" | "slow" | "lifted"
export type PassScannerHandle = {
  /** Swipes the pass by itself, at a good speed or too fast. */
  swipe: (pace?: "good" | "fast") => void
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
  /** Printed over a pass that was read. */
  stampLabel?: string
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
const PW = 47.6
const PH = 23
const GAP = 4.2
const DEEP = 3.7 // how far the pass sinks in
const RAIL = GAP + 1.9 + DEEP
const FROM = -8 // where a swipe has to start, and where it is complete
const TO = 9
const ROOM = 4 // spare canvas around the paper
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const hash = (n: number) => Math.abs(Math.sin(n * 91.7 + 7.3) * 43758.5453) % 1

/** The lit strokes of each letter: a-f run round the outside, g and G are the two middle bars, h-m the inner ones. */
const GLYPHS: Record<string, string> = {
  A: "abcefgG", B: "abcdilG", C: "adef", D: "abcdil", E: "adefgG", F: "aefgG", G: "acdefG", H: "bcefgG", I: "adil", J: "bcde", K: "efgjm", L: "def", M: "bcefhj",
  N: "bcefhm", O: "abcdef", P: "abefgG", Q: "abcdefm", R: "abefgGm", S: "acdfgG", T: "ail", U: "bcdef", V: "efkj", W: "bcefkm", X: "hjkm", Y: "hjl", Z: "adkj",
  0: "abcdefkj", 1: "bc", 2: "abdegG", 3: "abcdG", 4: "bcfgG", 5: "acdfgG", 6: "acdefgG", 7: "abc", 8: "abcdefgG", 9: "abcdfgG", "-": "gG",
}
const STROKES: Record<string, string> = {
  a: "M1.8 1H8.2", b: "M9 1.8V8.2", c: "M9 9.8V16.2", d: "M1.8 17H8.2", e: "M1 9.8V16.2", f: "M1 1.8V8.2", g: "M1.8 9H4.2", G: "M5.8 9H8.2",
  h: "M2 2.6L4.2 7.6", i: "M5 1.9V8.1", j: "M8 2.6L5.8 7.6", k: "M4.2 10.4L2 15.4", l: "M5 9.9V16.1", m: "M5.8 10.4L8 15.4",
}

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function Segments({ text, color }: { text: string; color: string }) {
  return (
    <svg aria-hidden viewBox={`-2 -1 ${text.length * 13 + 2} 20`} className="h-[1.9em] overflow-visible" style={{ color }}>
      <g fill="none" stroke="currentColor" strokeWidth="1.45" transform="skewX(-5)">
        {[...text.toUpperCase()].map((letter, i) => (
          <g key={i} transform={`translate(${i * 13 + 1} 0)`}>
            <path d={Object.values(STROKES).join("")} className="opacity-[.05]" />
            <path d={[...(GLYPHS[letter] ?? "")].map((s) => STROKES[s]).join("")} className="[filter:drop-shadow(0_0_2px_currentColor)]" />
          </g>
        ))}
      </g>
    </svg>
  )
}

/** Prints the pass on a canvas once, so it can be bent afterwards. */
function print(t: PassScannerTicket, em: number, paper: string, ink: string, accent: string, font: string) {
  const el = document.createElement("canvas")
  el.width = Math.ceil(PW * em)
  el.height = Math.ceil(PH * em)
  const c = el.getContext("2d")!
  c.scale(em, em)
  c.beginPath()
  c.roundRect(0, 0, PW, PH, 1.3)
  c.clip()
  c.fillStyle = paper
  c.fillRect(0, 0, PW, PH)
  // Fine wavy lines in two corners, as on banknotes
  c.strokeStyle = accent
  c.lineWidth = 0.035
  for (const [x, y, dir] of [[-1, 11, 1], [PW + 1, 1, -1]]) {
    for (let n = 0; n < 26; n++) {
      c.globalAlpha = 0.2
      c.beginPath()
      for (let a = 0; a <= 60; a++) {
        const k = (a / 60) * Math.PI * 2
        const r = 1.2 + n * 0.22 + Math.sin(k * 5 + n * 0.09) * (0.9 + n * 0.03) + Math.sin(k * 3 - n * 0.12) * 0.7
        const p = [x + Math.cos(k) * r * 1.25 * dir, y + Math.sin(k) * r * 0.95] as const
        if (a) c.lineTo(...p)
        else c.moveTo(...p)
      }
      c.stroke()
    }
  }
  const text = (s: string, x: number, y: number, size: number, color = ink, weight = 500, alpha = 1, gap = 0.06, align: CanvasTextAlign = "left") => {
    c.globalAlpha = alpha
    c.fillStyle = color
    c.textAlign = align
    c.font = `${weight} ${size}px ${font}`
    c.letterSpacing = `${size * gap}px`
    c.fillText(s.toUpperCase(), x, y)
  }
  const field = (label: string, value: string, x: number, y: number, size = 1.12, note = "") => {
    text(label, x, y - size * 1.12, 0.5, accent, 600, 0.9, 0.04)
    text(value, x, y, size)
    if (note) text(note, x, y + 0.95, 0.5, ink, 500, 0.55)
  }
  const globe = (x: number, y: number, r: number, square: boolean, color: string) => {
    c.globalAlpha = square ? 1 : 0.32
    if (square) {
      c.fillStyle = color
      c.fillRect(x - r, y - r * 0.8, r * 2, r * 1.6)
    }
    c.strokeStyle = square ? paper : color
    c.lineWidth = square ? 0.07 : 0.05
    c.beginPath()
    for (const k of [1, 0.55, 0.12]) c.ellipse(x, y, r * 0.8 * k, r * 0.68, 0, 0, Math.PI * 2)
    for (const k of [-0.4, 0, 0.4]) {
      c.moveTo(x - r * 0.72, y + r * k)
      c.lineTo(x + r * 0.72, y + r * k)
    }
    c.stroke()
  }
  const plane = (x: number, y: number, s: number) => {
    c.globalAlpha = 1
    c.fillStyle = accent
    c.beginPath()
    for (const [i, [a, b]] of [[-1, -0.5], [-0.75, -0.5], [-0.45, -0.12], [-0.1, -0.12], [-0.4, -1], [-0.1, -1], [0.4, -0.12], [1, 0], [0.4, 0.12], [-0.1, 1], [-0.4, 1], [-0.1, 0.12], [-0.45, 0.12], [-0.75, 0.5], [-1, 0.5], [-0.85, 0]].entries()) c[i ? "lineTo" : "moveTo"](x + a * s, y + b * s)
    c.fill()
  }
  // The stub on the right
  const sx = 36.6
  c.globalAlpha = 0.07
  c.fillStyle = accent
  c.fillRect(sx, 19.4, 9.4, PH - 19.4)
  c.globalAlpha = 0.16
  c.fillStyle = ink
  c.fillRect(sx, 0, 0.05, PH)
  c.fillRect(sx + 9.4, 0, 0.05, PH)

  globe(3.1, 2.6, 0.95, true, accent)
  text(t.airline, 4.9, 2.85, 0.72, ink, 500, 0.9, 0.22)
  field("Passenger", t.passenger, 2.2, 6.7, 1.42)
  field("Flight", t.flight, 19.8, 6.5)
  field("Date", t.date, 26.7, 6.5)
  field("From", t.from.code, 19.8, 10.6, 1.5, t.from.city)
  field("To", t.to.code, 26.7, 10.6, 1.5, t.to.city)
  c.globalAlpha = 0.1
  c.fillStyle = "#ffffff"
  c.fillRect(2, 13, 23.2, 4.3)
  c.globalAlpha = 0.12
  c.strokeStyle = ink
  c.lineWidth = 0.05
  c.strokeRect(2, 13, 23.2, 4.3)
  field("Gate", t.gate, 3, 15.9)
  field("Boarding", t.boarding, 7, 15.9)
  field("Seat", t.seat, 12.7, 15.9)
  field("Class", t.cabin, 16.8, 15.9)
  field("Seq", t.sequence, 21.4, 15.9)
  globe(31, 15.6, 2.4, false, ink)
  c.beginPath()
  c.arc(31, 15.6, 2.4, 0, Math.PI * 2)
  c.stroke()
  plane(2.8, 18.7, 0.5)
  text("The gate closes 15 minutes before departure", 4.2, 18.55, 0.46, ink, 500, 0.75)
  text("Please be on time", 4.2, 19.25, 0.46, accent, 600, 0.9)

  globe(sx + 2, 2.4, 0.62, true, accent)
  text(t.airline, sx + 3.2, 2.6, 0.5, ink, 500, 0.8, 0.12)
  field("Passenger", t.passenger, sx + 1.2, 5.9, 0.74)
  field("Flight", t.flight, sx + 1.2, 9.4, 0.62)
  field("Date", t.date, sx + 5, 9.4, 0.62)
  field("From", t.from.code, sx + 1.2, 12.8, 0.72)
  plane(sx + 4.5, 12.55, 0.42)
  field("To", t.to.code, sx + 6.3, 12.8, 0.72)
  field("Seat", t.seat, sx + 1.2, 16.2, 0.72)
  field("Class", t.cabin, sx + 6.3, 16.2, 0.72)
  c.save()
  c.translate(PW - 0.75, 12)
  c.rotate(-Math.PI / 2)
  text("Swipe this edge first", 0, 0, 0.5, ink, 500, 0.6, 0.12, "center")
  c.restore()
  c.globalAlpha = 1
  c.fillStyle = accent
  for (let n = 0; n < 6; n++) {
    c.beginPath()
    c.moveTo(0, 2 + n * 0.55)
    c.lineTo(0.55, 1.65 + n * 0.55)
    c.lineTo(0.55, 1.95 + n * 0.55)
    c.lineTo(0, 2.3 + n * 0.55)
    c.fill()
  }
  // The code: guard bars at both ends, and rows of little blocks between them
  c.fillStyle = ink
  for (const x of [1.6, 1.95, 33.4, 33.8, 34.2]) c.fillRect(x, 20.4, x === 1.6 ? 0.28 : 0.13, 1.65)
  for (let x = 0; x < 205; x++) for (let y = 0; y < 11; y++) if (hash(x * 13 + y * 7.7) > 0.5) c.fillRect(2.4 + x * 0.15, 20.4 + y * 0.15, 0.155, 0.155)
  return el
}

type Phase = "ready" | "left" | "reading" | "success" | "error"

/**
 * A boarding pass and an old card reader. Take the pass, sink it into the slot and pull it through: the
 * lamp turns amber while it reads, then green, and it says what went wrong when you are too fast.
 */
export function PassScanner({
  ticket,
  onScan,
  hint = "Swipe the boarding pass from left to right",
  doneHint = "Welcome on board",
  stampLabel = "Boarded",
  sound = false,
  bend = 1,
  bodyColor = "#cabf9f",
  paperColor = "#ebebe6",
  inkColor = "#25262c",
  accentColor = "#4b40d8",
  readyColor = "#8d9a94",
  readingColor = "#ffb31a",
  errorColor = "#ff4438",
  successColor = "#2fdc7c",
  ref,
  className,
}: PassScannerProps) {
  const reduce = useStill()
  const [phase, setPhase] = useState<Phase>("ready")
  const [word, setWord] = useState("READY")
  const [lamps, setLamps] = useState(0)
  const [stamp, setStamp] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const pass = useMemo(() => JSON.stringify(ticket), [ticket])
  const calls = useRef({ onScan, sound, seat: ticket.seat })
  useEffect(() => {
    calls.current = { onScan, sound, seat: ticket.seat }
  })
  const actions = useRef<{ grab: (x: number, y: number) => void; move: (x: number, y: number) => void; drop: () => void; swipe: (pace: "good" | "fast") => void } | null>(null)
  const drag = useRef<{ id: number } | null>(null)

  useEffect(() => {
    const el = root.current
    const body = card.current
    const view = sheet.current
    const c = view?.getContext("2d")
    if (!el || !body || !view || !c) return
    const spec: PassScannerTicket = JSON.parse(pass)
    let em = 0
    let paper: HTMLCanvasElement | null = null
    let frame = 0
    let last = 0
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
    const p = { x: 0, y: 0, r: -1, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: -1, wave: 0.35, vw: 0, lean: 0, alpha: 1, mode: "home" as "home" | "hand" | "auto" | "away" }
    const swipe = { on: false, dx: 0, from: 0, far: 0, seen: 0, done: false }
    let grip = { x: 0, y: 0 }
    let script: { at: number; keys: number[][] } | null = null
    let calm: ReturnType<typeof setTimeout> | null = null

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
    const say = (next: Phase, text: string, rest = 0) => {
      if (calm) clearTimeout(calm)
      setPhase(next)
      setWord(text)
      if (rest) {
        calm = setTimeout(() => {
          setPhase("ready")
          setWord("READY")
          setLamps(0)
        }, rest)
      }
    }
    const fail = (why: PassScannerResult, text: string) => {
      swipe.on = false
      swipe.done = true
      say("error", text, 2300)
      beep(220, 180)
      calls.current.onScan?.(why)
    }
    const win = (now: number) => {
      swipe.on = false
      swipe.done = true
      setLamps(8)
      say("success", "SUCCESS", 5200)
      later(1500, () => setWord(`SEAT ${calls.current.seat}`))
      beep(880, 1320)
      calls.current.onScan?.("ok")
      // It leaves to the right, and comes back from above with the stamp on it
      script = null
      p.mode = "away"
      p.tx = 24
      p.ty = RAIL - 5
      p.tr = 24
      p.vx = Math.max(p.vx, 46)
      later(still ? 0 : 620, () => {
        Object.assign(p, { x: 0, y: -5, r: 3, vx: 0, vy: 0, vr: 0, tx: 0, ty: 0, tr: -1, alpha: 0, wave: 1.1, mode: "home" })
        wake()
      })
      later(still ? 0 : 1180, () => p.mode === "home" && setStamp(true))
      last = now
    }

    const render = () => {
      if (!paper) return
      const [w, h] = [view.width, view.height]
      const m = ROOM * em
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, w, h)
      const slice = Math.max(2, Math.round(em / 5))
      const amp = p.wave * em * bend
      const height = (u: number) => amp * (Math.sin(u * 5.2 + 0.7) * 0.75 + Math.sin(u * 9.4 - 0.4) * 0.22)
      for (let x = 0; x < paper.width; x += slice) c.drawImage(paper, x, 0, slice + 0.6, paper.height, m + x, m + height(x / paper.width), slice + 0.6, paper.height)
      // The slope of the paper decides how much light it takes
      const light = c.createLinearGradient(m, 0, m + paper.width, 0)
      for (let i = 0; i <= 30; i++) {
        const u = i / 30
        const s = p.wave * bend * (Math.cos(u * 5.2 + 0.7) * 3.9 + Math.cos(u * 9.4 - 0.4) * 2.1)
        light.addColorStop(u, s > 0 ? `rgb(30 28 60 / ${Math.min(0.2, s * 0.045)})` : `rgb(255 255 255 / ${Math.min(0.5, -s * 0.1)})`)
      }
      c.globalCompositeOperation = "source-atop"
      c.fillStyle = light
      c.fillRect(0, 0, w, h)
      c.globalCompositeOperation = "source-over"
    }
    const fit = () => {
      const size = parseFloat(getComputedStyle(el).fontSize) * Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1))
      if (Math.abs(size - em) < 0.01) return
      em = size
      view.width = Math.ceil((PW + ROOM * 2) * em)
      view.height = Math.ceil((PH + ROOM * 2) * em)
      paper = print(spec, em, paperColor, inkColor, accentColor, "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace")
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
          const e = b[3] ? u : u * u * (3 - 2 * u)
          p.tx = a[1] + (b[1] - a[1]) * e
          p.ty = a[2] + (b[2] - a[2]) * e
        }
      }
      const held = p.mode === "hand" || p.mode === "auto"
      const over = p.tx > -PW + 2 && p.tx < PW - 2
      // Between the lips it can only slide: never deeper than the slot, and it does not turn
      const low = RAIL - DEEP
      const inside = held && over && p.ty > low + 0.9 && !(swipe.on === false && p.y < low - 6)
      const [gx, gy] = [p.tx, over ? Math.min(p.ty, RAIL) : p.ty]
      const [k, d] = held ? [780, 44] : p.mode === "away" ? [26, 7] : [120, 15]
      const before = p.vx
      p.vx += ((gx - p.x) * k - p.vx * d) * dt
      p.vy += ((gy - p.y) * k - p.vy * d) * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const turn = inside ? 0 : held ? clamp(p.vx * 0.09, -9, 9) : p.tr
      p.vr += ((turn - p.r) * (inside ? 520 : 130) - p.vr * (inside ? 40 : 15)) * dt
      p.r += p.vr * dt
      // Paper lags behind the hand, so a jerk runs through it as a wave
      const calmWave = inside ? 0.05 : held ? 0.55 : 0.3
      p.vw += ((calmWave - p.wave) * 90 - p.vw * 7 + clamp((p.vx - before) * 1.6 + p.vy * 0.5, -60, 60) * (inside ? 0.1 : 1)) * dt
      p.wave = clamp(p.wave + p.vw * dt, -1.3, 1.5)
      p.alpha += ((p.mode === "away" && p.x > 14 ? 0 : 1) - p.alpha) * (1 - Math.exp(-dt * 14))
      if (still && !held) Object.assign(p, { x: p.tx, y: p.ty, r: p.tr, vx: 0, vy: 0, vr: 0, wave: 0.3, vw: 0, alpha: 1 })

      if (held) {
        if (inside && !swipe.done) {
          if (p.x <= FROM && !swipe.on) {
            Object.assign(swipe, { on: true, from: now, far: p.x, seen: -1 })
            say("reading", "READING")
          } else if (!swipe.on && phaseNow !== "left") {
            say("left", "GO LEFT")
          }
          phaseNow = swipe.on ? "reading" : "left"
          if (swipe.on) {
            // The clock starts when it starts to move, not while it waits at the edge
            if (p.x < FROM) swipe.from = now
            swipe.far = Math.max(swipe.far, p.x)
            const share = clamp((p.x - FROM) / (TO - FROM))
            const lit = Math.floor(share * 8)
            if (lit !== swipe.seen) {
              swipe.seen = lit
              setLamps(lit)
              if (lit) beep(1500)
            }
            const time = (now - swipe.from) / 1000
            if (swipe.far - p.x > 3) fail("lifted", "ONE WAY")
            else if (p.x >= TO) {
              if (time < 0.2) fail("fast", "TOO FAST")
              else win(now)
            } else if (time > 3.2) fail("slow", "TOO SLOW")
          }
        } else if (!inside && p.ty < low + 0.4) {
          if (swipe.on) fail("lifted", "TRY AGAIN")
          else if (phaseNow === "left") say("ready", "READY")
          phaseNow = "ready"
          swipe.done = false
          setLamps(0)
        }
      }
      body.style.transform = `translate(${p.x}em, ${p.y}em) rotate(${p.r}deg)`
      body.style.opacity = `${p.alpha}`
      body.style.filter = inside ? "brightness(.9)" : ""
      render()
      const quiet = !held && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vr) + Math.abs(p.vw) < 0.02 && Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) < 0.02 && p.alpha > 0.99
      if (!quiet) wake()
      else last = 0
    }
    let phaseNow: Phase = "ready"
    function wake() {
      if (!frame) frame = requestAnimationFrame(step)
    }
    function home() {
      if (swipe.on) fail("lifted", "TRY AGAIN")
      else if (phaseNow === "left" && !swipe.done) say("ready", "READY")
      phaseNow = "ready"
      swipe.done = false
      Object.assign(p, { mode: "home", tx: 0, ty: 0, tr: -1 })
      wake()
    }
    const take = (mode: "hand" | "auto") => {
      if (p.mode === "away" || p.alpha < 0.5) return false
      p.mode = mode
      script = null
      Object.assign(swipe, { on: false, done: false })
      phaseNow = "ready"
      setStamp(false)
      setLamps(0)
      say("ready", "READY")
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
      drop() {
        if (p.mode === "hand") home()
      },
      swipe(pace) {
        if (p.mode === "hand" || !take("auto")) return
        const run = pace === "fast" ? 0.13 : still ? 0.4 : 1.15
        // Time, x, y and whether the way there is straight
        script = { at: performance.now(), keys: [[0, p.x, p.y], [0.5, -17, 1], [0.95, -15, RAIL + 1], [1.1, -14, RAIL + 1], [1.1 + run, 17, RAIL + 1, pace === "fast" ? 1 : 0], [1.25 + run, 17, RAIL + 1]] }
      },
    }
    fit()
    render()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      timers.forEach(clearTimeout)
      if (calm) clearTimeout(calm)
      void audio?.close()
      actions.current = null
    }
  }, [pass, reduce, bend, paperColor, inkColor, accentColor])

  useImperativeHandle(ref, () => ({ swipe: (pace = "good") => actions.current?.swipe(pace) }), [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || drag.current) return
    drag.current = { id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    actions.current?.grab(e.clientX, e.clientY)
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

  const light = { ready: readyColor, left: readingColor, reading: readingColor, success: successColor, error: errorColor }[phase]
  const tone = (by: number) => `color-mix(in oklab, var(--body), ${by > 0 ? "#fff" : "#1d1606"} ${Math.abs(by)}%)`
  const panel: CSSProperties = { background: `linear-gradient(${tone(9)}, ${tone(-7)})`, boxShadow: `inset 0 .12em .1em -.04em ${tone(48)}, inset 0 -.1em .14em ${tone(-28)}, 0 0 0 .07em ${tone(-38)}` }
  const line = phase === "success" ? doneHint : hint
  return (
    <div ref={root} className={cn("relative shrink-0 text-[10px] leading-none select-none", className)} style={{ width: "48.6em", height: `${PH + GAP + 19.6}em`, "--body": bodyColor } as CSSProperties}>
      {/* The far lip of the slot */}
      <div aria-hidden className="absolute inset-x-[.9em] h-[3em] rounded-t-[1.2em]" style={{ top: `${PH + GAP}em`, background: `linear-gradient(${tone(26)}, ${tone(6)} 45%, ${tone(-46)} 62%)`, boxShadow: `inset 0 .1em .1em ${tone(55)}` }} />
      <div
        ref={card}
        role="button"
        tabIndex={0}
        aria-label={`Boarding pass of ${ticket.passenger}. Press Enter to swipe it`}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => drag.current?.id === e.pointerId && actions.current?.move(e.clientX, e.clientY)}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
        className="absolute top-0 left-[.5em] cursor-grab touch-none rounded-[1.3em] outline-offset-[.6em] outline-ring will-change-transform focus-visible:outline-2 active:cursor-grabbing"
        style={{ width: `${PW}em`, height: `${PH}em`, transform: "rotate(-1deg)" }}
      >
        <canvas ref={sheet} aria-hidden className="pointer-events-none absolute [filter:drop-shadow(0_.9em_1.1em_rgb(0_0_0/.2))]" style={{ left: `${-ROOM}em`, top: `${-ROOM}em`, width: `${PW + ROOM * 2}em`, height: `${PH + ROOM * 2}em` }} />
        <AnimatePresence>
          {stamp && (
            <motion.span
              aria-hidden
              initial={reduce ? { opacity: 0, rotate: -9 } : { opacity: 0, scale: 1.9, rotate: -3 }}
              animate={{ opacity: 0.86, scale: 1, rotate: -9 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 520, damping: 24, opacity: { duration: 0.1 } }}
              className="absolute top-[7.6em] left-[6.2em] rounded-[.3em] border-[.14em] border-current px-[.5em] pt-[.36em] pb-[.3em] font-mono text-[1.9em] font-bold tracking-[.12em] uppercase mix-blend-multiply shadow-[inset_0_0_0_.09em_transparent,inset_0_0_0_.13em_currentColor]"
              style={{ color: `color-mix(in oklab, ${successColor}, #00331a 42%)` }}
            >
              {stampLabel}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {/* The reader, in front of the pass */}
      <div
        aria-hidden
        className="absolute inset-x-0 h-[14.2em] rounded-[1.1em_1.1em_1.5em_1.5em] [clip-path:inset(-3em_-6em_-6em_-6em)]"
        style={{
          top: `${PH + GAP + 1.9}em`,
          background: `linear-gradient(90deg, ${tone(-30)}, ${tone(-4)} 2.4%, ${tone(2)} 50%, ${tone(-4)} 97.6%, ${tone(-30)})`,
          boxShadow: `inset 0 .16em .12em ${tone(52)}, inset 0 -.7em .7em -.3em ${tone(-46)}, 0 1.5em 2em -.9em rgb(0 0 0/.42), 0 .3em .5em -.1em rgb(0 0 0/.3)`,
        }}
      >
        {/* Vents, with the reading lamps between them */}
        <div className="absolute inset-x-[2em] top-0 h-[2.6em] rounded-b-[.2em]" style={panel}>
          {["left-[1.7em]", "right-[1.7em]"].map((side) => (
            <span key={side} className={cn("absolute top-[.32em] h-[.86em] w-[9.8em] -skew-x-12 [mask:repeating-linear-gradient(90deg,#000_0_.22em,transparent_.22em_.86em)]", side)} style={{ background: tone(-72) }} />
          ))}
          <span className="absolute top-[.62em] left-1/2 flex -translate-x-1/2 gap-[.62em]">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="h-[.34em] w-[1.05em] rounded-full transition-[background-color,box-shadow] duration-100" style={i < lamps ? { background: light, boxShadow: `0 0 .8em ${light}` } : { background: tone(-52) }} />
            ))}
          </span>
        </div>
        <div className="absolute inset-x-[2em] top-[2.85em] h-[2.9em] rounded-[.2em]" style={panel} />
        <div className="absolute top-[6.1em] bottom-[.5em] left-[2em] w-[10.2em] rounded-[.25em]" style={panel} />
        <div className="absolute top-[6.1em] right-[2em] bottom-[.5em] w-[10.2em] rounded-[.25em]" style={panel} />
        <div className="absolute inset-x-[13.2em] top-[6.4em] bottom-[1em] grid place-items-center rounded-[.35em] bg-[linear-gradient(#141615,#090b0a)] shadow-[inset_0_0_0_.42em_#1e1f1e,inset_0_.5em_1em_#000,0_.08em_0_rgb(255_255_255/.3)]">
          <Segments text={word} color={light} />
          <span className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(115deg,rgb(255_255_255/.09),transparent_38%)]" />
        </div>
        <div className="absolute top-[10.1em] right-[5em]">
          <span className="absolute -inset-[4.6em] rounded-full transition-opacity duration-200" style={{ opacity: phase === "ready" ? 0 : 1, background: `radial-gradient(closest-side, ${light}, color-mix(in srgb, ${light} 45%, transparent) 32%, transparent)` }} />
          <span className="absolute -inset-[1em] rounded-full bg-[radial-gradient(closest-side,#0c0c0b_62%,#4b483f_68%,#171614)] shadow-[0_.08em_0_rgb(255_255_255/.4)]" />
          <span
            className="absolute -inset-[.6em] rounded-full transition-[background-color] duration-150"
            style={{ backgroundColor: phase === "ready" ? "#8f918d" : light, backgroundImage: "radial-gradient(circle at 38% 30%, rgb(255 255 255/.85), transparent 42%), radial-gradient(closest-side, transparent 60%, rgb(0 0 0/.35))" }}
          />
        </div>
      </div>
      <p className="absolute inset-x-0 bottom-0 grid h-[2em] place-items-center text-[max(1.3em,12px)] text-muted-foreground">
        <AnimatePresence initial={false}>
          <motion.span key={line} initial={{ opacity: 0, y: reduce ? 0 : "0.5em" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : "-0.5em" }} transition={{ duration: 0.2 }} className="absolute whitespace-nowrap">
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
