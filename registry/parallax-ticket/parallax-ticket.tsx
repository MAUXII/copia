"use client"

// Rebuilt from Parallax Ticket by DesignBookmark (https://designbookmark.com/motion/parallax-ticket).
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ParallaxTicketProps = {
  /** Picture on the front. */
  image: string
  /** Big text on the front. A line break in the string breaks the line. */
  title: string
  /** Small line under the title, such as date, time and place. */
  details?: string
  /** Short text at the bottom right, such as the ticket number. */
  number?: string
  /** What the QR code on the back says, up to 106 bytes. It is a real code and scans. */
  code: string
  /** Label and value pairs under the code. */
  seat?: { label: string; value: string }[]
  /** Last line on the back. */
  flipHint?: string
  /** Controlled side. Leave out to let the ticket keep it. */
  flipped?: boolean
  /** Called when a press asks for the other side. */
  onFlippedChange?: (flipped: boolean) => void
  /** Most the card leans toward the pointer, in degrees. */
  tilt?: number
  /** How far the nearest layer slides, in px. */
  depth?: number
  /** Text on the picture. */
  textColor?: string
  /** Shade behind that text. */
  shadeColor?: string
  /** Light that follows the pointer. */
  glareColor?: string
  /** Dark squares of the QR code. */
  codeColor?: string
  /** Tile behind the QR code. Keep it much lighter than `codeColor`. */
  codeBackground?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** Layers from far to near, as a share of `depth`. */
const PICTURE = 0.25
const TEXT = 0.9

/**
 * A ticket that leans toward the pointer while its layers slide by their own depth and a
 * glare follows. Press it and it flips, with a small overshoot, to a QR code and the seat.
 * Left alone, it floats.
 */
export function ParallaxTicket({
  image,
  title,
  details,
  number,
  code,
  seat = [],
  flipHint = "Tap to flip back",
  flipped: flippedProp,
  onFlippedChange,
  tilt = 14,
  depth = 12,
  textColor = "#ffffff",
  shadeColor = "#000000",
  glareColor = "#ffffff",
  codeColor = "#000000",
  codeBackground = "#ffffff",
  className,
}: ParallaxTicketProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(false)
  const flipped = flippedProp ?? own
  const qr = useMemo(() => encodeQr(code), [code])

  const ticket = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const glare = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null) // -1..1 from the centre
  const clock = useRef(0)
  const side = useRef(flipped)
  // "stiffness damping" from the reference. Hand-stepped, because the targets move every frame.
  const springs = useRef({
    rx: spring(0, 220, 18),
    ry: spring(0, 220, 18),
    flip: spring(flipped ? 180 : 0, 170, 15),
    glare: spring(0, 300, 26),
    lift: spring(1, 300, 18),
  })

  useEffect(() => {
    if (side.current === flipped) return
    side.current = flipped
    springs.current.flip.to = flipped ? 180 : 0
    springs.current.lift.v += 1.5
  }, [flipped])

  useEffect(() => {
    const up = () => {
      springs.current.lift.to = 1
    }
    addEventListener("pointerup", up)
    addEventListener("pointercancel", up)
    return () => {
      removeEventListener("pointerup", up)
      removeEventListener("pointercancel", up)
    }
  }, [])

  useAnimationFrame((_, delta) => {
    const s = springs.current
    const p = pointer.current
    const dt = Math.min(delta / 1000, 1 / 30) / 4
    for (let i = 0; i < 4; i++) {
      clock.current += dt
      if (reduce) s.rx.to = s.ry.to = 0
      else {
        s.rx.to = p ? -p.y * tilt : Math.sin(clock.current * 0.9) * 4
        s.ry.to = p ? p.x * tilt : Math.cos(clock.current * 0.7) * 7
      }
      s.glare.to = p ? 1 : 0.25
      for (const o of Object.values(s)) {
        if (reduce) {
          o.x = o.to
          o.v = 0
          continue
        }
        o.v += (o.k * (o.to - o.x) - o.c * o.v) * dt
        o.x += o.v * dt
      }
    }
    if (!ticket.current || !picture.current || !text.current || !glare.current) return
    const ox = tilt ? s.ry.x / tilt : 0
    const oy = tilt ? -s.rx.x / tilt : 0
    ticket.current.style.transform = `rotateX(${s.rx.x}deg) rotateY(${s.ry.x + s.flip.x}deg) scale(${s.lift.x})`
    picture.current.style.transform = `translate(${ox * depth * PICTURE}px, ${oy * depth * PICTURE}px)`
    text.current.style.transform = `translate(${ox * depth * TEXT}px, ${oy * depth * TEXT}px)`
    const g = glare.current.style
    g.opacity = String(clamp(s.glare.x, 0, 1))
    g.setProperty("--gx", `${p ? (p.x + 1) * 50 : 50 + ox * 30}%`)
    g.setProperty("--gy", `${p ? (p.y + 1) * 50 : 30 + oy * 30}%`)
  })

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    pointer.current = {
      x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
      y: clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1),
    }
  }
  const flip = () => {
    if (flippedProp === undefined) setOwn(!flipped)
    onFlippedChange?.(!flipped)
  }

  const face = "absolute inset-0 overflow-hidden rounded-[28px] bg-muted backface-hidden"

  return (
    <div
      className={cn("relative h-[356px] w-[264px] text-foreground [perspective:900px]", className)}
      onPointerMove={move}
      onPointerLeave={() => {
        pointer.current = null
      }}
      onPointerDown={() => {
        springs.current.lift.to = 0.97
      }}
    >
      <div
        ref={ticket}
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={[title.replace(/\s+/g, " "), details, number, "press to flip"].filter(Boolean).join(", ")}
        onClick={flip}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return
          e.preventDefault()
          if (!e.repeat) flip()
        }}
        className="relative size-full cursor-pointer rounded-[28px] transform-3d select-none will-change-transform [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/80"
      >
        <div className={face} style={{ color: textColor }}>
          <div
            ref={picture}
            className="pointer-events-none absolute -inset-5 bg-cover bg-center will-change-transform"
            style={{ backgroundImage: `url("${image}")` }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(180deg, transparent 45%, color-mix(in srgb, ${shadeColor} 50%, transparent))` }}
          />
          <div ref={text} className="pointer-events-none absolute inset-0 will-change-transform">
            <div className="absolute right-6 bottom-[62px] left-6 text-[44px] leading-[.95] font-semibold tracking-[-0.04em] whitespace-pre-line">
              {title}
            </div>
            <div className="absolute inset-x-6 bottom-[26px] flex items-center justify-between gap-3 text-[13px]">
              <span className="opacity-75">{details}</span>
              <b className="font-medium whitespace-nowrap tabular-nums">{number}</b>
            </div>
          </div>
          <div
            ref={glare}
            className="pointer-events-none absolute inset-0 opacity-0 mix-blend-screen"
            style={{
              background: `radial-gradient(240px circle at var(--gx, 50%) var(--gy, 30%), color-mix(in srgb, ${glareColor} 22%, transparent), transparent 60%)`,
            }}
          />
        </div>

        <div className={cn(face, "flex [transform:rotateY(180deg)] flex-col items-center justify-center gap-4 p-6")}>
          <div className="size-[168px] rounded-[18px] p-3" style={{ background: codeBackground }}>
            {qr && (
              <svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" className="block size-full">
                <path d={qr.path} fill={codeColor} />
              </svg>
            )}
          </div>
          {seat.length > 0 && (
            <div className="flex gap-[22px] text-center">
              {seat.map((s) => (
                <div key={s.label} className="text-[11px] text-muted-foreground">
                  {s.label}
                  <b className="mt-0.5 block text-base font-semibold text-foreground">{s.value}</b>
                </div>
              ))}
            </div>
          )}
          <span className="text-xs text-muted-foreground">{flipHint}</span>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {flipped ? seat.map((s) => `${s.label} ${s.value}`).join(", ") : ""}
      </span>
    </div>
  )
}

/** Data and error-correction codewords of QR versions 1 to 5 at level L (one block each). */
const QR_VERSIONS = [
  [19, 7],
  [34, 10],
  [55, 15],
  [80, 20],
  [108, 26],
]

/** Encodes text as a QR code (byte mode, level L, mask 0) and draws it as one SVG path. */
function encodeQr(text: string): { size: number; path: string } | null {
  const bytes = [...new TextEncoder().encode(text)]
  const version = QR_VERSIONS.findIndex(([data]) => bytes.length <= data - 2)
  if (version < 0) return null
  const [dataLength, eccLength] = QR_VERSIONS[version]

  // Mode 0100 and an 8-bit length shift every byte by a nibble; the terminator fills the last one.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0]
  const words: number[] = []
  for (let i = 0; i < nibbles.length; i += 2) words.push((nibbles[i] << 4) | nibbles[i + 1])
  for (let pad = 0xec; words.length < dataLength; pad ^= 0xec ^ 0x11) words.push(pad)

  // Reed-Solomon over GF(256).
  const times = (a: number, b: number) => {
    let out = 0
    for (let i = 7; i >= 0; i--) {
      out = (out << 1) ^ ((out >> 7) * 0x11d)
      if ((b >> i) & 1) out ^= a
    }
    return out
  }
  const generator: number[] = [...Array(eccLength - 1).fill(0), 1]
  for (let i = 0, root = 1; i < eccLength; i++, root = times(root, 2)) {
    for (let j = 0; j < eccLength; j++) generator[j] = times(generator[j], root) ^ (generator[j + 1] ?? 0)
  }
  let ecc: number[] = Array(eccLength).fill(0)
  for (const word of words) {
    const factor = word ^ ecc[0]
    ecc = [...ecc.slice(1), 0].map((e, i) => e ^ times(generator[i], factor))
  }
  words.push(...ecc)

  const size = 21 + version * 4
  const grid: (boolean | undefined)[][] = Array.from({ length: size }, () => Array(size).fill(undefined))
  const set = (x: number, y: number, dark: boolean) => {
    if (grid[y]?.[x] !== undefined || x < 0 || y < 0 || x >= size || y >= size) return
    grid[y][x] = dark
  }
  // Finders with their white border, then the alignment square, then timing.
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let y = -4; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        const ring = Math.max(Math.abs(x), Math.abs(y))
        set(cx + x, cy + y, ring !== 2 && ring !== 4)
      }
    }
  }
  if (version > 0) {
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) set(size - 7 + x, size - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1)
    }
  }
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  // Format: level L, mask 0, written twice, plus the one module that is always dark.
  const format = (i: number) => ((0x77c4 >> i) & 1) === 1
  for (let i = 0; i < 15; i++) {
    if (i < 8) set(8, i < 6 ? i : i + 1, format(i))
    else set(i === 8 ? 7 : 14 - i, 8, format(i))
    if (i < 8) set(size - 1 - i, 8, format(i))
    else set(8, size - 15 + i, format(i))
  }
  set(8, size - 8, true)

  // Data runs in two-column zigzags from the bottom right.
  let bit = 0
  let up = true
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++) {
      const y = up ? size - 1 - i : i
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== undefined) continue
        const on = (((words[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1) === 1
        grid[y][x] = on !== ((x + y) % 2 === 0)
        bit++
      }
    }
    up = !up
  }

  const path = grid.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("")
  return { size, path }
}
