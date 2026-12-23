"use client"

// Rebuilt from the pixel cat stretch slider by Daniil Ch. (https://x.com/daniildesigns/status/2125250576258883827).
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type CatSliderProps = {
  /** Controlled value, 0 to 100. */
  value?: number
  /** Starting value when uncontrolled. */
  defaultValue?: number
  /** Called with every new value. */
  onValueChange?: (value: number) => void
  /** What the minus and plus keys and the arrow keys add. */
  step?: number
  /** Words on the screen from a curled up cat to a long one, spread evenly over the range. A to Z, digits, `!?-.` */
  labels?: string[]
  /** Banner at 100. Up to 14 characters. */
  fullLabel?: string
  /** Name printed on the case. */
  name?: string
  /** Accessible name of the slider. */
  label?: string
  /** Starting position of the sound switch. */
  defaultSound?: boolean
  /** The plastic of the case and its keys. */
  caseColor?: string
  /** Glass of the screen. */
  screenColor?: string
  /** Lit dots. */
  dotColor?: string
  /** The marker on the screen, the line on the thumb and the switch. */
  accentColor?: string
  className?: string
}

/** Ink for the print on the case: dark on light plastic, light on dark. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return "#000000"
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 110 ? "#000000" : "#ffffff"
}

const FOLLOW = { type: "spring", stiffness: 260, damping: 26, restDelta: 0.02, restSpeed: 0.2 } as const
const COLS = 96
const ROWS = 48
const CELL = 4.4
const OFF = 0
const DIM = 1
const LIT = 2
const ACCENT = 3
const FLOOR = 41 // last row the cat stands on
const X0 = 70 // centre of the thumb at 0 and at 100
const X1 = 413
const HEARTS = 1400
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// 5x7 letters, one byte per column, lowest bit on top.
const FONT: Record<string, string> = {
  A: "7e1111117e", B: "7f49494936", C: "3e41414122", D: "7f4141221c", E: "7f49494941", F: "7f09090901", G: "3e4149497a",
  H: "7f0808087f", I: "00417f4100", J: "2040413f01", K: "7f08142241", L: "7f40404040", M: "7f020c027f", N: "7f0408107f",
  O: "3e4141413e", P: "7f09090906", Q: "3e4151215e", R: "7f09192946", S: "4649494931", T: "01017f0101", U: "3f4040403f",
  V: "1f2040201f", W: "3f4038403f", X: "6314081463", Y: "0708700807", Z: "6151494543", "0": "3e5149453e", "1": "00427f4000",
  "2": "4261514946", "3": "2141454b31", "4": "1814127f10", "5": "2745454539", "6": "3c4a494930", "7": "0171090503",
  "8": "3649494936", "9": "064949291e", "!": "00005f0000", "?": "0201510906", "%": "2313086462", "-": "0808080808", ".": "0060600000",
}

type Grid = Uint8Array
const put = (g: Grid, x: number, y: number, v: number) => {
  const c = Math.round(x)
  const r = Math.round(y)
  if (c >= 0 && c < COLS && r >= 0 && r < ROWS) g[r * COLS + c] = v
}

function write(g: Grid, text: string, x: number, y: number, v: number, size = 1) {
  ;[...text.toUpperCase()].forEach((char, i) => {
    const glyph = FONT[char]
    if (!glyph) return
    for (let c = 0; c < 5; c++) {
      const bits = parseInt(glyph.slice(c * 2, c * 2 + 2), 16)
      for (let r = 0; r < 7; r++)
        if (bits & (1 << r))
          for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) put(g, x + (i * 6 + c) * size + a, y + r * size + b, v)
    }
  })
}

const STOPS = [0, 0.3, 0.5, 0.7, 1]
/** Reads a pose: five numbers for the five stops of the stretch, eased between them. */
const pose = (p: number, ...at: number[]) => {
  let i = 0
  while (i < 3 && p > STOPS[i + 1]) i++
  const u = clamp((p - STOPS[i]) / (STOPS[i + 1] - STOPS[i]), 0, 1)
  return at[i] + (at[i + 1] - at[i]) * u
}

