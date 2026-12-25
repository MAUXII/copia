"use client"

// Made by Copia. The look comes from blob tracking, the effect in TouchDesigner that boxes whatever moves.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type TrackingEntity = {
  id: number
  /** Place and size on the stage, 0 to 1. */
  x: number
  y: number
  width: number
  height: number
}

export type TrackingHudProps = {
  /** A picture or a video. It needs CORS when it comes from another site, because its pixels are read. */
  src: string
  /** What the picture shows, for screen readers. */
  alt: string
  /** The source is a video. Every frame is read again. */
  video?: boolean
  /** How many things it follows at once. */
  count?: number
  /** How far it sees round the pointer, as a share of the shorter side. */
  reach?: number
  /** How little has to stand out to be seen, 0 to 1. */
  sensitivity?: number
  /** What the pixels inside a box turn into. */
  effect?: "invert" | "mono" | "zoom" | "mosaic" | "none"
  /** Lines between the boxes. */
  links?: boolean
  /** It looks around by itself while nobody points. */
  wander?: boolean
  /** Boxes, lines and numbers. */
  color?: string
  /** What you have pinned. */
  pinColor?: string
  /** Called with everything that is pinned, after a press. */
  onPin?: (pinned: TrackingEntity[]) => void
  className?: string
}

type Box = { x: number; y: number; w: number; h: number; mass: number }
type Track = Box & { id: number; to: Box; v: number[]; life: number; seen: number; pin: boolean }

/** Width of the small copy that is searched. */
const W = 176
const FONT = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace"

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** How much every pixel differs from the pixels around it. */
function relief(data: Uint8ClampedArray, w: number, h: number) {
  const grey = new Float32Array(w * h)
  const sum = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++)
    for (let x = 0, row = 0; x < w; x++) {
      const i = y * w + x
      grey[i] = (data[i * 4] * 0.35 + data[i * 4 + 1] * 0.5 + data[i * 4 + 2] * 0.15) / 255
      row += grey[i]
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row
    }
  const out = new Float32Array(w * h)
  const r = 8
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [a, b, c, d] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(w, x + r + 1), Math.min(h, y + r + 1)]
      const mean = (sum[d * (w + 1) + c] - sum[b * (w + 1) + c] - sum[d * (w + 1) + a] + sum[b * (w + 1) + a]) / ((c - a) * (d - b))
      out[y * w + x] = Math.max(0, grey[y * w + x] - mean)
    }
  return out
}

/** Bright islands inside a circle. An island that is too big is searched again for its peaks. */
function islands(map: Float32Array, w: number, h: number, cx: number, cy: number, r: number, floor: number) {
  const found: Box[] = []
  const inside = (i: number) => ((i % w) - cx) ** 2 + (Math.floor(i / w) - cy) ** 2 < r * r
  const search = (cells: number[], level: number, depth: number) => {
    const open = new Set(cells.filter((i) => map[i] > level))
    for (const seed of open) {
      open.delete(seed)
      const island = [seed]
      let [x0, y0, x1, y1, mass] = [w, h, 0, 0, 0]
      for (let k = 0; k < island.length; k++) {
        const i = island[k]
        const [x, y] = [i % w, Math.floor(i / w)]
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
        mass += map[i]
        // Two steps far, so that a row of windows is one thing.
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const n = i + dx + dy * w
            if (x + dx >= 0 && x + dx < w && open.delete(n)) island.push(n)
          }
      }
      const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1]
      if (Math.max(bw, bh) > r * 0.8 && depth < 5) search(island, level * 1.45, depth + 1)
      else if (island.length > 3) found.push({ x: x0 - 1, y: y0 - 1, w: bw + 2, h: bh + 2, mass })
    }
  }
  const cells: number[] = []
  for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x++) if (inside(y * w + x)) cells.push(y * w + x)
  search(cells, floor, 0)
  return found.sort((a, b) => b.mass - a.mass)
}

/**
 * The pointer looks for things in a picture. Whatever stands out near it gets a box, a number and a line to the
 * next one, and the box keeps to it as you move. Press to pin a thing.
 */
