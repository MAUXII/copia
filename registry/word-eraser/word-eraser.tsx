"use client"

// Rebuilt from an eraser that crumbles words by Ann Nguyen (https://x.com/ann_nnng/status/2124389917262283017).
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type WordEraserHandle = {
  /** Sends every fallen letter back to its place. */
  restore: () => void
}

export type WordEraserProps = {
  /** The note. Wrap words in ==double equals== to run a highlighter over them. */
  text: string
  /** Size of the handwriting, in px. */
  fontSize?: number
  /** Any handwriting font. */
  fontFamily?: string
  /** Label of the button that puts the letters back. */
  restoreLabel?: string
  /** Called whenever letters fall or return, with how many are off the page. */
  onErasedChange?: (erased: number, total: number) => void
  /** Gives you `restore()`. */
  ref?: Ref<WordEraserHandle>
  /** The sheet. Defaults to an off-white, and to a dark grey in the dark theme. */
  paperColor?: string
  /** The handwriting. Defaults to near black, and to a soft white in the dark theme. */
  inkColor?: string
  /** Highlighter colours, used in turn. */
  highlightColors?: string[]
  /** The eraser's card sleeve. */
  sleeveColor?: string
  /** The eraser itself. */
  rubberColor?: string
  /** Classes for the sheet. Set its size here. */
  className?: string
}

const HOME = 0 // written on the page
const FALLING = 1
const PILED = 2
const RETURNING = 3

type Letter = {
  char: string
  w: number
  /** Where it is written. */
  hx: number
  hy: number
  hr: number
  x: number
  y: number
  r: number
  vx: number
  vy: number
  vr: number
  state: number
  /** Its spot in the pile. */
  tx: number
  ty: number
  bin: number
  /** Flight home: where it started, a point it bends toward, and its clock. */
  from: [number, number, number]
  bend: [number, number]
  t: number
  /** How far the rubber reaches for it: a few survive every stroke. */
  luck: number
}
type Mark = { x0: number; x1: number; y: number; color: number }
type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })

const W = 60 // eraser, px
const H = 104
const D = 22
const U = 3 // it is built this many times larger and scaled down, so browsers keep its print sharp in 3D
const TIP = 40 // from its middle to the middle of the rubber
const REACH = 20 // how close to the tip a letter has to be
const REST = -11 // degrees, lying on the page
const HELD = -64 // and in the hand, rubber first
const BIN = 5 // the pile is a row of columns this wide
const GRAIN = 5.6 // each letter raises its column by this
const SLOPE = 6.2 // and rolls on when the next one is this much lower
const HIGHLIGHTS = ["#ff9ccf", "#ffc27a", "#a5efa0", "#9ad4ff", "#fff15c"]

/** The same "random" numbers every time, so the handwriting does not change between visits. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/**
 * A handwritten note and an eraser you can pick up. Rub it over the words and the letters come
 * loose, pour down the page and pile up at the bottom. Press the pile to put one back, or the
 * button for all of them.
 */
