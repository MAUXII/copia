"use client"

import { Search } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useEffect, useId, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ColorPhoto = { id: string; src: string; alt: string }

export type ColorSearchProps = {
  /** The piece reads the colours of the photos by itself. Photos from another site need CORS. */
  photos: ColorPhoto[]
  /** Colour that the grid shows now, as #rrggbb. Null shows everything. */
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (color: string | null) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Moves the handle of the picker from outside. */
  draft?: string
  /** Most photos in one answer. */
  limit?: number
  /** Column width that the grid aims for, in px. */
  column?: number
  placeholder?: string
  className?: string
}

type Hsv = [number, number, number]
type Lab = [number, number, number]
type Read = { ratio: number; pixels: Lab[]; vivid: string }

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb: number[]) => `#${rgb.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0")).join("")}`

function toHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex).map((n) => n / 255)
  const top = Math.max(r, g, b)
  const d = top - Math.min(r, g, b)
  const h = !d ? 0 : top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, top ? d / top : 0, top]
}
function fromHsv([h, s, v]: Hsv) {
  const at = (n: number) => {
    const k = (n + h / 60) % 6
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255
  }
  return toHex([at(5), at(3), at(1)])
}
/** Oklab: distances in it are close to what the eye sees. */
function toLab([r, g, b]: number[]): Lab {
  const [x, y, z] = [r, g, b].map((n) => ((n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
  const l = Math.cbrt(0.4122 * x + 0.5363 * y + 0.0815 * z)
  const m = Math.cbrt(0.2119 * x + 0.6807 * y + 0.1074 * z)
  const s = Math.cbrt(0.0883 * x + 0.2817 * y + 0.63 * z)
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}

async function read(src: string): Promise<Read | null> {
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.src = src
  try {
    await img.decode()
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 18
    const pen = canvas.getContext("2d", { willReadFrequently: true })!
    pen.drawImage(img, 0, 0, 18, 18)
    const { data } = pen.getImageData(0, 0, 18, 18)
    const pixels: Lab[] = []
    let best = -1
    let vivid = "#888888"
    for (let i = 0; i < data.length; i += 4) {
      const rgb = [data[i], data[i + 1], data[i + 2]]
      const lab = toLab(rgb)
      pixels.push(lab)
      const chroma = Math.hypot(lab[1], lab[2])
      if (chroma > best) [best, vivid] = [chroma, toHex(rgb)]
    }
    return { ratio: img.naturalWidth / img.naturalHeight, pixels, vivid }
  } catch {
    return null
  }
}

/** How much of a photo is close to a colour, 0 to 1. Lightness counts less than hue. */
function match(pixels: Lab[], [l, a, b]: Lab) {
  let sum = 0
  for (const p of pixels) sum += Math.exp(-(((p[0] - l) * 0.5) ** 2 + (p[1] - a) ** 2 + (p[2] - b) ** 2) / 0.006)
  return sum / pixels.length
}

/** Pick a colour, not a word. The grid empties, takes the colour, and comes back with the photos that have it. */
export function ColorSearch({ photos, value, defaultValue = null, onValueChange, open, onOpenChange, draft, limit = 9, column = 150, placeholder = "Search by colour", className }: ColorSearchProps) {
  const [ownValue, setOwnValue] = useState(defaultValue)
  const [ownOpen, setOwnOpen] = useState(false)
  const [hsv, setHsv] = useState<Hsv>([130, 0.8, 0.6])
  const [reads, setReads] = useState<Record<string, Read | null>>({})
  const [columns, setColumns] = useState(3)
  const root = useRef<HTMLDivElement>(null)
  const square = useRef<HTMLDivElement>(null)
  const id = useId()
  const calm = useReducedMotion()
  const color = value === undefined ? ownValue : value
  const shown = open ?? ownOpen
  const now = draft ? toHsv(draft) : hsv
  const hex = fromHsv(now)

  useEffect(() => {
    let on = true
    photos.forEach((p) => void read(p.src).then((r) => on && setReads((all) => ({ ...all, [p.id]: r }))))
    return () => {
      on = false
    }
  }, [photos])
  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(() => setColumns(Math.max(2, Math.round(el.clientWidth / column))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [column])

  const ready = Object.keys(reads).length >= photos.length
  const answer = useMemo(() => {
    const known = photos.filter((p) => reads[p.id])
    if (!color) return known.slice(0, limit)
    const lab = toLab(channels(color))
    const scored = known.map((p) => ({ p, score: match(reads[p.id]!.pixels, lab) })).sort((a, b) => b.score - a.score)
    // A photo needs a tenth of what the best one has. Six always come back, so the grid is never thin.
    return scored.filter((s, i) => i < 6 || s.score > scored[0].score * 0.1).slice(0, limit).map((s) => s.p)
  }, [photos, reads, color, limit])

  // Each photo goes under the shortest column.
  const stacks = useMemo(() => {
    const out = Array.from({ length: columns }, () => ({ tall: 0, list: [] as { photo: ColorPhoto; order: number }[] }))
    answer.forEach((photo, order) => {
      const to = out.reduce((a, b) => (b.tall < a.tall - 0.01 ? b : a))
      to.tall += 1 / reads[photo.id]!.ratio
      to.list.push({ photo, order })
    })
    return out
  }, [answer, columns, reads])

  const setOpen = (next: boolean) => {
    if (next && color) setHsv(toHsv(color))
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const search = (next: string | null) => {
    setOwnValue(next)
    onValueChange?.(next)
    setOpen(false)
  }
  const drag = (e: PointerEvent) => {
    const box = square.current!.getBoundingClientRect()
    const clamp = (n: number) => Math.max(0, Math.min(1, n))
    setHsv([now[0], clamp((e.clientX - box.left) / box.width), 1 - clamp((e.clientY - box.top) / box.height)])
  }
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (!by) return
    e.preventDefault()
    const size = e.shiftKey ? 0.1 : 0.02
    setHsv([now[0], Math.max(0, Math.min(1, now[1] + by[0] * size)), Math.max(0, Math.min(1, now[2] + by[1] * size))])
  }

  return (
    <div ref={root} onKeyDown={(e) => e.key === "Escape" && shown && setOpen(false)} className={cn("relative flex h-full w-full flex-col overflow-hidden text-foreground", className)}>
      <button type="button" aria-expanded={shown} aria-controls={id} onClick={() => setOpen(!shown)} className="flex h-11 w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-full bg-muted pr-3 pl-4 text-left text-[15px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <Search className="size-4.5" />
        <span className="flex-1 truncate tabular-nums">{color && !shown ? color.toUpperCase() : placeholder}</span>
        <span className="size-6 rounded-full ring-1 ring-foreground/15 ring-inset" style={{ background: shown ? hex : (color ?? "conic-gradient(red, #ff0, #0f0, #0ff, #00f, #f0f, red)") }} />
      </button>

      <div className="relative mt-3 min-h-0 flex-1">
        <motion.div inert={shown} initial={false} animate={{ opacity: shown ? 0 : 1 }} transition={{ duration: 0.18 }} className="absolute inset-0 overflow-y-auto rounded-xl [scrollbar-width:none]">
          <div role="list" aria-label={color ? `Photos in ${color}` : "All photos"} className="flex gap-2">
            {stacks.map((stack, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col gap-2">
                {ready && !shown && stack.list.map(({ photo, order }) => {
                  const own = reads[photo.id]!
                  const wait = calm ? 0 : order * 0.045
                  return (
                    // First a blank seat, then a sheet of the photo's own colour, then the photo.
                    <motion.button
                      key={`${color}-${photo.id}`}
                      type="button"
                      role="listitem"
                      title="Search this colour"
                      aria-label={`${photo.alt}. Search its colour`}
                      onClick={() => search(own.vivid)}
                      initial={{ opacity: 0, y: calm ? 0 : 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: wait * 0.5, ease: "easeOut" }}
                      className="relative w-full cursor-pointer overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      style={{ aspectRatio: own.ratio }}
                    >
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.12 + wait }} className="absolute inset-0" style={{ background: own.vivid }} />
                      <motion.img src={photo.src} alt="" draggable={false} initial={{ opacity: 0, scale: calm ? 1 : 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.55, delay: 0.42 + wait, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 size-full object-cover" />
                    </motion.button>
                  )
                })}
              </div>
            ))}
          </div>
        </motion.div>

        <AnimatePresence>
          {shown && (
            <motion.div id={id} role="dialog" aria-label="Choose a colour" initial={{ opacity: 0, scale: calm ? 1 : 0.97, y: calm ? 0 : -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: calm ? 1 : 0.98, transition: { duration: 0.14 } }} transition={{ type: "spring", bounce: 0.15, duration: 0.4 }} className="absolute inset-0 flex origin-top flex-col gap-3">
              <div
                ref={square}
                role="slider"
                tabIndex={0}
                aria-label="Saturation and brightness"
                aria-valuenow={Math.round(now[1] * 100)}
                aria-valuetext={`${hex}, saturation ${Math.round(now[1] * 100)}%, brightness ${Math.round(now[2] * 100)}%`}
                onKeyDown={nudge}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  drag(e)
                }}
                onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)}
                className="relative min-h-0 flex-1 cursor-crosshair touch-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                style={{ background: `linear-gradient(transparent, black), linear-gradient(90deg, white, hsl(${now[0]} 100% 50%))` }}
              >
                <span className="absolute size-6 -translate-1/2 rounded-full border-3 border-white shadow-[0_1px_5px_rgb(0_0_0/0.4)]" style={{ left: `clamp(14px, ${now[1] * 100}%, calc(100% - 14px))`, top: `clamp(14px, ${(1 - now[2]) * 100}%, calc(100% - 14px))`, background: hex }} />
                <span className="pointer-events-none absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-t-xl bg-background px-3.5 pt-1.5 pb-1 text-[13px] font-medium tabular-nums">
                  {hex.toUpperCase()}
                  <span className="size-3 rounded-full" style={{ background: hex }} />
                </span>
              </div>
              <label className="relative h-4 shrink-0 rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2" style={{ background: "linear-gradient(90deg, red, #ff0 16.7%, #0f0 33.3%, #0ff 50%, #00f 66.7%, #f0f 83.3%, red)" }}>
                <span aria-hidden className="absolute top-1/2 size-5 -translate-1/2 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.4)]" style={{ left: `calc(10px + ${now[0] / 360} * (100% - 20px))` }} />
                <input type="range" min={0} max={359} value={Math.round(now[0])} aria-label="Hue" onChange={(e) => setHsv([Number(e.target.value), now[1], now[2]])} className="absolute inset-0 size-full cursor-pointer opacity-0" />
              </label>
              <div className="flex shrink-0 gap-2 text-[15px] font-medium">
                <button type="button" onClick={() => search(null)} className="h-11 flex-1 cursor-pointer rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]">Clear</button>
                <button type="button" onClick={() => search(hex)} className="h-11 flex-1 cursor-pointer rounded-full bg-foreground text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]">Search</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