export function TrackingHud({
  src,
  alt,
  video = false,
  count = 9,
  reach = 0.42,
  sensitivity = 0.6,
  effect = "invert",
  links = true,
  wander = true,
  color = "#ffffff",
  pinColor = "#ff4f38",
  onPin,
  className,
}: TrackingHudProps) {
  const still = useStill()
  const [pinned, setPinned] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const media = useRef<HTMLImageElement & HTMLVideoElement>(null)
  const s = useRef({ tracks: [] as Track[], x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, on: false, left: -1e9, clock: 0, next: 1, w: 1, h: 1 })
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ count, reach, sensitivity, effect, links, wander, color, pinColor, still, video })
  useEffect(() => {
    latest.current = { count, reach, sensitivity, effect, links, wander, color, pinColor, still, video }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const box = root.current!
    const from = media.current!
    const g = el.getContext("2d")!
    const small = document.createElement("canvas")
    const sg = small.getContext("2d", { willReadFrequently: true })!
    const tile = document.createElement("canvas")
    let map: Float32Array | null = null
    let frame = 0
    let last = 0
    let looked = 0
    let dpr = 1
    let visible = true
    /** The part of the source that `object-fit: cover` shows. */
    const crop = () => {
      const [sw, sh] = [from.videoWidth || from.naturalWidth, from.videoHeight || from.naturalHeight]
      const k = Math.max(s.current.w / sw, s.current.h / sh)
      return { k, x: (sw - s.current.w / k) / 2, y: (sh - s.current.h / k) / 2, ok: sw > 0 }
    }
    const read = () => {
      const c = crop()
      if (!c.ok) return
      small.width = W
      small.height = Math.max(8, Math.round((W * s.current.h) / s.current.w))
      try {
        sg.drawImage(from, c.x, c.y, s.current.w / c.k, s.current.h / c.k, 0, 0, W, small.height)
        map = relief(sg.getImageData(0, 0, W, small.height).data, W, small.height)
      } catch {
        // Pixels from another site without CORS cannot be read.
        map = null
      }
    }
    const look = () => {
      const o = latest.current
      const m = s.current
      if (o.video || !map) read()
      if (!map) return
      const h = small.height
      const k = m.w / W
      const all = islands(map, W, h, m.x * W, m.y * h, o.reach * Math.min(W, h), 0.3 - 0.26 * Math.min(1, Math.max(0, o.sensitivity)))
      const pick: Box[] = []
      for (const b of all) {
        if (pick.length >= o.count) break
        const over = pick.some((p) => {
          const x = Math.min(p.x + p.w, b.x + b.w) - Math.max(p.x, b.x)
          const y = Math.min(p.y + p.h, b.y + b.h) - Math.max(p.y, b.y)
          return x > 0 && y > 0 && x * y > 0.3 * Math.min(p.w * p.h, b.w * b.h)
        })
        if (!over) pick.push({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k, mass: b.mass })
      }
      // Every box goes to the nearest thing, so that a number stays with what it was given to.
      const free = new Set(m.tracks)
      for (const b of pick) {
        let best: Track | undefined
        let near = 0.16 * Math.min(m.w, m.h)
        for (const t of free) {
          const d = Math.hypot(t.to.x + t.to.w / 2 - b.x - b.w / 2, t.to.y + t.to.h / 2 - b.y - b.h / 2)
          if (d < near) [best, near] = [t, d]
        }
        if (best) {
          free.delete(best)
          if (!best.pin || o.video) best.to = b
          best.mass = b.mass
          best.seen = m.clock
        } else if (!m.tracks.some((t) => t.pin && Math.hypot(t.x + t.w / 2 - b.x - b.w / 2, t.y + t.h / 2 - b.y - b.h / 2) < near)) m.tracks.push({ ...b, x: b.x + b.w * 0.3, y: b.y + b.h * 0.3, w: b.w * 0.4, h: b.h * 0.4, to: b, v: [0, 0, 0, 0], id: m.next++, life: 0, seen: m.clock, pin: false })
      }
    }
    const paint = () => {
      const o = latest.current
      const m = s.current
      const c = crop()
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, m.w, m.h)
      const show = m.tracks.filter((t) => t.life > 0.01)
      if (o.links && show.length > 1) {
        g.lineWidth = 1
        g.strokeStyle = o.color
        const rest = [...show]
        let at = rest.splice(0, 1)[0]
        while (rest.length) {
          const mid = (t: Track) => [t.x + t.w / 2, t.y + t.h / 2]
          const [x, y] = mid(at)
          rest.sort((a, b) => Math.hypot(mid(a)[0] - x, mid(a)[1] - y) - Math.hypot(mid(b)[0] - x, mid(b)[1] - y))
          const next = rest.shift()!
          const [nx, ny] = mid(next)
          g.globalAlpha = 0.55 * Math.min(at.life, next.life)
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(nx, ny)
          g.stroke()
          at = next
        }
      }
      g.font = FONT
      g.textBaseline = "alphabetic"
      const taken: number[][] = []
      for (const t of show) {
        const [x, y, w, h] = [Math.round(t.x), Math.round(t.y), Math.max(6, Math.round(t.w)), Math.max(6, Math.round(t.h))]
        const tone = t.pin ? o.pinColor : o.color
        g.globalAlpha = Math.min(1, t.life)
        if (o.effect !== "none" && c.ok) {
          const [sx, sy, sw, sh] = [c.x + x / c.k, c.y + y / c.k, w / c.k, h / c.k]
          g.save()
          g.beginPath()
          g.rect(x, y, w, h)
          g.clip()
          if (o.effect === "invert") g.filter = "invert(1)"
          if (o.effect === "mono") g.filter = "grayscale(1) contrast(2.6) brightness(1.5)"
          if (o.effect === "zoom") g.drawImage(from, sx + sw * 0.25, sy + sh * 0.25, sw / 2, sh / 2, x, y, w, h)
          else if (o.effect === "mosaic") {
            // A handful of pixels, made big again without smoothing.
            const [n, l] = [Math.max(2, Math.round(w / 11)), Math.max(2, Math.round(h / 11))]
            tile.width = n
            tile.height = l
            tile.getContext("2d")!.drawImage(from, sx, sy, sw, sh, 0, 0, n, l)
            g.imageSmoothingEnabled = false
            g.drawImage(tile, 0, 0, n, l, x, y, w, h)
          } else g.drawImage(from, sx, sy, sw, sh, x, y, w, h)
          g.restore()
        }
        g.strokeStyle = g.fillStyle = tone
        g.lineWidth = t.pin ? 2 : 1
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
        const name = String(t.id).padStart(3, "0")
        const long = `${name}  ${(((x + w / 2) / m.w) * 100).toFixed(1)}, ${(((y + h / 2) / m.h) * 100).toFixed(1)}`
        const above = y > 18
        const ly = above ? y - 5 : y + h + 13
        // Where it gets crowded a label drops its place, and then goes altogether.
        const place = (text: string) => {
          const wide = g.measureText(text).width
          const lx = Math.min(Math.max(2, x), m.w - wide - 10)
          return { text, wide, lx, free: taken.every(([a, b, c]) => lx > b || lx + wide + 6 < a || Math.abs(ly - c) > 12) }
        }
        let label = place(long)
        if (!label.free && !t.pin) label = place(name)
        if (!label.free && !t.pin) continue
        const { text, wide, lx } = label
        taken.push([lx, lx + wide + 6, ly])
        if (t.pin) {
          g.fillRect(lx, ly - 11, wide + 8, 14)
          g.fillStyle = "#fff"
          g.fillText(text, lx + 4, ly)
        } else {
          g.shadowColor = "rgb(0 0 0 / .8)"
          g.shadowBlur = 4
          g.fillText(text, lx, ly)
          g.shadowBlur = 0
        }
      }
      g.globalAlpha = 0.8
      g.strokeStyle = o.color
      g.lineWidth = 1
      const [x, y] = [Math.round(m.x * m.w) + 0.5, Math.round(m.y * m.h) + 0.5]
      g.beginPath()
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g.moveTo(x + dx * 5, y + dy * 5)
        g.lineTo(x + dx * 14, y + dy * 14)
      }
      g.stroke()
      g.globalAlpha = 1
    }
    const step = (now: number) => {
      const o = latest.current
      const m = s.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      m.clock += dt
      const alone = !m.on && now - m.left > 1200
      if (alone && o.wander && !o.still) {
        const t = m.clock * 0.55
        m.tx = 0.5 + 0.3 * Math.sin(t * 1.3 + 0.5)
        m.ty = 0.48 + 0.24 * Math.sin(t * 1.9)
      }
      const quick = o.still ? 1 : 1 - Math.exp(-dt * (alone ? 2.4 : 20))
      m.x += (m.tx - m.x) * quick
      m.y += (m.ty - m.y) * quick
      if (now - looked > 55) {
        looked = now
        look()
      }
      let busy = Math.hypot(m.tx - m.x, m.ty - m.y) > 0.0005
      for (const t of m.tracks) {
        const here = t.pin || m.clock - t.seen < 0.14
        t.life = o.still ? +here : Math.min(1, Math.max(0, t.life + (here ? dt * 7 : -dt * 8)))
        const goal = [t.to.x, t.to.y, t.to.w, t.to.h]
        const now4 = [t.x, t.y, t.w, t.h]
        goal.forEach((to, i) => {
          if (o.still) now4[i] = to
          else {
            t.v[i] += ((to - now4[i]) * 210 - t.v[i] * 21) * dt
            now4[i] += t.v[i] * dt
          }
          if (Math.abs(to - now4[i]) > 0.2 || Math.abs(t.v[i]) > 1) busy = true
        })
        ;[t.x, t.y, t.w, t.h] = now4
        if (t.life < 1) busy = true
      }
      m.tracks = m.tracks.filter((t) => t.life > 0 || m.clock - t.seen < 0.2)
      paint()
      const go = visible && (busy || o.video || !map || (!m.on && o.wander && !o.still))
      frame = go ? requestAnimationFrame(step) : 0
    }
    wake.current = () => {
      looked = 0
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const fit = () => {
      const m = s.current
      const [w, h] = [Math.max(1, box.offsetWidth), Math.max(1, box.offsetHeight)]
      for (const t of m.tracks)
        for (const b of [t, t.to]) {
          b.x *= w / m.w
          b.w *= w / m.w
          b.y *= h / m.h
          b.h *= h / m.h
        }
      m.w = w
      m.h = h
      dpr = Math.min(2, devicePixelRatio || 1)
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      map = null
      wake.current()
    }
    const watch = new ResizeObserver(fit)
    watch.observe(box)
    const eye = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) wake.current()
    })
    eye.observe(box)
    const fresh = () => {
      map = null
      wake.current()
    }
    from.addEventListener("load", fresh)
    from.addEventListener("loadeddata", fresh)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      eye.disconnect()
      from.removeEventListener("load", fresh)
      from.removeEventListener("loadeddata", fresh)
      wake.current = () => {}
    }
  }, [src, video])

  const point = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    const m = s.current
    m.on = true
    m.tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    m.ty = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    wake.current()
  }
  const away = () => {
    s.current.on = false
    s.current.left = performance.now()
    wake.current()
  }
  /** Pins what lies nearest to the pointer, or lets it go. */
  const pin = () => {
    const m = s.current
    const [x, y] = [m.tx * m.w, m.ty * m.h]
    const far = (t: Track) => Math.hypot(Math.max(t.to.x - x, 0, x - t.to.x - t.to.w), Math.max(t.to.y - y, 0, y - t.to.y - t.to.h))
    const t = [...m.tracks].sort((a, b) => far(a) - far(b) || a.w * a.h - b.w * b.h)[0]
    if (!t || far(t) > 0.12 * Math.min(m.w, m.h)) return
    t.pin = !t.pin
    t.seen = m.clock
    const all = m.tracks.filter((k) => k.pin)
    setPinned(all.length)
    onPin?.(all.map((k) => ({ id: k.id, x: k.to.x / m.w, y: k.to.y / m.h, width: k.to.w / m.w, height: k.to.h / m.h })))
    wake.current()
  }
  const keys = (e: KeyboardEvent) => {
    const m = s.current
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (by) {
      m.on = true
      m.tx = Math.min(1, Math.max(0, m.tx + by[0] * 0.05))
      m.ty = Math.min(1, Math.max(0, m.ty + by[1] * 0.07))
      wake.current()
    } else if (e.key === "Enter" || e.key === " ") pin()
    else return
    e.preventDefault()
  }
  const shared = { ref: media, src, crossOrigin: "anonymous" as const, className: "absolute inset-0 size-full object-cover" }

  return (
    <div
      ref={root}
      role="group"
      tabIndex={0}
      aria-label={`${alt}. Arrow keys look around, Enter pins what is near.`}
      onKeyDown={keys}
      onBlur={away}
      onPointerDown={point}
      onPointerMove={point}
      onPointerLeave={away}
      onPointerCancel={away}
      onClick={pin}
      className={cn("relative cursor-none touch-pan-y overflow-clip bg-muted outline-ring select-none focus-visible:outline-2 focus-visible:-outline-offset-4", className)}
    >
      {video ? (
        <video {...shared} autoPlay={!still} muted loop playsInline aria-hidden />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img {...shared} alt="" draggable={false} />
      )}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      <span role="status" className="sr-only">
        {pinned ? `${pinned} pinned` : ""}
      </span>
    </div>
  )
}