export function WordEraser({
  text,
  fontSize = 24,
  fontFamily = 'var(--font-caveat), "Segoe Print", "Bradley Hand", cursive',
  restoreLabel = "Put the words back",
  onErasedChange,
  ref,
  paperColor,
  inkColor,
  highlightColors = HIGHLIGHTS,
  sleeveColor = "#cf3f36",
  rubberColor = "#f7f2e8",
  className,
}: WordEraserProps) {
  const reduce = useReducedMotion()
  const sheet = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const eraser = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLSpanElement>(null)
  const shadow = useRef<HTMLSpanElement>(null)
  const smudge = useRef<HTMLSpanElement>(null)
  const [erased, setErased] = useState(0)
  const [away, setAway] = useState(false)
  const plain = text.replaceAll("==", "")
  const colors = highlightColors.join()

  const latest = useRef({ onErasedChange, reduce })
  useEffect(() => {
    latest.current = { onErasedChange, reduce }
  })

  /** Everything that moves lives here, outside React. */
  const world = useMemo(() => {
    const letters: Letter[] = []
    const marks: Mark[] = []
    const s = {
      x: spring(0, 900, 50),
      y: spring(0, 900, 50),
      turn: spring(REST, 240, 19),
      lift: spring(0, 300, 24),
    }
    const size = { w: 0, h: 0, font: "", x: 0 }
    const rest = { x: 0, y: 0 }
    let heights: number[] = []
    let held = false
    let tip: [number, number] | null = null
    let dirt = 0
    let frame = 0
    let last = 0
    let gone = 0

    const report = () => {
      const n = letters.reduce((sum, l) => sum + (l.state === FALLING || l.state === PILED ? 1 : 0), 0)
      if (n === gone) return
      gone = n
      setErased(n)
      latest.current.onErasedChange?.(n, letters.length)
    }

    /** Writes the note on the sheet, line by line. */
    const write = (source: string, fontPx: number) => {
      const c = canvas.current
      const ctx = c?.getContext("2d")
      if (!c || !ctx) return
      const dpr = Math.min(3, window.devicePixelRatio || 1) * 1.5
      size.w = c.clientWidth
      size.h = c.clientHeight
      c.width = Math.round(size.w * dpr)
      c.height = Math.round(size.h * dpr)
      size.font = `${fontPx}px ${getComputedStyle(c).fontFamily}`
      ctx.font = size.font
      size.x = fontPx * 0.36 // height of a small letter
      const random = seeded(7)
      const wide = (char: string) => ctx.measureText(char).width
      const space = wide(" ") * 1.15
      const left = fontPx * 1.1
      const right = size.w - fontPx * 1.1
      const lead = fontPx * 1.3

      letters.length = 0
      marks.length = 0
      heights = Array.from({ length: Math.ceil(size.w / BIN) }, () => 0)
      let x = left + random() * 6
      let y = fontPx * 1.75
      let drift = 0
      let color = -1
      let lit = false
      let open: Mark | null = null
      source.split(/(==)/).forEach((run) => {
        if (run === "==") {
          lit = !lit
          if (lit) color++
          open = null
          return
        }
        run.split(/(\s+)/).forEach((word) => {
          if (!word) return
          if (/^\s+$/.test(word)) {
            x += space
            return
          }
          const width = [...word].reduce((sum, char) => sum + wide(char), 0)
          if (x + width > right && x > left + 12) {
            x = left + random() * fontPx * 0.4
            y += lead
            drift = 0
            open = null
          }
          drift = drift * 0.5 + (random() - 0.5) * 2
          if (lit) {
            open ??= marks[marks.push({ x0: x, x1: x, y, color }) - 1]
            open.x1 = x + width
          }
          for (const char of word) {
            const w = wide(char)
            const hx = x + w / 2
            const hy = y + drift + (random() - 0.5) * 0.9 - size.x / 2
            const hr = (random() - 0.5) * 0.09
            letters.push({
              char, w, hx, hy, hr, x: hx, y: hy, r: hr, vx: 0, vy: 0, vr: 0, state: HOME,
              tx: 0, ty: 0, bin: 0, from: [0, 0, 0], bend: [0, 0], t: 0, luck: 0.72 + random() * 0.42,
            })
            x += w
          }
        })
      })
      rest.x = W * 0.22
      rest.y = size.h - H * 0.62
      if (!held) {
        s.x.x = s.x.to = rest.x
        s.y.x = s.y.to = rest.y
      }
      report()
      wake()
    }

    /** Finds a letter its place: it rolls down the pile until it lies on something level. */
    const settle = (l: Letter) => {
      const end = heights.length - 3
      let b = Math.max(2, Math.min(end, Math.round(l.x / BIN)))
      for (let i = 0; i < heights.length; i++) {
        const side = Math.random() < 0.5 ? -1 : 1
        const next = [b + side, b - side].find((n) => n >= 2 && n <= end && heights[b] - heights[n] > SLOPE * 0.5)
        if (next === undefined) break
        b = next
      }
      l.bin = b
      l.tx = b * BIN + (Math.random() - 0.5) * BIN
      l.ty = size.h - 5 - heights[b]
      heights[b] += GRAIN
      l.state = PILED
      l.vr = 0
    }

    const sendHome = (l: Letter, delay: number) => {
      if (l.state === PILED) heights[l.bin] = Math.max(0, heights[l.bin] - GRAIN)
      const mid = size.w / 2
      l.from = [l.x, l.y, l.r % (Math.PI * 2)]
      l.bend = [mid + (Math.random() - 0.5) * 90, l.hy + (l.y - l.hy) * 0.12 + 14]
      l.t = -delay
      l.state = RETURNING
    }

    const restore = () => {
      const out = letters.filter((l) => l.state === FALLING || l.state === PILED)
      // The top of the page fills first, and the top of the pile goes first.
      const heap = [...out].sort((a, b) => a.y - b.y)
      const order = [...out].sort((a, b) => out.indexOf(a) + heap.indexOf(a) - out.indexOf(b) - heap.indexOf(b))
      order.forEach((l, i) => sendHome(l, (i / Math.max(24, out.length)) * 1.05))
      report()
      wake()
    }

    /** Puts back the letter at the top of the pile near a point. */
    const pick = (x: number, y: number) => {
      const near = letters.filter((l) => l.state === PILED && Math.hypot(l.x - x, l.y - y) < 24).sort((a, b) => a.y - b.y)[0]
      if (!near) return false
      sendHome(near, 0)
      report()
      wake()
      return true
    }
    const overPile = (x: number, y: number) => letters.some((l) => l.state === PILED && Math.hypot(l.x - x, l.y - y) < 12)

    const step = (q: Spring, dt: number) => {
      if (latest.current.reduce) {
        q.x = q.to
        q.v = 0
        return
      }
      for (let i = 0; i < 4; i++) {
        q.v += ((q.k * (q.to - q.x) - q.c * q.v) * dt) / 4
        q.x += (q.v * dt) / 4
      }
    }

    const rub = () => {
      const a = (s.turn.x * Math.PI) / 180
      const now: [number, number] = [s.x.x + Math.sin(a) * TIP, s.y.x - Math.cos(a) * TIP]
      const was = tip ?? now
      tip = now
      const dx = now[0] - was[0]
      const dy = now[1] - was[1]
      const length = dx * dx + dy * dy || 1
      for (const l of letters) {
        if (l.state !== HOME) continue
        // Distance to the whole stroke since the last frame, so a fast one leaves no gaps.
        const k = Math.max(0, Math.min(1, ((l.x - was[0]) * dx + (l.y - was[1]) * dy) / length))
        if (Math.hypot(l.x - was[0] - dx * k, l.y - was[1] - dy * k) > REACH * l.luck + 3) continue
        dirt = Math.min(1, dirt + 0.012)
        l.state = FALLING
        l.vx = Math.max(-160, Math.min(160, s.x.v * 0.16)) + (Math.random() - 0.5) * 120
        l.vy = Math.max(-120, Math.min(80, s.y.v * 0.1)) - Math.random() * 70
        l.vr = (Math.random() - 0.5) * 14
        if (latest.current.reduce) {
          l.x = size.w / 2 + (Math.random() - 0.5) * 12
          settle(l)
          l.x = l.tx
          l.y = l.ty
          l.r = Math.random() * 6
        }
      }
    }

    const move = (dt: number) => {
      let busy = false
      const mid = size.w / 2
      letters.forEach((l, i) => {
        if (l.state === FALLING) {
          busy = true
          // Everything drifts into one thin stream over the middle of the page.
          l.vx += ((mid + Math.sin(i * 12.9) * 5 - l.x) * 26 - l.vx * 6.5) * dt
          l.vy = Math.min(560, l.vy + 780 * dt)
          l.x += l.vx * dt
          l.y += l.vy * dt
          l.r += l.vr * dt
          const b = Math.max(0, Math.min(heights.length - 1, Math.round(l.x / BIN)))
          if (l.y > size.h - 5 - heights[b]) settle(l)
        } else if (l.state === PILED) {
          const dx = l.tx - l.x
          const dy = l.ty - l.y
          if (Math.abs(dx) + Math.abs(dy) < 0.1) return
          busy = true
          const k = 1 - Math.exp(-dt * 16)
          l.x += dx * k
          l.y += dy * k
          l.r += dx * k * 0.12 // it rolls as it slides
        } else if (l.state === RETURNING) {
          busy = true
          l.t += dt
          if (l.t < 0 && !latest.current.reduce) return
          const p = latest.current.reduce ? 1 : Math.min(1, l.t / 0.8)
          const e = p < 0.5 ? 2 * p * p : 1 - (1 - p) ** 3 * 2 // leaves fast, lands softly
          const q = 1 - e
          const sway = Math.sin(l.t * 9 + i) * 7 * q * e * 2
          l.x = q * q * l.from[0] + 2 * q * e * l.bend[0] + e * e * l.hx + sway
          l.y = q * q * l.from[1] + 2 * q * e * l.bend[1] + e * e * l.hy
          l.r = l.from[2] * q + l.hr * e
          if (p >= 1) {
            l.state = HOME
            l.x = l.hx
            l.y = l.hy
            l.r = l.hr
          }
        }
      })
      return busy
    }

    const paint = () => {
      const c = canvas.current
      const ctx = c?.getContext("2d")
      if (!c || !ctx || !size.w) return
      const style = getComputedStyle(c)
      const scale = c.width / size.w
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, size.w, size.h)
      const inks = c.dataset.marks?.split(",") ?? []
      ctx.globalAlpha = Number(style.getPropertyValue("--mark")) || 0.8
      const half = size.x
      for (const m of marks) {
        ctx.fillStyle = inks[m.color % inks.length]
        ctx.beginPath()
        ctx.moveTo(m.x0 - 2, m.y - half * 1.95)
        ctx.lineTo(m.x1 + 6, m.y - half * 2.1)
        ctx.lineTo(m.x1 + 2, m.y + half * 0.62)
        ctx.lineTo(m.x0 - 6, m.y + half * 0.75)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = style.color
      ctx.font = size.font
      for (const l of letters) {
        const cos = Math.cos(l.r) * scale
        const sin = Math.sin(l.r) * scale
        ctx.setTransform(cos, sin, -sin, cos, l.x * scale, l.y * scale)
        ctx.fillText(l.char, -l.w / 2, size.x / 2)
      }

      const lift = Math.max(0, s.lift.x)
      const sway = Math.max(-9, Math.min(9, s.x.v * 0.012))
      if (eraser.current) eraser.current.style.transform = `translate3d(${s.x.x}px, ${s.y.x}px, 0)`
      if (body.current) {
        body.current.style.transform = `translateY(${-lift * 5}px) scale(${1 + lift * 0.05}) rotateX(${13 + lift * 9}deg) rotateY(${-13 - lift * 11}deg) rotateZ(${s.turn.x + sway}deg) scale3d(${1 / U}, ${1 / U}, ${1 / U})`
      }
      if (shadow.current) {
        shadow.current.style.transform = `translate(${9 + lift * 17}px, ${9 + lift * 17}px) rotate(${s.turn.x + sway}deg)`
        shadow.current.style.filter = `blur(${4 + lift * 5}px)`
      }
      if (smudge.current) smudge.current.style.opacity = String(0.25 + dirt * 0.75)
    }

    const tick = (now: number) => {
      const dt = Math.max(0.001, Math.min(1 / 30, (now - last) / 1000))
      last = now
      Object.values(s).forEach((q) => step(q, dt))
      if (held) rub()
      const busy = move(dt)
      report()
      paint()
      const still = Object.values(s).every((q) => Math.abs(q.to - q.x) < 0.02 && Math.abs(q.v) < 0.05)
      frame = held || busy || !still ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }

    return {
      write,
      restore,
      pick,
      overPile,
      wake,
      get held() {
        return held
      },
      grab() {
        held = true
        tip = null
        s.turn.to = HELD
        s.lift.to = 1
        setAway(true)
        wake()
      },
      to(x: number, y: number) {
        s.x.to = Math.max(-10, Math.min(size.w + 26, x))
        s.y.to = Math.max(-6, Math.min(size.h + 10, y))
        wake()
      },
      by(dx: number, dy: number) {
        this.to(s.x.to + dx, s.y.to + dy)
      },
      drop() {
        if (!held) return
        held = false
        s.x.to = rest.x
        s.y.to = rest.y
        // The way back is a glide, not a snap.
        for (const q of [s.x, s.y]) [q.k, q.c] = [170, 24]
        s.turn.to = REST
        s.lift.to = 0
        setAway(false)
        wake()
      },
      follow() {
        for (const q of [s.x, s.y]) [q.k, q.c] = [900, 50]
      },
      stop() {
        cancelAnimationFrame(frame)
        frame = 0
      },
    }
  }, [])

  useImperativeHandle(ref, () => ({ restore: world.restore }), [world])

  // Write the note once its font is there, and again when the sheet changes size.
  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let live = true
    let width = 0
    let height = 0
    const observer = new ResizeObserver(() => {
      if (c.clientWidth === width && c.clientHeight === height) return
      width = c.clientWidth
      height = c.clientHeight
      world.write(text, fontSize)
    })
    void document.fonts
      .load(`${fontSize}px ${getComputedStyle(c).fontFamily}`, plain)
      .catch(() => [])
      .then(() => live && observer.observe(c))
    return () => {
      live = false
      observer.disconnect()
      world.stop()
    }
  }, [world, text, plain, fontSize, fontFamily])

  // The canvas reads its colours from CSS, so it repaints when they change.
  useEffect(() => {
    world.wake()
    const observer = new MutationObserver(() => world.wake())
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"], subtree: true })
    return () => observer.disconnect()
  }, [world, inkColor, colors])

  /** Pointer position on the sheet, whatever scale the page puts it at. */
  const local = (event: { clientX: number; clientY: number }): [number, number] => {
    const box = sheet.current!.getBoundingClientRect()
    const k = sheet.current!.offsetWidth / box.width
    return [(event.clientX - box.left) * k, (event.clientY - box.top) * k]
  }

  const grip = useRef<AbortController>(null)
  useEffect(() => () => grip.current?.abort(), [])
  const onGrab = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    const id = event.pointerId
    // A second pointer takes the eraser over from the first.
    grip.current?.abort()
    const release = (grip.current = new AbortController())
    world.follow()
    world.grab()
    world.to(...local(event))
    const end = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== id) return
      release.abort()
      world.drop()
    }
    addEventListener("pointermove", (e) => e.pointerId === id && world.to(...local(e)), { signal: release.signal })
    addEventListener("pointerup", end, { signal: release.signal })
    addEventListener("pointercancel", end, { signal: release.signal })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (step) {
      event.preventDefault()
      world.follow()
      if (!world.held) world.grab()
      world.by(step[0] * 18, step[1] * 18)
    } else if (event.key === "Escape") world.drop()
  }

  const face: CSSProperties = { position: "absolute", backfaceVisibility: "hidden" }

  return (
    <div
      ref={sheet}
      className={cn(
        "relative h-[270px] w-[430px] max-w-full rounded-[3px] bg-[var(--sheet)] text-[var(--ink)] shadow-[0_1px_1px_rgb(0_0_0/.08),0_18px_30px_-16px_rgb(0_0_0/.35)] select-none [--ink:#16171a] [--mark:.85] [--sheet:#f3f2ef] dark:shadow-[0_1px_0_rgb(255_255_255/.05)_inset,0_22px_34px_-16px_rgb(0_0_0/.9)] dark:[--ink:#efece4] dark:[--mark:.44] dark:[--sheet:#262627]",
        className,
      )}
      style={{ "--sheet": paperColor, "--ink": inkColor } as CSSProperties}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[3px] bg-linear-to-br from-white/25 via-transparent to-black/[.05] dark:from-white/[.05] dark:to-black/20" />
      <p className="sr-only">{plain}</p>
      <canvas
        ref={canvas}
        aria-hidden
        data-marks={colors}
        className="absolute inset-0 size-full"
        style={{ fontFamily }}
        onPointerMove={(event) => {
          event.currentTarget.style.cursor = world.overPile(...local(event)) ? "pointer" : ""
        }}
        onPointerDown={(event) => world.pick(...local(event))}
      />
      {/* The dent it leaves on the page while it is away. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[3px]">
        <span
          className="absolute rounded-[5px] rounded-t-[22px] bg-black/[.045] shadow-[inset_1px_2px_3px_rgb(0_0_0/.12)] transition-opacity duration-300 dark:bg-black/20"
          style={{ width: W, height: H, left: -W * 0.28, bottom: H * 0.12, rotate: `${REST}deg`, opacity: away ? 1 : 0 }}
        />
      </span>
      <button
        type="button"
        inert={!erased}
        onClick={world.restore}
        className="absolute right-3.5 bottom-3 cursor-pointer rounded-full bg-[var(--ink)] px-3.5 pt-1 pb-1.5 text-[17px] leading-none text-[var(--sheet)] outline-none transition-[opacity,translate,scale] duration-300 ease-[cubic-bezier(.23,1,.32,1)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sheet)] active:scale-[.97] motion-reduce:transition-none"
        style={{ fontFamily, opacity: erased ? 1 : 0, translate: erased ? "0 0" : "0 8px" }}
      >
        {restoreLabel}
      </button>
      <button
        ref={eraser}
        type="button"
        aria-label="Eraser. Rub out words with the arrow keys, Escape puts it down"
        onPointerDown={onGrab}
        onKeyDown={onKeyDown}
        onBlur={world.drop}
        className="group absolute top-0 left-0 size-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        style={{ transform: `translate3d(${W * 0.22}px, calc(${270 - H * 0.62}px), 0)` }}
      >
        <span
          ref={shadow}
          className="absolute rounded-[6px] rounded-t-[24px] bg-black opacity-30 dark:opacity-60"
          style={{ width: W, height: H, left: -W / 2, top: -H / 2 }}
        />
        <span className="absolute" style={{ width: W, height: H, left: -W / 2, top: -H / 2, perspective: 620 }}>
          <span
            ref={body}
            className="absolute [transform-style:preserve-3d]"
            style={{
              width: W * U,
              height: H * U,
              left: (W - W * U) / 2,
              top: (H - H * U) / 2,
              transform: `rotateX(13deg) rotateY(-13deg) rotateZ(${REST}deg) scale3d(${1 / U}, ${1 / U}, ${1 / U})`,
            }}
          >
            <Rubber color={rubberColor} smudge={smudge} />
            <Sleeve color={sleeveColor} face={face} />
          </span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {erased && !away ? `${erased} letters rubbed out` : ""}
      </span>
    </div>
  )
}

const SLICES = 19

/** The rubber: a rounded slab, built from thin slices so its edge has real thickness when it turns. */
function Rubber({ color, smudge }: { color: string; smudge: Ref<HTMLSpanElement> }) {
  const depth = (D - 4) * U
  return (
    <>
      {Array.from({ length: SLICES }, (_, i) => {
        const front = i === SLICES - 1
        const z = (i / (SLICES - 1) - 0.5) * depth
        // The first and last slices are a touch smaller: that is the worn, rounded edge.
        const inset = U * (front || i === 0 ? 1.6 : i === SLICES - 2 || i === 1 ? 0.6 : 0)
        return (
          <span
            key={i}
            className="absolute overflow-hidden"
            style={{
              left: 3 * U + inset,
              right: 3 * U + inset,
              top: inset,
              height: 48 * U,
              borderRadius: `${26 * U}px ${26 * U}px 0 0 / ${23 * U}px ${23 * U}px 0 0`,
              transform: `translateZ(${z}px)`,
              background: front
                ? `radial-gradient(120% 90% at 30% 12%, rgb(255 255 255 / .85), transparent 55%), linear-gradient(100deg, transparent 60%, rgb(60 45 25 / .16)), ${color}`
                : `color-mix(in oklab, ${color} ${64 + i * 1.5}%, #5d5140)`,
            }}
          >
            {front ? (
              // Graphite picked up by the tip; darker the more it rubs out.
              <span
                ref={smudge}
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(38% 26% at 42% 6%, rgb(40 40 46 / .62), transparent 72%), radial-gradient(26% 20% at 74% 14%, rgb(40 40 46 / .42), transparent 75%), radial-gradient(18% 14% at 18% 24%, rgb(40 40 46 / .32), transparent 75%)",
                }}
              />
            ) : null}
          </span>
        )
      })}
    </>
  )
}