type Eyes = "open" | "squint" | "shut" | "happy"

/** Draws the cat at a stretch of 0 (curled up) to 1 (full length). Returns the column of its front paws. */
function drawCat(g: Grid, p: number, wag: number, eyes: Eyes) {
  const fill = (x: number, from: number, to: number) => {
    for (let y = Math.round(from); y <= Math.round(to); y++) put(g, x, y, LIT)
  }
  const tip = Math.round(34 + 58 * p)
  const rump = Math.round(pose(p, 17, 14, 12, 13, 17))
  const rumpTop = pose(p, 34, 31, 30, 28.5, 27)
  const headRight = tip - Math.round(pose(p, 0, 1, 4, 8, 10))
  const head = headRight - 10 // first column of the 11 wide head
  const headTop = Math.round(pose(p, 27, 28, 29, 30.6, 32))
  const neck = pose(p, 29, 32, 33, 35, 37)
  const ramp = pose(p, 8, 5, 5, 4, 1.5)
  const drop = pose(p, 7, 5, 4, 3, 0)
  const lift = pose(p, 0, 0.15, 0.6, 0.9, 1) // daylight under the belly

  // Tail: a bent brush stroke that swings from the floor to upright.
  const q = (v: number[]) => pose(p, ...v)
  const base = [rump + pose(p, 2, 2, 2, 2, 1.5), q([40, 38, 33, 31, 29])]
  const bend = [q([12, 9, 8, 9, 18.2]), q([40, 40, 36, 31, 23])]
  const end = [q([5, 4, 4, 7, 18.5]) + wag * p, q([40, 38.5, 31, 22.5, 16.5]) - Math.max(0, wag) * (1 - p) * 2.5]
  for (let i = 0; i <= 48; i++) {
    const u = i / 48
    const a = (1 - u) * (1 - u)
    const b = 2 * u * (1 - u)
    const x = a * base[0] + b * bend[0] + u * u * end[0]
    const y = a * base[1] + b * bend[1] + u * u * end[1]
    const wide = u < 0.96
    put(g, x, y, LIT)
    if (!wide) continue
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (y + dy <= FLOOR) put(g, x + dx, y + dy, LIT)
  }

  // Back and belly.
  for (let x = rump; x <= head + 6; x++) {
    const d = x - rump
    const u = clamp(d / Math.max(1, head - rump), 0, 1)
    const round = d < ramp ? drop * Math.pow(1 - d / ramp, 1.6) : 0
    const top = rumpTop + (neck - rumpTop) * u + round
    const thigh = d < 5 ? 8 - 1.7 * d : 0
    const belly = d > 9 ? 4.6 * clamp(1 - (u - 0.2) / 0.42, 0, 1) : 0
    fill(x, top, FLOOR - lift * (d < 5 ? thigh : belly))
  }
  // Hind leg and foot.
  for (let d = 4; d <= 9; d++) fill(rump + d, 34, FLOOR - (d > 7 ? lift * 2.4 : 0))
  if (lift > 0.3) for (let d = 3; d <= 9; d++) fill(rump + d, FLOOR - (d > 6 || d < 4 ? 0 : 1), FLOOR)

  // Front legs reach past the head.
  const reach = tip - headRight
  for (let x = head; x <= tip; x++) fill(x, FLOOR - (reach > 2 ? 1 : 2), FLOOR - (x === tip && reach < 3 ? 1 : 0))
  if (reach > 3) for (let x = head; x <= tip - 2; x++) fill(x, FLOOR - 4, FLOOR - 3)

  // Head with two ears.
  for (let i = 0; i <= 10; i++) {
    const edge = Math.min(i, 10 - i)
    fill(head + i, headTop - Math.max(0, 3 - edge), Math.min(FLOOR, headTop + (reach > 3 ? 7 : 14)))
  }
  const eyeL = head + Math.round(pose(p, 5, 5, 4, 3, 3))
  const eyeR = eyeL + (eyes === "happy" ? 4 : 3)
  const eyeY = headTop + (p > 0.85 ? 3 : 4)
  for (const x of [eyeL, eyeR]) {
    if (eyes === "happy") {
      put(g, x, eyeY + 1, OFF)
      put(g, x + 1, eyeY, OFF)
      put(g, x + 2, eyeY + 1, OFF)
      continue
    }
    if (eyes === "shut") continue
    for (let dx = 0; dx < 2; dx++) for (let dy = eyes === "open" ? 0 : 1; dy < 2; dy++) put(g, x + dx, eyeY + dy, OFF)
  }
  return tip
}

