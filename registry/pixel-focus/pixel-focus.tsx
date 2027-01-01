"use client"

// Rebuilt from Pixel plant that grows on hover by Amin Ankward (https://x.com/Amin_Ankward/status/1898061834747257167).
import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { useReducedMotion } from "motion/react"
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

export type PixelFocusHandle = {
  /** Sends the square to a point, both from 0 to 1 across the component. */
  moveTo: (x: number, y: number) => void
}

export type PixelFocusProps = {
  /** The picture. A cut-out with a transparent background scatters best. It must be on the same origin, or served with CORS. */
  src: string
  /** What the picture shows. */
  alt: string
  /** Side of one coarse pixel, in px. */
  pixel?: number
  /** Side of the square in focus, in px. */
  size?: number
  /** How far the blocks jump out while they break, from 0 to 2. */
  scatter?: number
  /** Wind: how far the top of the picture sways, in px. 0 keeps it still. */
  sway?: number
  /** Part of the height, from the bottom, that the wind leaves alone, such as a pot. */
  still?: number
  /** The thin line around the square. Defaults to the theme's foreground. */
  frameColor?: string
  /** Whether the whole picture is in focus. Leave it out to let the component keep it. */
  focused?: boolean
  /** Called when a press brings the whole picture into focus, or lets it go. */
  onFocusedChange?: (focused: boolean) => void
  /** Moves the square from code. */
  ref?: Ref<PixelFocusHandle>
  /** Extra classes for the root element. The picture fits inside it. */
  className?: string
}

