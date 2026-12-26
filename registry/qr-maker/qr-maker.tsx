"use client"

import { AnimatePresence, motion } from "motion/react"
import { Ban, Check, Download } from "lucide-react"
import { type ReactNode, useId, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type QrDots = "squares" | "dots" | "lines"
export type QrEyes = "square" | "soft" | "round"
export type QrLook = { color: string; dots: QrDots; eyes: QrEyes; center: string | null }
export type QrCenter = { id: string; label: string; icon: ReactNode }

export type QrMakerProps = {
  /** What the code opens. Up to 119 letters. */
  value: string
  /** Pictures for the middle: SVG icons drawn in a 24 by 24 box. They take the colour of the code. */
  centers?: QrCenter[]
  /** Controlled look. Leave it out and the piece keeps its own. */
  look?: QrLook
  defaultLook?: QrLook
  onLookChange?: (look: QrLook) => void
  /** Swatches to choose from. */
  colors?: string[]
  /** Paper behind the code. Phones read dark on light best. */
  paper?: string
  /** Gets the finished SVG. Without it, Save downloads the file. */
  onSave?: (svg: string) => void
  className?: string
}

/* --- The code itself: byte mode, highest error correction, so the middle can hold a picture. --- */

const ECC = [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28]
const BLOCKS = [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8]

const mul = (x: number, y: number) => {
  let z = 0
  for (let i = 7; i >= 0; i--) z = ((z << 1) ^ ((z >>> 7) * 0x11d)) ^ (((y >>> i) & 1) * x)
  return z
}

function rawBits(v: number) {
  let bits = (16 * v + 128) * v + 64
  if (v > 1) {
    const n = Math.floor(v / 7) + 2
    bits -= (25 * n - 10) * n - 55
    if (v > 6) bits -= 36
  }
  return bits
}

/** Rows of true and false, dark first. */
function encode(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)]
  let v = 1
  const room = (n: number) => Math.floor(rawBits(n) / 8) - ECC[n] * BLOCKS[n]
  while (v < 10 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > room(v) * 8) v++
  const max = room(v)
  const bits: number[] = []
  const put = (n: number, size: number) => {
    for (let i = size - 1; i >= 0; i--) bits.push((n >>> i) & 1)
  }
  const fits = bytes.slice(0, max - (v < 10 ? 2 : 3))
  put(4, 4)
  put(fits.length, v < 10 ? 8 : 16)
  fits.forEach((b) => put(b, 8))
  put(0, Math.min(4, max * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  for (let pad = 0xec; bits.length < max * 8; pad ^= 0xec ^ 0x11) put(pad, 8)
  const data = Array.from({ length: max }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => (n << 1) | b, 0))

  // Error correction, block by block, then woven together.
  const degree = ECC[v]
  const divisor = Array.from({ length: degree }, (_, i) => +(i === degree - 1))
  for (let i = 0, root = 1; i < degree; i++, root = mul(root, 2))
    for (let j = 0; j < degree; j++) divisor[j] = mul(divisor[j], root) ^ (divisor[j + 1] ?? 0)
  const all = Math.floor(rawBits(v) / 8)
  const short = BLOCKS[v] - (all % BLOCKS[v])
  const length = Math.floor(all / BLOCKS[v])
  let from = 0
  const blocks = Array.from({ length: BLOCKS[v] }, (_, i) => {
    const part = data.slice(from, (from += length - degree + (i < short ? 0 : 1)))
    const rest: number[] = divisor.map(() => 0)
    for (const b of part) {
      const f = b ^ rest.shift()!
      rest.push(0)
      divisor.forEach((c, k) => (rest[k] ^= mul(c, f)))
    }
    return [...part, ...(i < short ? [0] : []), ...rest]
  })
  const words: number[] = []
  blocks[0].forEach((_, i) => blocks.forEach((block, j) => (i !== length - degree || j >= short) && words.push(block[i])))

  const size = v * 4 + 17
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const fixed = grid.map((row) => row.slice())
  const set = (x: number, y: number, on: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    grid[y][x] = on
    fixed[y][x] = true
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy))
        set(cx + dx, cy + dy, d !== 2 && d !== 4)
      }
  if (v > 1) {
    const n = Math.floor(v / 7) + 2
    const step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2
    const spots = [6, ...Array.from({ length: n - 1 }, (_, i) => size - 7 - (n - 2 - i) * step)]
    spots.forEach((x, i) =>
      spots.forEach((y, j) => {
        if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) return
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      }),
    )
  }
  const format = (mask: number) => {
    const head = (2 << 3) | mask
    let rest = head
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537)
    const code = ((head << 10) | rest) ^ 0x5412
    const bit = (i: number) => ((code >>> i) & 1) === 1
    for (let i = 0; i < 6; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0)
  if (v > 6) {
    let rest = v
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25)
    const code = (v << 12) | rest
    for (let i = 0; i < 18; i++) {
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)]
      set(a, b, ((code >>> i) & 1) === 1)
      set(b, a, ((code >>> i) & 1) === 1)
    }
  }
  let k = 0
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++)
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - i : i
        if (fixed[y][x] || k >= words.length * 8) continue
        grid[y][x] = ((words[k >>> 3] >>> (7 - (k & 7))) & 1) === 1
        k++
      }
  }
  const masks = [
    (x: number, y: number) => (x + y) % 2,
    (_: number, y: number) => y % 2,
    (x: number) => x % 3,
    (x: number, y: number) => (x + y) % 3,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3),
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2,
    (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2,
  ]
  // The calmest pattern wins: few long runs, few solid squares.
  const plain = grid.map((row) => row.slice())
  let best = { cost: Infinity, rows: plain }
  masks.forEach((mask, m) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x]) grid[y][x] = plain[y][x] !== (mask(x, y) === 0)
    format(m)
    let cost = 0
    for (let a = 0; a < size; a++)
      for (const at of [(b: number) => grid[a][b], (b: number) => grid[b][a]])
        for (let b = 1, run = 1; b < size; b++) {
          run = at(b) === at(b - 1) ? run + 1 : 1
          if (run === 5) cost += 3
          else if (run > 5) cost++
        }
    for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) cost += 3
    if (cost < best.cost) best = { cost, rows: grid.map((row) => row.slice()) }
  })
  return best.rows
}