/** The printed card sleeve: an open box around the lower part. */
function Sleeve({ color, face }: { color: string; face: CSSProperties }) {
  const [w, d, top] = [W * U, D * U, 32 * U]
  const tall = H * U - top
  const dark = (keep: number) => `color-mix(in oklab, ${color} ${keep}%, #1a0808)`
  return (
    <>
      <span style={{ ...face, left: 0, top, width: w, height: tall, transform: `rotateY(180deg) translateZ(${d / 2}px)`, background: dark(60) }} />
      <span style={{ ...face, left: w - d / 2, top, width: d, height: tall, transform: "rotateY(90deg)", background: `linear-gradient(90deg, ${dark(70)}, ${dark(52)})` }} />
      <span style={{ ...face, left: -d / 2, top, width: d, height: tall, transform: "rotateY(-90deg)", background: `linear-gradient(90deg, ${dark(74)}, ${dark(88)})` }} />
      <span style={{ ...face, left: 0, top: H * U - d / 2, width: w, height: d, transform: "rotateX(-90deg)", background: `linear-gradient(180deg, ${dark(62)}, ${dark(42)})` }} />
      <span className="overflow-hidden" style={{ ...face, left: 0, top, width: w, height: tall, transform: `translateZ(${d / 2}px)`, borderRadius: U, background: color }}>
        <svg viewBox={`0 0 ${W} ${tall / U}`} aria-hidden className="absolute inset-0 size-full">
          {/* A small print of our own: sun and swell on a cream band. */}
          {Array.from({ length: 60 }, (_, i) => {
            const x = (i % 6) * 10.6 + (Math.floor(i / 6) % 2 ? 5.3 : 0) + 1.5
            return <circle key={i} cx={x} cy={Math.floor(i / 6) * 7.4 + 3} r={0.75} fill="#fff" opacity={0.28} />
          })}
          <rect x="14" width="32" height={tall / U} fill="#f8f1df" />
          <path d={`M14 0V${tall / U}M46 0V${tall / U}`} stroke="#d5a03f" strokeWidth={1.1} />
          <circle cx="30" cy="47" r="8.5" fill={color} />
          <path d={`M14 50c5-4 9-4 16 0s11 4 16 0v${tall / U - 50}H14z`} fill="#24468f" />
          <path d="M14 56c5-4 9-4 16 0s11 4 16 0M14 61.5c5-4 9-4 16 0s11 4 16 0M14 67c5-4 9-4 16 0s11 4 16 0" fill="none" stroke="#f8f1df" strokeWidth={1.3} />
          <g fill="none" stroke="#a8741d" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
            <path d="M26 9.5c-1.5-1.6-5-1.300-5 .7 0 2.300 5.200 1.300 5.200 3.700 0 2.100-3.900 2.400-5.400.6M34.500 8.700a3.600 3.600 0 1 0 .1 0M21.500 29.800v-6.200c0-2.200 1.400-3 3.300-2.600M19.700 24.800h4.600M35.500 20.600v6.600c0 2 1 2.700 2.800 2.300M33.200 23.300h4.900" />
          </g>
        </svg>
        {/* Light from the upper left, and the shade of the fold. */}
        <span className="absolute inset-0 bg-linear-to-br from-white/35 via-transparent via-45% to-black/25" />
        <span className="absolute inset-x-0 top-0 h-0.5 bg-white/60" />
      </span>
    </>
  )
}