const HEART = ["01010", "11111", "11111", "01110", "00100"]
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

type Scene = { value: number; word: string; banner: string; time: number; petted: number }

function drawScreen(g: Grid, { value, word, banner, time, petted }: Scene) {
  g.fill(OFF)
  const p = clamp(value / 100, 0, 1)
  const full = value > 99.4
  const marker = Math.round(36 + 58 * p)

  if (full) {
    // The banner flips between solid and outline.
    const solid = Math.floor(time / 420) % 2 === 0
    if (solid) for (let y = 4; y <= 14; y++) for (let x = 3; x <= 93; x++) put(g, x, y, LIT)
    write(g, banner, Math.round(48.5 - (banner.length * 6 - 1) / 2), 6, solid ? OFF : LIT)
    for (let i = 0; i < 3; i++) {
      const n = Math.floor(time / 700 + i / 3) * 7 + i * 31
      const x = Math.round(26 + (i + noise(n)) * 21) // one in each third of the sky
      const y = Math.round(18 + noise(n + 5) * (x > 68 ? 7 : 5))
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(g, x + a, y + b, LIT)
    }
  } else {
    const w = word.length * 6 + 3
    for (let y = 4; y <= 14; y++) for (let x = 3; x < 3 + w; x++) put(g, x, y, LIT)
    write(g, word, 5, 6, OFF)
    const digits = String(Math.round(value))
    write(g, digits, 86 - digits.length * 12, 3, LIT, 2)
    write(g, "%", 87, 10, LIT)
  }

  for (let x = 3; x <= 93; x += 2) put(g, x, 43, x < marker ? LIT : DIM)
  for (const q of [0.25, 0.5, 0.75]) put(g, 2 * Math.round((36 + 58 * q - 1) / 2) + 1, 44, 36 + 58 * q < marker ? LIT : DIM)

  const pet = petted < HEARTS
  const blink = time % 3700 < 130
  const eyes: Eyes = full || pet ? "happy" : blink ? "shut" : p < 0.3 ? "open" : "squint"
  const wag = Math.sin(time / (pet ? 130 : 520))
  const paws = drawCat(g, p, wag, eyes)

  for (let y = 23; y <= 44; y++) put(g, marker, y, ACCENT)

  if (pet) {
    const head = paws - Math.round(pose(p, 0, 1, 4, 8, 10)) - 5
    const rise = petted / HEARTS
    for (const [dx, late] of [[-6, 0], [3, 0.25]]) {
      const u = (rise - late) / (1 - late)
      if (u < 0 || u > 0.92) continue
      HEART.forEach((row, r) => [...row].forEach((on, c) => on === "1" && put(g, head + dx + c, 21 - Math.round(u * 6) + r, ACCENT)))
    }
  }
}

/** Ticks and a small chirp, made on the spot. */
function beep(context: AudioContext, from: number, to: number, seconds: number, volume: number) {
  const osc = context.createOscillator()
  const gain = context.createGain()
  const now = context.currentTime
  osc.type = "square"
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + seconds)
  gain.gain.setValueAtTime(volume, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds)
  osc.connect(gain).connect(context.destination)
  osc.start(now)
  osc.stop(now + seconds)
}