const FOLLOW = { stiffness: 150, damping: 21 } // the square trails the hand a little
const GROW = { stiffness: 46, damping: 13 } // the whole picture coming into focus
const BREAK = 0.26 // seconds a block needs to break into detail, give or take its own share
const MEND = 0.42 // and to close again
const SOLID = 0.42 // a block counts as filled when this much of it is covered, a little more for some
const LOOSE = 0.36
const SPREAD = 16 // room around the picture for blocks that jump out, in px

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** A number from 0 to 1 that is always the same for the same cell. */
const chance = (x: number, y: number, n: number) => {
  let h = Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(n + 3, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

type Spring = { at: number; speed: number; to: number }
function step(s: Spring, { stiffness, damping }: { stiffness: number; damping: number }, dt: number) {
  s.speed += ((s.to - s.at) * stiffness - s.speed * damping) * dt
  s.at += s.speed * dt
}

/** The picture at a size where a coarse pixel is 4 x 4 samples, kept in memory so a block costs a few additions. */
type Samples = { data: Uint8ClampedArray; w: number; h: number; unit: number }

/**
 * A picture in coarse pixels that is sharp only inside a square under the pointer. Blocks break
 * apart as the square reaches them and close behind it. Press, and the focus spreads to all of it.
 */
export function PixelFocus({
  src,
  alt,
  pixel = 9,
  size = 104,
  scatter = 1,
  sway = 0,
  still = 0.38,
  frameColor,
  focused: controlled,
  onFocusedChange,
  ref,
  className,
}: PixelFocusProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(false)
  const [ready, setReady] = useState(false)
  const focused = controlled ?? own
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rootRef = useRef<HTMLButtonElement>(null)
  const wake = useRef<() => void>(() => {})
  const point = useRef({ x: { at: 0.2, speed: 0, to: 0.2 } as Spring, y: { at: 0.3, speed: 0, to: 0.3 } as Spring, grow: { at: 0, speed: 0, to: 0 } as Spring })
  const options = useRef({ size, scatter, sway, still, reduce })

  useEffect(() => {
    options.current = { size, scatter, sway, still, reduce }
    point.current.grow.to = focused ? 1 : 0
    wake.current()
  }, [size, scatter, sway, still, reduce, focused])

  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    const g = canvas?.getContext("2d")
    if (!canvas || !root || !g) return
    const img = new Image()
    let frame = 0
    let last = 0
    let seen = true
    let dead = false
    let samples: Samples | null = null
    let cells = new Float32Array(0) // per block: 0 coarse, 1 in full detail
    let k = 1 // canvas px per CSS px
    let b = 9 // block side in canvas px
    let cols = 0
    let rows = 0
    let box = { x: 0, y: 0, w: 0, h: 0 } // the picture, in canvas px
    const coarse = document.createElement("canvas")
    const cg = coarse.getContext("2d")

    const layout = () => {
      if (!img.naturalWidth || !root.offsetWidth) return
      // One canvas pixel per screen pixel, even when a parent is scaled.
      k = clamp((root.getBoundingClientRect().width / root.offsetWidth) * devicePixelRatio, 1, 3)
      const w = Math.round(root.offsetWidth * k)
      const h = Math.round(root.offsetHeight * k)
      canvas.width = w
      canvas.height = h
      b = Math.max(4, Math.round((pixel * k) / 4) * 4)
      cols = Math.ceil(w / b)
      rows = Math.ceil(h / b)
      cells = new Float32Array(cols * rows)
      coarse.width = cols
      coarse.height = rows
      const pad = SPREAD * k
      const fit = Math.min((w - pad * 2) / img.naturalWidth, (h - pad * 2) / img.naturalHeight)
      box = { w: Math.round(img.naturalWidth * fit), h: Math.round(img.naturalHeight * fit), x: 0, y: 0 }
      box.x = Math.round((w - box.w) / 2)
      box.y = Math.round((h - box.h) / 2)
      const unit = b / 4
      const small = document.createElement("canvas")
      small.width = Math.max(1, Math.ceil(box.w / unit))
      small.height = Math.max(1, Math.ceil(box.h / unit))
      const sg = small.getContext("2d", { willReadFrequently: true })
      if (!sg) return
      sg.imageSmoothingQuality = "high"
      sg.drawImage(img, 0, 0, box.w / unit, box.h / unit)
      try {
        samples = { data: sg.getImageData(0, 0, small.width, small.height).data, w: small.width, h: small.height, unit }
      } catch {
        samples = null // another origin without CORS: only the sharp picture can be shown
      }
      setReady(!!samples)
    }

    /** How far the wind has pushed one row, in canvas px. */
    const wind = (y: number, t: number) => {
      const o = options.current
      if (!o.sway || o.reduce) return 0
      const up = clamp((1 - o.still - (y - box.y) / box.h) / (1 - o.still), 0, 1)
      return o.sway * k * Math.pow(up, 1.5) * (Math.sin(t * 1.15 - up * 1.1) * 0.75 + Math.sin(t * 2.7 + up * 2.6) * 0.25)
    }

    /** Average colour of a square of the picture. Returns how much of it is covered. */
    const mean = [0, 0, 0]
    const average = (x: number, y: number, side: number, t: number) => {
      const s = samples!
      const n = Math.max(1, Math.round(side / s.unit))
      const x0 = Math.floor((x - box.x - wind(y + side / 2, t)) / s.unit + 0.5)
      const y0 = Math.floor((y - box.y) / s.unit + 0.5)
      let r = 0, gr = 0, bl = 0, a = 0
      for (let j = y0; j < y0 + n; j++) {
        if (j < 0 || j >= s.h) continue
        for (let i = x0; i < x0 + n; i++) {
          if (i < 0 || i >= s.w) continue
          const p = (j * s.w + i) * 4
          const q = s.data[p + 3]
          r += s.data[p] * q
          gr += s.data[p + 1] * q
          bl += s.data[p + 2] * q
          a += q
        }
      }
      if (a) {
        mean[0] = r / a
        mean[1] = gr / a
        mean[2] = bl / a
      }
      return a / (n * n * 255)
    }

    const draw = (now: number) => {
      frame = 0
      if (dead || !samples || !cg) return
      const o = options.current
      const p = point.current
      const dt = last ? Math.min(0.05, Math.max(0, now - last) / 1000) : 1 / 60
      last = now
      const t = now / 1000
      const w = canvas.width
      const h = canvas.height
      if (o.reduce) {
        for (const s of [p.x, p.y, p.grow]) Object.assign(s, { at: s.to, speed: 0 })
      } else
        for (let i = 0; i < 4; i++) {
          step(p.x, FOLLOW, dt / 4)
          step(p.y, FOLLOW, dt / 4)
          step(p.grow, GROW, dt / 4)
        }
      // Fully grown, the square reaches past the farthest corner from wherever it stands.
      const far = Math.max(p.x.at * w, (1 - p.x.at) * w, p.y.at * h, (1 - p.y.at) * h) * 2 + b * 2
      const grown = Math.max(0, p.grow.at)
      const side = o.size * k * (1 - Math.min(1, grown)) + far * grown
      const left = Math.round(p.x.at * w - side / 2)
      const top = Math.round(p.y.at * h - side / 2)
      const right = Math.round(left + side)
      const bottom = Math.round(top + side)

      // 1. The blocks: whole ones go through a tiny canvas, one pixel each.
      const map = cg.createImageData(cols, rows)
      const broken: number[] = []
      const sharp = new Path2D()
      let busy = false
      for (let j = 0; j < rows; j++) {
        let run = -1
        for (let i = 0; i <= cols; i++) {
          const n = j * cols + i
          let done = false
          if (i < cols) {
            const x = i * b
            const y = j * b
            const inside = x + b > left && x < right && y + b > top && y < bottom
            const pace = 0.6 + chance(i, j, 0) * 0.9
            const v = cells[n]
            const next = o.reduce ? +inside : clamp(v + (inside ? dt / (BREAK * pace) : -dt / (MEND * pace)), 0, 1)
            cells[n] = next
            if (next !== (inside ? 1 : 0)) busy = true
            done = next >= 1
            if (!done && next > 0) broken.push(n)
            // A block cut by the edge of the square is still whole outside of it.
            const cut = done && (x < left || y < top || x + b > right || y + b > bottom)
            if ((next <= 0 || cut) && average(x, y, b, t) > SOLID + LOOSE * chance(i, j, 4)) map.data.set([mean[0], mean[1], mean[2], 255], n * 4)
          }
          if (done && run < 0) run = i
          if (!done && run >= 0) {
            sharp.rect(run * b, j * b, (i - run) * b, b)
            run = -1
          }
        }
      }
      cg.putImageData(map, 0, 0)
      g.clearRect(0, 0, w, h)
      g.imageSmoothingEnabled = false
      g.drawImage(coarse, 0, 0, cols * b, rows * b)

      // 2. The picture itself, in the blocks that are done breaking.
      g.save()
      g.beginPath()
      g.rect(left, top, right - left, bottom - top)
      g.clip()
      g.clip(sharp)
      g.clearRect(left, top, right - left, bottom - top)
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = "high"
      if (!o.sway || o.reduce) g.drawImage(img, box.x, box.y, box.w, box.h)
      else {
        const strip = Math.max(2, Math.round(2 * k))
        const scale = img.naturalHeight / box.h
        for (let y = Math.max(box.y, Math.floor(top)); y < Math.min(box.y + box.h, bottom); y += strip) {
          const tall = Math.min(strip, box.y + box.h - y)
          g.drawImage(img, 0, (y - box.y) * scale, img.naturalWidth, tall * scale, box.x + wind(y + tall / 2, t), y, box.w, tall)
        }
      }
      g.restore()

      // 3. Blocks on their way: four pieces, then sixteen. Most stay in place, some jump out from the middle of the square.
      const crumbs: number[] = []
      for (const n of broken) {
        const i = n % cols
        const j = (n - i) / cols
        const v = cells[n]
        const parts = v < 0.55 ? 2 : 4
        const s = b / parts
        const jump = Math.sin(Math.PI * v) * b * 1.1 * o.scatter
        const cx = i * b + b / 2 - (left + right) / 2
        const cy = j * b + b / 2 - (top + bottom) / 2
        const len = Math.hypot(cx, cy) || 1
        for (let q = 0; q < parts * parts; q++) {
          const x = i * b + (q % parts) * s
          const y = j * b + Math.floor(q / parts) * s
          if (average(x, y, s, t) <= SOLID) continue
          g.fillStyle = `rgb(${mean[0] | 0} ${mean[1] | 0} ${mean[2] | 0})`
          g.fillRect(x, y, s, s)
          if (!o.scatter || chance(i * 9 + q, j, 5) > 0.42) continue
          const throwX = (cx / len) * 0.7 + chance(i * 9 + q, j, 1) * 1.8 - 0.9
          const throwY = (cy / len) * 0.7 + chance(i * 9 + q, j, 2) * 1.8 - 0.9
          crumbs.push(x + throwX * jump, y + throwY * jump, s * 0.9, (mean[0] << 16) | (mean[1] << 8) | mean[2])
        }
      }
      for (let c = 0; c < crumbs.length; c += 4) {
        g.fillStyle = `#${crumbs[c + 3].toString(16).padStart(6, "0")}`
        g.fillRect(crumbs[c], crumbs[c + 1], crumbs[c + 2], crumbs[c + 2])
      }

      // 4. The line around the square. It fades as the focus fills the picture.
      const line = clamp(1 - grown * 2.2, 0, 1)
      if (line > 0) {
        const lw = Math.max(1, Math.round(k))
        g.globalAlpha = line * 0.55
        g.strokeStyle = getComputedStyle(canvas).color
        g.lineWidth = lw
        g.strokeRect(left + lw / 2, top + lw / 2, right - left - lw, bottom - top - lw)
        g.globalAlpha = 1
      }

      const moving = [p.x, p.y, p.grow].some((s) => Math.abs(s.to - s.at) > 0.0004 || Math.abs(s.speed) > 0.002)
      if (seen && (busy || moving || (o.sway && !o.reduce))) frame = requestAnimationFrame(draw)
      else last = 0
    }

    wake.current = () => {
      if (!frame && !dead && seen) frame = requestAnimationFrame(draw)
    }
    const again = () => {
      layout()
      wake.current()
    }
    img.onload = again
    loadReadable(img, src)
    const sizes = new ResizeObserver(again)
    sizes.observe(root)
    const sight = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting
      last = 0
      wake.current()
    })
    sight.observe(root)
    // The line follows the theme.
    const theme = new MutationObserver(() => wake.current())
    for (let el: HTMLElement | null = root; el; el = el.parentElement) theme.observe(el, { attributes: true, attributeFilter: ["class", "data-theme"] })
    return () => {
      dead = true
      cancelAnimationFrame(frame)
      sizes.disconnect()
      sight.disconnect()
      theme.disconnect()
      wake.current = () => {}
    }
  }, [src, pixel])

  const moveTo = (x: number, y: number) => {
    point.current.x.to = clamp(x, 0, 1)
    point.current.y.to = clamp(y, 0, 1)
    wake.current()
  }
  useImperativeHandle(ref, () => ({ moveTo }))

  const follow = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    moveTo((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }
  const nudge = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    const root = rootRef.current
    if (!by || !root) return
    e.preventDefault()
    const { x, y } = point.current
    moveTo(x.to + (by[0] * 28) / root.offsetWidth, y.to + (by[1] * 28) / root.offsetHeight)
  }

  return (
    <button
      ref={rootRef}
      type="button"
      aria-pressed={focused}
      aria-label={`${alt}. Bring the whole picture into focus`}
      className={cn("relative block size-full cursor-crosshair touch-pan-y select-none [-webkit-tap-highlight-color:transparent] focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground/70", className)}
      onPointerMove={follow}
      onPointerDown={follow}
      onKeyDown={nudge}
      onClick={() => {
        if (controlled === undefined) setOwn(!focused)
        onFocusedChange?.(!focused)
      }}
    >
      {/* Shown until the blocks can be drawn, and for good when they can't. */}
      {!ready && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 size-full object-contain" style={{ padding: SPREAD }} />
      )}
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full text-foreground" style={{ color: frameColor }} />
    </button>
  )
}