/* --- The maker. --- */

const RING: Record<QrEyes, [number, number]> = { square: [0.4, 0.15], soft: [2, 0.95], round: [3, 1.5] }
const LOOK: QrLook = { color: "#111111", dots: "squares", eyes: "square", center: null }
const TABS = ["Colour", "Dots", "Eyes", "Centre"] as const

/** A QR code that you dress up. Each change runs through it as a ripple, and it still scans. */
export function QrMaker({ value, centers = [], look, defaultLook = LOOK, onLookChange, colors = ["#111111", "#ff3b30", "#0a66ff", "#7a3cf0", "#0b7a4b"], paper = "#ffffff", onSave, className }: QrMakerProps) {
  const [own, setOwn] = useState(defaultLook)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Colour")
  const [saved, setSaved] = useState(false)
  const svg = useRef<SVGSVGElement>(null)
  const id = useId()
  const now = look ?? own
  const rows = useMemo(() => encode(value), [value])
  const size = rows.length
  const change = (part: Partial<QrLook>) => {
    const next = { ...now, ...part }
    setOwn(next)
    onLookChange?.(next)
  }
  const middle = centers.find((c) => c.id === now.center)
  // The picture hides less than a tenth of the code. A third could be missing.
  const hole = middle ? Math.round(size * 0.13) + 0.5 : 0
  const half = size / 2
  const eye = (x: number, y: number) => (x < 7 && y < 7) || (x > size - 8 && y < 7) || (x < 7 && y > size - 8)

  const save = () => {
    if (!svg.current) return
    const copy = svg.current.cloneNode(true) as SVGSVGElement
    // Styles set in CSS do not travel with the file, so they become attributes.
    const live = svg.current.querySelectorAll<SVGElement>("rect")
    copy.querySelectorAll("rect").forEach((rect, i) => {
      const css = getComputedStyle(live[i])
      for (const name of ["x", "y", "width", "height", "rx"]) rect.setAttribute(name, css.getPropertyValue(name).replace("px", ""))
      rect.removeAttribute("style")
      if (parseFloat(css.width) < 0.1) rect.remove()
    })
    copy.setAttribute("width", "1024")
    copy.setAttribute("height", "1024")
    copy.style.color = now.color
    // Paper and a quiet edge of four dots: scanners need both.
    copy.setAttribute("viewBox", `-4 -4 ${size + 8} ${size + 8}`)
    const sheet = document.createElementNS("http://www.w3.org/2000/svg", "rect")
    for (const [name, value] of Object.entries({ x: -4, y: -4, width: size + 8, height: size + 8, fill: paper })) sheet.setAttribute(name, String(value))
    copy.prepend(sheet)
    const text = new XMLSerializer().serializeToString(copy)
    if (onSave) onSave(text)
    else {
      const link = document.createElement("a")
      link.href = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }))
      link.download = "qr-code.svg"
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 1400)
  }

  const option = (key: string, label: string, on: boolean, pick: () => void, face: ReactNode) => (
    <button key={key} type="button" role="radio" aria-checked={on} aria-label={label} title={label} onClick={pick} className="relative grid size-11 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">
      {on && <motion.span layoutId={`${id}-${tab}`} transition={{ type: "spring", bounce: 0.25, duration: 0.45 }} className="absolute inset-0 rounded-full ring-2 ring-foreground" />}
      {face}
    </button>
  )
  const mini = (cells: [number, number, number, number, number][]) => (
    <svg viewBox="0 0 10 10" className="size-5 fill-current">{cells.map(([x, y, w, h, r], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={r} />)}</svg>
  )
  const options: Record<(typeof TABS)[number], ReactNode> = {
    Colour: colors.map((c) => option(c, c, now.color === c, () => change({ color: c }), <span className="size-7 rounded-full ring-1 ring-foreground/15" style={{ background: c }} />)),
    Dots: [
      option("squares", "Squares", now.dots === "squares", () => change({ dots: "squares" }), mini([[0, 0, 4.5, 4.5, 0], [5.5, 0, 4.5, 4.5, 0], [0, 5.5, 4.5, 4.5, 0], [5.5, 5.5, 4.5, 4.5, 0]])),
      option("dots", "Dots", now.dots === "dots", () => change({ dots: "dots" }), mini([[0, 0, 4.5, 4.5, 2.25], [5.5, 0, 4.5, 4.5, 2.25], [0, 5.5, 4.5, 4.5, 2.25], [5.5, 5.5, 4.5, 4.5, 2.25]])),
      option("lines", "Lines", now.dots === "lines", () => change({ dots: "lines" }), mini([[0, 0, 10, 2.6, 1.3], [0, 3.7, 5, 2.6, 1.3], [6.2, 3.7, 3.8, 2.6, 1.3], [0, 7.4, 10, 2.6, 1.3]])),
    ],
    Eyes: (["square", "soft", "round"] as const).map((e) =>
      option(e, e, now.eyes === e, () => change({ eyes: e }), (
        <svg viewBox="0 0 7 7" className="size-5 fill-current"><rect x="0.5" y="0.5" width="6" height="6" rx={RING[e][0]} fill="none" stroke="currentColor" /><rect x="2" y="2" width="3" height="3" rx={RING[e][1]} /></svg>
      )),
    ),
    Centre: [
      option("none", "Nothing", !now.center, () => change({ center: null }), <Ban className="size-5 text-muted-foreground" />),
      ...centers.map((c) => option(c.id, c.label, now.center === c.id, () => change({ center: c.id }), <span className="grid size-5 [&>svg]:size-full">{c.icon}</span>)),
    ],
  }

  return (
    <div className={cn("flex w-full max-w-[280px] flex-col items-center text-foreground", className)}>
      <div className="w-full rounded-[28px] p-5 shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_32px_-12px_rgb(0_0_0/0.25)]" style={{ background: paper }}>
        <svg ref={svg} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR code for ${value}`} className="block w-full overflow-visible" style={{ color: now.color }}>
          {rows.flatMap((row, y) =>
            row.map((on, x) => {
              if (!on || eye(x, y)) return null
              const far = Math.hypot(x + 0.5 - half, y + 0.5 - half)
              const gone = Math.abs(x + 0.5 - half) < hole && Math.abs(y + 0.5 - half) < hole
              const joined = now.dots === "lines" && row[x + 1] && !eye(x + 1, y) && !(Math.abs(x + 1.5 - half) < hole && Math.abs(y + 0.5 - half) < hole)
              const thick = gone ? 0 : now.dots === "squares" ? 1.02 : 0.84
              const inset = (1 - thick) / 2
              return (
                <rect
                  key={`${x}-${y}`}
                  fill="currentColor"
                  className="transition-all duration-400 ease-[cubic-bezier(0.3,1.5,0.5,1)] motion-reduce:transition-none"
                  style={{ x: x + inset, y: y + inset, width: joined && !gone ? thick + 1 : thick, height: thick, rx: now.dots === "squares" ? 0 : thick / 2, transitionDelay: `${Math.round(far * 16)}ms` } as React.CSSProperties}
                />
              )
            }),
          )}
          {[[0, 0], [size - 7, 0], [0, size - 7]].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <rect fill="none" stroke="currentColor" strokeWidth={1} className="transition-all duration-500 ease-[cubic-bezier(0.3,1.5,0.5,1)] motion-reduce:transition-none" style={{ x: x + 0.5, y: y + 0.5, width: 6, height: 6, rx: RING[now.eyes][0], transitionDelay: `${size * 9}ms` } as React.CSSProperties} />
              <rect fill="currentColor" className="transition-all duration-500 ease-[cubic-bezier(0.3,1.5,0.5,1)] motion-reduce:transition-none" style={{ x: x + 2, y: y + 2, width: 3, height: 3, rx: RING[now.eyes][1], transitionDelay: `${size * 9}ms` } as React.CSSProperties} />
            </g>
          ))}
          <AnimatePresence>
            {middle && (
              <motion.g key={middle.id} initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.15 } }} transition={{ type: "spring", bounce: 0.4, duration: 0.5, delay: 0.08 }}>
                <svg x={half - hole + 0.7} y={half - hole + 0.7} width={hole * 2 - 1.4} height={hole * 2 - 1.4} viewBox="0 0 24 24">{middle.icon}</svg>
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      </div>

      <div role="radiogroup" aria-label={tab} className="mt-4 h-11">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, filter: "blur(4px)", y: 6 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(4px)", y: -6 }} transition={{ duration: 0.18 }} className="flex justify-center gap-1">
            {options[tab]}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-3 flex w-full items-center gap-2">
        <div role="tablist" className="flex flex-1 rounded-full bg-muted p-1">
          {TABS.map((name) => (
            <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={cn("relative h-8 flex-1 cursor-pointer rounded-full text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === name ? "text-foreground" : "text-muted-foreground")}>
              {tab === name && <motion.span layoutId={`${id}-tab`} transition={{ type: "spring", bounce: 0.2, duration: 0.4 }} className="absolute inset-0 rounded-full bg-background shadow-sm" />}
              <span className="relative">{name}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label={saved ? "Saved" : "Save as SVG"} onClick={save} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground text-background outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">
          {saved ? <Check className="size-4" strokeWidth={2.6} /> : <Download className="size-4" />}
        </button>
      </div>
    </div>
  )
}