const KEY =
  "absolute grid place-items-center rounded-[9px] bg-(--cat-key) bg-[linear-gradient(180deg,rgb(255_255_255/.9),rgb(255_255_255/.25))] shadow-[0_0_0_.5px_rgb(0_0_0/.08),0_1px_0_rgb(255_255_255/.9)_inset,0_-1.5px_1px_rgb(0_0_0/.08)_inset,0_2px_3px_rgb(0_0_0/.16),0_7px_12px_-3px_rgb(0_0_0/.3)]"
const RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cat-accent)"

/**
 * A slider on a small device with a dot-matrix screen. A pixel cat lies curled up at 0,
 * stretches as far as the thumb goes, and holds a full length stretch at 100.
 */
export function CatSlider({
  value,
  defaultValue = 0,
  onValueChange,
  step = 5,
  labels = ["SNUG", "YAWN", "REACH", "NOODLE", "LIMO"],
  fullLabel = "ALL OF THE CAT",
  name = "MEW-1",
  label = "Cat length",
  defaultSound = false,
  caseColor = "#e4e4e7",
  screenColor = "#0d0e10",
  dotColor = "#f1f0ea",
  accentColor = "#f0603a",
  className,
}: CatSliderProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultValue)
  const [sound, setSound] = useState(defaultSound)
  const [held, setHeld] = useState(false)
  const target = clamp(Math.round(value ?? own), 0, 100)
  const shown = useMotionValue(target)
  const canvas = useRef<HTMLCanvasElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  const grab = useRef<{ id: number; offset: number } | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const petAt = useRef(-Infinity)
  // The word follows where you are going, a beat ahead of the cat.
  const word = labels[Math.min(labels.length - 1, Math.floor((target / 100) * labels.length))] ?? ""
  const scene = useRef({ word, banner: fullLabel })

  useEffect(() => {
    scene.current = { word, banner: fullLabel.slice(0, 14) }
  }, [word, fullLabel])

  useEffect(() => {
    const run = animate(shown, target, reduce ? { duration: 0 } : FOLLOW)
    return () => run.stop()
  }, [shown, target, reduce])

  useEffect(() => () => void audio.current?.close(), [])

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!el || !ctx) return
    const scale = Math.min(3, Math.max(2, devicePixelRatio || 1) * 1.5)
    el.width = Math.round(COLS * CELL * scale)
    el.height = Math.round(ROWS * CELL * scale)
    const size = CELL * scale
    const gap = Math.max(1, size * 0.16)
    const grid = new Uint8Array(COLS * ROWS)
    const before = new Uint8Array(COLS * ROWS).fill(255)
    const paint = [`color-mix(in srgb, ${dotColor} 5%, ${screenColor})`, `color-mix(in srgb, ${dotColor} 38%, ${screenColor})`, dotColor, accentColor]
    let frame = 0
    let seen = true
    const draw = (now: number) => {
      drawScreen(grid, {
        value: shown.get(),
        word: scene.current.word,
        banner: scene.current.banner,
        time: reduce ? 2000 : now,
        petted: now - petAt.current,
      })
      // Only dots that changed are drawn again.
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] === before[i]) continue
        before[i] = grid[i]
        const x = (i % COLS) * size
        const y = Math.floor(i / COLS) * size
        ctx.clearRect(x, y, size, size)
        ctx.fillStyle = paint[grid[i]]
        ctx.fillRect(x + gap / 2, y + gap / 2, size - gap, size - gap)
      }
      if (seen) frame = requestAnimationFrame(draw)
    }
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      seen = entry.isIntersecting
      if (seen) frame = requestAnimationFrame(draw)
    })
    view.observe(el)
    return () => {
      seen = false
      cancelAnimationFrame(frame)
      view.disconnect()
    }
  }, [shown, reduce, dotColor, screenColor, accentColor])

  const play = (from: number, to: number, seconds: number, volume = 0.025) => {
    if (!sound) return
    audio.current ??= new AudioContext()
    void audio.current.resume()
    beep(audio.current, from, to, seconds, volume)
  }

  const go = (next: number) => {
    const to = clamp(Math.round(next), 0, 100)
    if (to === target) return
    if (value === undefined) setOwn(to)
    onValueChange?.(to)
    if (to === 100) play(520, 1250, 0.28)
    else if (Math.floor(to / 4) !== Math.floor(target / 4)) play(240 + to * 5, 230 + to * 5, 0.025)
  }

  const at = (event: PointerEvent) => {
    const r = rail.current!.getBoundingClientRect()
    return ((event.clientX - r.left) / r.width) * 100
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || grab.current) return
    const onThumb = thumb.current?.contains(event.target as Element)
    grab.current = { id: event.pointerId, offset: onThumb ? at(event) - target : 0 }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // A scripted event has no live pointer to capture.
    }
    event.preventDefault()
    thumb.current?.focus({ preventScroll: true })
    setHeld(true)
    if (!onThumb) go(at(event))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.id === event.pointerId) go(at(event) - grab.current.offset)
  }
  const drop = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.id !== event.pointerId) return
    grab.current = null
    setHeld(false)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: target + step,
      ArrowUp: target + step,
      ArrowLeft: target - step,
      ArrowDown: target - step,
      PageUp: target + 20,
      PageDown: target - 20,
      Home: 0,
      End: 100,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    go(moves[event.key])
  }

  // The device turns to follow the cat.
  const rotateY = useTransform(shown, [0, 100], reduce ? [0, 0] : [-13, 3])
  const rotateX = useTransform(shown, [0, 100], reduce ? [0, 0] : [5, 1.5])
  const thumbX = useTransform(shown, (v) => X0 + (X1 - X0) * (v / 100))
  const glare = useTransform(shown, [0, 100], [-260, 40])

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("relative h-[346px] w-[480px] select-none [perspective:1100px]", className)}
      style={{ "--cat-key": caseColor, "--cat-accent": accentColor, "--cat-ink": inkOn(caseColor) } as CSSProperties}
    >
      <motion.div
        className="absolute inset-0 rounded-[24px] shadow-[0_1px_0_rgb(255_255_255/.95)_inset,0_-2px_2px_rgb(0_0_0/.12)_inset,0_0_0_.5px_rgb(0_0_0/.12),0_2px_4px_rgb(0_0_0/.14),0_26px_44px_-14px_rgb(0_0_0/.42)]"
        style={{
          rotateX,
          rotateY,
          backgroundColor: caseColor,
          backgroundImage: "linear-gradient(176deg, rgb(255 255 255 / .62), rgb(255 255 255 / .12) 55%, rgb(0 0 0 / .07))",
        }}
      >
        <span aria-hidden className="absolute top-[17px] left-7 font-mono text-[12px] leading-4 tracking-[.08em] text-(--cat-ink)/75">
          {name}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={sound}
          aria-label="Sound"
          onClick={() => setSound((on) => !on)}
          className={cn("absolute top-3 left-[316px] flex h-6 cursor-pointer items-center gap-1.5 rounded-md px-1", RING)}
        >
          <span aria-hidden className="font-mono text-[9px] tracking-[.08em] text-(--cat-ink)/60">
            SND
          </span>
          <span aria-hidden className="relative h-[13px] w-[26px] rounded-full bg-neutral-900 shadow-[0_1px_2px_rgb(0_0_0/.7)_inset,0_.5px_0_rgb(255_255_255/.9)]">
            <span
              className={cn(
                "absolute top-0 left-0 size-[13px] rounded-full shadow-[0_1px_1px_rgb(255_255_255/.45)_inset,0_1px_3px_rgb(0_0_0/.5)] transition-[translate,background-color] duration-200 motion-reduce:transition-none",
                sound ? "translate-x-[13px]" : "bg-neutral-400",
              )}
              style={sound ? { backgroundColor: accentColor } : undefined}
            />
          </span>
        </button>
        <span
          aria-hidden
          className="absolute top-[15px] left-[393px] h-[18px] w-[66px] bg-[radial-gradient(circle_at_center,rgb(0_0_0/.82)_1.25px,transparent_1.7px)] bg-[length:5.5px_6px]"
        />

        {/* The screen sits in a recess: dark rim, light lower edge. Press the cat to pet it. */}
        <div
          onClick={() => {
            petAt.current = performance.now()
            play(90, 70, 0.3, 0.02)
          }}
          className="absolute top-[45px] left-5 h-[221px] w-[440px] cursor-pointer overflow-hidden rounded-[11px] shadow-[0_0_0_1.5px_rgb(0_0_0/.55),0_1.5px_0_1.5px_rgb(255_255_255/.85)]"
          style={{ backgroundColor: screenColor }}
        >
          <canvas ref={canvas} aria-hidden className="absolute top-[5px] left-[9px]" style={{ width: COLS * CELL, height: ROWS * CELL }} />
          <motion.span
            aria-hidden
            className="absolute -inset-y-4 left-0 w-[640px] bg-[linear-gradient(115deg,transparent_38%,rgb(255_255_255/.1)_38.3%,rgb(255_255_255/.03)_70%,transparent)]"
            style={{ x: glare }}
          />
          <span aria-hidden className="absolute inset-0 rounded-[11px] shadow-[0_0_10px_3px_rgb(0_0_0/.75)_inset]" />
        </div>

        {(["Shorter", "Longer"] as const).map((text, i) => (
          <button
            key={text}
            type="button"
            aria-label={text}
            aria-disabled={i ? target === 100 : target === 0}
            onClick={() => go(target + (i ? step : -step))}
            className={cn(
              KEY,
              RING,
              "top-[279px] size-[35px] cursor-pointer transition-[translate,scale] duration-100 active:translate-y-px active:scale-[.97]",
              i ? "left-[432px]" : "left-[13px]",
            )}
          >
            <span aria-hidden className="h-[1.5px] w-[9px] rounded-full bg-black/80" />
            {i === 1 && <span aria-hidden className="absolute h-[9px] w-[1.5px] rounded-full bg-black/80" />}
          </button>
        ))}

        <div
          className="absolute top-[276px] right-[54px] left-[54px] h-[41px] cursor-pointer touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          <span
            aria-hidden
            className="absolute inset-x-1 top-[17px] h-[7px] rounded-full bg-neutral-900 shadow-[0_1px_2px_rgb(0_0_0/.9)_inset,0_1px_0_rgb(255_255_255/.9)]"
          />
          <div ref={rail} aria-hidden className="absolute inset-y-0" style={{ left: X0 - 54, width: X1 - X0 }} />
        </div>
        <motion.div
          ref={thumb}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={target}
          aria-valuetext={`${target}%, ${(target === 100 ? fullLabel : word).toLowerCase()}`}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={drop}
          onPointerCancel={drop}
          className={cn(KEY, RING, "top-[278px] left-[-13px] h-[37px] w-[26px] touch-none rounded-[8px]", held ? "cursor-grabbing" : "cursor-grab")}
          style={{ x: thumbX }}
        >
          <span aria-hidden className="h-[23px] w-[2.5px] rounded-full" style={{ backgroundColor: accentColor }} />
        </motion.div>

        <div aria-hidden className="absolute top-[320px] h-4 font-mono text-[9px] leading-none text-(--cat-ink)/60" style={{ left: X0, width: X1 - X0 }}>
          {Array.from({ length: 21 }, (_, i) => (
            <span key={i} className="absolute top-0 h-[3px] w-px bg-(--cat-ink)/35" style={{ left: `${i * 5}%` }}>
              {i % 5 === 0 && <span className="absolute top-[6px] -translate-x-1/2">{i * 5}</span>}
            </span>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
