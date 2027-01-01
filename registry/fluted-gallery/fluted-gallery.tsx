"use client"

// Rebuilt from Fluted Gallery by DesignBookmark (https://designbookmark.com/motion/fluted-gallery).
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

/** Loads a picture whose pixels can be read. A plain <img> may have cached a copy without the CORS header, so a failure asks the server once more. */
function loadReadable(img: HTMLImageElement, src: string) {
  const { onerror } = img
  img.crossOrigin = "anonymous"
  img.onerror = () => {
    img.onerror = onerror
    fetch(src, { cache: "reload" })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject()))
      .then((blob) => {
        img.src = URL.createObjectURL(blob)
      })
      .catch(() => onerror?.call(img, "error"))
  }
  img.src = src
}

export type FlutedGalleryImage = {
  /** Same origin, or served with CORS headers. Without them the glass still bends the photo, but has no colour split. */
  src: string
  /** Names the photo for screen readers. */
  alt: string
}

export type FlutedGalleryProps = {
  images: FlutedGalleryImage[]
  /** Accessible name of the gallery. */
  label?: string
  /** Time between photos when it plays by itself, in ms. 0 turns that off. */
  interval?: number
  /** Width of one rib of glass, in px at the gallery's natural 300px width. */
  ribWidth?: number
  onIndexChange?: (index: number) => void
  /** Colour of the page dots. */
  dotColor?: string
  /** Shade behind the dots, at 32% strength. */
  shadeColor?: string
  /** Set a width here to resize it; the 300:266 shape is kept. */
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
type Photo = { src: string; image: HTMLCanvasElement | null; data: Uint8ClampedArray | null }

const FOLLOW = [900, 50] as const // the glass
const SETTLE = [280, 22] as const // page dots
const spring = (x: number, [k, c]: readonly [number, number]): Spring => ({ x, v: 0, to: x, k, c })
const step = (s: Spring, dt: number) => {
  s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
  s.x += s.v * dt
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const unit = (v: number) => clamp(v, 0, 1)
const smooth = (t: number) => unit(t) ** 2 * (3 - 2 * unit(t))

const W = 600
const H = 532
const TAP = 5 // px
const FIRST = 1.05 // s before the first move
const RESUME = 7 // s of quiet before it plays again

/**
 * Draws photo `a` turning into photo `b` behind a band of fluted glass. Each rib is a cylinder:
 * it samples another part of the photo, splits its colours a little and catches light on one edge.
 */
function refract(ctx: CanvasRenderingContext2D, out: ImageData, a: Photo, b: Photo, t: number, dir: number, pitch: number) {
  const px = out.data
  const pixels = a.data && b.data
  const front = (dir > 0 ? 1 - t : t) * 1.96 - 0.48
  for (let x = 0; x < W; x++) {
    const dist = (x / W - front) * dir
    const strength = smooth(1 - Math.abs(dist) / 0.48)
    const phase = (x + dir * t * 112) / pitch
    const f = (phase - Math.floor(phase)) * 2 - 1
    const n = f / Math.sqrt(1.08 - f * f)
    const bend = (n * 13 + f * 6 + 31 * dir) * strength
    const mix = smooth(0.5 + (dist + ((dir * bend) / W) * 0.43) * 6)
    const sx = clamp(Math.round(x - bend), 0, W - 1)
    const zoom = 1 - strength * (0.035 + 0.025 * (1 - f * f))
    if (!pixels) {
      // The photos cannot be read, only drawn: bend them strip by strip.
      const sy = ((1 - zoom) * H) / 2
      if (mix < 1) ctx.drawImage(a.image!, sx, sy, 1, H * zoom, x, 0, 1, H)
      if (mix > 0) {
        ctx.globalAlpha = mix
        ctx.drawImage(b.image!, sx, sy, 1, H * zoom, x, 0, 1, H)
        ctx.globalAlpha = 1
      }
      continue
    }
    const split = Math.round(strength * (1.3 + Math.abs(n) * 1.8))
    const xr = clamp(sx + split, 0, W - 1) * 4
    const xg = sx * 4 + 1
    const xb = clamp(sx - split, 0, W - 1) * 4 + 2
    const glint = (Math.exp(-180 * (f + 0.84) ** 2) * 58 + Math.exp(-24 * (f + 0.56) ** 2) * 20) * strength
    const gain = 1 - strength * (0.21 * f + 0.24 * Math.abs(f) ** 8 + 0.02)
    const A = a.data!
    const B = b.data!
    for (let y = 0, k = x * 4; y < H; y++, k += W * 4) {
      const line = Math.round((y - H / 2) * zoom + H / 2) * W * 4
      px[k] = ((1 - mix) * A[line + xr] + mix * B[line + xr]) * gain + glint
      px[k + 1] = ((1 - mix) * A[line + xg] + mix * B[line + xg]) * gain + glint
      px[k + 2] = ((1 - mix) * A[line + xb] + mix * B[line + xb]) * gain + glint
      px[k + 3] = 255
    }
  }
  if (pixels) ctx.putImageData(out, 0, 0)
}

/** Photos that change behind a travelling band of fluted glass. Drag it, tap it, use the dots or the arrow keys. */
export function FlutedGallery({
  images,
  label = "Photo gallery",
  interval = 4600,
  ribWidth = 18.5,
  onIndexChange,
  dotColor = "#ffffff",
  shadeColor = "#000000",
  className,
}: FlutedGalleryProps) {
  const reduce = useReducedMotion()
  const [current, setCurrent] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dots = useRef<(HTMLButtonElement | null)[]>([])
  const out = useRef<ImageData | null>(null)
  const photos = useRef<Photo[]>([])
  const bars = useRef<Spring[]>([])
  const g = useRef({
    pos: spring(0, FOLLOW), // -1..1, how far the glass has crossed
    origin: 0,
    direction: 1,
    id: 0,
    moving: false,
    travel: { start: 0, end: 0, t: 0, d: 1 },
    drag: null as null | { p: number; start: number; x: number; v: number; time: number; prev: number; width: number },
    idle: FIRST,
    drawn: "",
  })

  const count = images.length
  const wrap = (i: number) => ((i % count) + count) % count
  const sources = images.map((i) => i.src).join("\n")

  useLayoutEffect(() => {
    const s = g.current
    Object.assign(s, { origin: 0, direction: 1, id: 0, moving: false, drag: null, idle: FIRST, drawn: "" })
    s.pos = spring(0, FOLLOW)
    const list = sources ? sources.split("\n") : []
    bars.current = list.map((_, i) => spring(i ? 0 : 1, SETTLE))
    setCurrent(0)
    let alive = true
    photos.current = list.map((src) => {
      const photo: Photo = { src, image: null, data: null }
      const load = (cors: boolean) => {
        const img = new Image()
        img.onload = () => {
          if (!alive) return
          const buffer = document.createElement("canvas")
          buffer.width = W
          buffer.height = H
          const ctx = buffer.getContext("2d", { willReadFrequently: true })
          if (!ctx) return
          const scale = Math.max(W / img.width, H / img.height)
          const [w, h] = [img.width * scale, img.height * scale]
          ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
          photo.image = buffer
          try {
            photo.data = ctx.getImageData(0, 0, W, H).data
          } catch {
            // A photo from another origin can be drawn but not read.
          }
          s.drawn = ""
        }
        // No CORS headers: load it anyway, for drawing only.
        img.onerror = () => alive && cors && load(false)
        if (cors) loadReadable(img, src)
        else img.src = src
      }
      load(true)
      return photo
    })
    return () => {
      alive = false
    }
  }, [sources])

  const changed = useRef(onIndexChange)
  useEffect(() => {
    changed.current = onIndexChange
  })

  const select = (i: number) => {
    const s = g.current
    const next = wrap(i)
    bars.current.forEach((b, j) => (b.to = +(next === j)))
    if (next === s.id) return
    s.id = next
    setCurrent(next)
    changed.current?.(next)
  }
  const interact = () => {
    g.current.idle = RESUME
  }

  /** Sends the glass across to photo i. An interrupted move goes on from where the glass is. */
  const go = (i: number, dir: number) => {
    const s = g.current
    const { pos } = s
    const target = wrap(i)
    if (target === s.id && !s.moving && Math.abs(pos.x) < 0.001 && Math.abs(pos.to) < 0.001) return
    if (target !== s.origin && target !== wrap(s.origin + s.direction)) {
      if (Math.abs(pos.x) > 0.5) s.origin = wrap(s.origin + s.direction)
      s.direction = dir || 1
      if (target !== wrap(s.origin + s.direction)) s.direction = target - s.origin || 1
      pos.x = pos.to = pos.v = 0
    }
    const end = target === s.origin ? 0 : Math.sign(s.direction)
    select(target)
    if (reduce) {
      s.origin = target
      s.direction = 1
      s.moving = false
      pos.x = pos.to = pos.v = 0
      return
    }
    s.travel = { start: pos.x, end, t: 0, d: 0.18 + 0.82 * Math.abs(end - pos.x) }
    s.moving = true
  }

  const draw = () => {
    const s = g.current
    const el = canvas.current
    const ctx = el?.getContext("2d")
    const a = photos.current[s.origin]
    const b = photos.current[wrap(s.origin + s.direction)]
    if (!el || !ctx || !a || !b) return
    const key = `${s.origin} ${s.direction} ${s.pos.x.toFixed(4)} ${ribWidth}`
    if (key === s.drawn) return
    s.drawn = key
    const t = unit(Math.abs(s.pos.x))
    if (t < 0.001 || t > 0.999 || reduce || !a.image || !b.image) {
      const shown = t < 0.5 ? a : b
      if (shown.image) ctx.drawImage(shown.image, 0, 0)
      else {
        // Still loading, or it failed: leave it to the browser.
        ctx.clearRect(0, 0, W, H)
        el.style.backgroundImage = `url(${JSON.stringify(shown.src)})`
      }
      return
    }
    out.current ??= ctx.createImageData(W, H)
    refract(ctx, out.current, a, b, t, Math.sign(s.direction), Math.max(ribWidth, 2) * 2)
  }

  useAnimationFrame((_, delta) => {
    const s = g.current
    if (!count) return
    const frame = Math.min(delta / 1000, 1 / 30)
    if (interval > 0 && !reduce && count > 1 && (s.idle -= frame) <= 0) {
      if (s.drag || root.current?.querySelector(":focus-visible")) s.idle = 1
      else {
        go(s.id + 1, 1)
        s.idle = interval / 1000
      }
    }
    const dt = frame / 4
    for (let i = 0; i < 4; i++) {
      if (s.moving) {
        const tr = s.travel
        tr.t += dt
        const p = unit(tr.t / tr.d)
        s.pos.to = tr.start + (tr.end - tr.start) * (0.28 * p + 0.72 * smooth(p))
        if (p === 1 && Math.abs(s.pos.x - tr.end) < 0.002) {
          s.origin = s.id
          s.direction = 1
          s.moving = false
          s.pos.x = s.pos.to = s.pos.v = 0
        }
      }
      if (reduce) s.pos.x = s.pos.to
      else step(s.pos, dt)
      for (const b of bars.current) {
        if (reduce) b.x = b.to
        else step(b, dt)
      }
    }
    draw()
    bars.current.forEach((b, i) => {
      const dot = dots.current[i]?.firstElementChild as HTMLElement | null | undefined
      if (!dot) return
      dot.style.width = `${5 + 13 * unit(b.x)}px`
      dot.style.opacity = String(0.57 + 0.43 * unit(b.x))
    })
  })

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    const s = g.current
    if (s.drag || e.button !== 0 || count < 2) return
    if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
    s.moving = false
    s.pos.to = s.pos.x
    s.drag = { p: e.pointerId, start: e.clientX, x: s.pos.x, v: 0, time: e.timeStamp, prev: e.clientX, width: e.currentTarget.getBoundingClientRect().width }
  }
  const move = (e: PointerEvent) => {
    const s = g.current
    const d = s.drag
    if (!d || e.pointerId !== d.p) return
    const delta = (d.start - e.clientX) / (0.78 * d.width)
    if (Math.abs(delta) < 0.018) return
    const x = d.x + delta
    d.v = (d.prev - e.clientX) / Math.max(8, e.timeStamp - d.time)
    d.prev = e.clientX
    d.time = e.timeStamp
    if (x * s.direction <= 0) s.direction = x < 0 ? -1 : 1
    s.pos.to = clamp(x, -1, 1)
    select(Math.abs(s.pos.to) > 0.5 ? s.origin + s.direction : s.origin)
  }
  const release = (e: PointerEvent) => {
    const s = g.current
    const d = s.drag
    if (!d || d.p !== e.pointerId) return
    s.drag = null
    interact()
    if (e.type === "pointercancel") go(s.origin, 0)
    else if (Math.abs(e.clientX - d.start) < TAP) go(s.origin + (Math.abs(s.pos.x) > 0.12 ? s.direction : 1), 1)
    else {
      const v = e.timeStamp - d.time > 110 ? 0 : d.v
      go(s.origin + (Math.abs(s.pos.to) > 0.36 || v * s.direction > 0.35 ? s.direction : 0), s.direction)
    }
  }
  const arrows = (e: KeyboardEvent) => {
    interact()
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const dir = e.key === "ArrowLeft" ? -1 : 1
    go(g.current.id + dir, dir)
    if (!(e.target as HTMLElement).contains(canvas.current)) dots.current[g.current.id]?.focus()
  }

  if (!count) return null
  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      onKeyDown={arrows}
      className={cn("relative isolate aspect-[300/266] w-[300px] max-w-full rounded-[28px] text-foreground select-none", className)}
    >
      <button
        type="button"
        aria-label={`Next photo. Showing ${images[current]?.alt}, ${current + 1} of ${count}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={(e) => {
          // A press with a pointer is handled on release.
          if (e.detail) return
          interact()
          go(g.current.id + 1, 1)
        }}
        className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden rounded-[inherit] bg-muted [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-current active:cursor-grabbing"
      >
        <canvas
          ref={canvas}
          width={W}
          height={H}
          className="block size-full bg-cover bg-center"
          style={{ backgroundImage: `url(${JSON.stringify(images[0].src)})` }}
        />
        <span
          className="pointer-events-none absolute inset-x-0 top-[55%] bottom-0"
          style={{ background: `linear-gradient(transparent, color-mix(in srgb, ${shadeColor} 32%, transparent))` }}
        />
      </button>
      <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 items-center">
        {images.map((image, i) => (
          <button
            key={i}
            ref={(el) => {
              dots.current[i] = el
            }}
            type="button"
            aria-label={image.alt}
            aria-current={i === current || undefined}
            onClick={() => {
              interact()
              go(i, i > g.current.id ? 1 : -1)
            }}
            className={cn(
              "group relative grid h-11 flex-none cursor-pointer touch-pan-y place-items-center px-[3px] outline-none [-webkit-tap-highlight-color:transparent]",
              // Wider ends, so the row is easier to hit.
              "first:before:absolute first:before:inset-y-0 first:before:-left-[9px] first:before:w-[9px]",
              "last:after:absolute last:after:inset-y-0 last:after:left-full last:after:w-[9px]",
            )}
          >
            <span
              className="block h-[5px] rounded-full group-focus-visible:outline-2 group-focus-visible:outline-offset-2"
              style={{ width: i ? 5 : 18, opacity: i ? 0.57 : 1, background: dotColor, outlineColor: dotColor }}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
