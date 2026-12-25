"use client"

// Rebuilt from Tornado Text Reveal by ozzy (https://x.com/ozzyxs1a/status/2081519843161829644). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type TornadoTextProps = {
  /** The paragraph the storm is made of. */
  text: string
  /** Change this number and the storm comes back for another round. */
  run?: number
  /** Called when the last letter has landed. */
  onDone?: () => void
  /** Press and drag to steer the storm through the words. */
  interactive?: boolean
  /** Seconds from the first gust to the last line. */
  duration?: number
  /** How fast the letters turn. */
  spin?: number
  /** Width of the funnel, as a share of the default. */
  size?: number
  /** How many letters skitter along the ground, from 0 to 1. */
  debris?: number
  /** The letters. The theme's text colour when left out. */
  color?: string
  /** Classes for the paragraph: its size, width and line height. */
  textClassName?: string
  /** Classes for the area the storm moves in. */
  className?: string
}

type Letter = {
  char: string
  /** Where it belongs: left edge and baseline. */
  x: number
  y: number
  w: number
  row: number
  /** Its place in the funnel: height from 0 (tip) to 1 (top), angle, and how far off the wall. */
  up: number
  angle: number
  off: number
  ground: boolean
  chance: number
  /** 0 in the storm, 1 in its line. */
  home: number
  /** Only makes the storm thicker. It has no place in the text. */
  dust: boolean
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A paragraph that arrives as a storm. Its letters spin in a funnel that crosses the page, and each one
 * drops into its line as the funnel passes. Press the words and you hold the storm yourself.
 */
export function TornadoText({
  text,
  run = 0,
  onDone,
  interactive = true,
  duration = 5.6,
  spin = 1,
  size = 1,
  debris = 0.12,
  color,
  textClassName,
  className,
}: TornadoTextProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLParagraphElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [settled, setSettled] = useState(false)
  const api = useRef({ start: () => {}, steer: (() => {}) as (x: number | null) => void })
  const latest = useRef({ duration, spin, size, debris, onDone })
  useEffect(() => {
    latest.current = { duration, spin, size, debris, onDone }
  })

  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext("2d")!
    const p = words.current!
    let letters: Letter[] = []
    let [W, H] = [0, 0]
    let font = ""
    let px = 16
    let ink = "#000"
    let block = { left: 0, right: 0 }
    let mode: "idle" | "arrive" | "held" | "leave" = "idle"
    let age = 0
    let clock = Math.random() * 20
    let axis = 0
    let speed = 0
    let hand = 0
    let formed = 0
    let last = 0
    let frame = 0
    let begun = false
    let dust = 1

    const read = () => {
      const box = root.current!.getBoundingClientRect()
      const zoom = box.width / root.current!.offsetWidth || 1
      const dpr = Math.min(devicePixelRatio || 1, 2)
      ;[W, H] = [root.current!.offsetWidth, root.current!.offsetHeight]
      el.width = Math.round(W * dpr)
      el.height = Math.round(H * dpr)
      const css = getComputedStyle(p)
      px = parseFloat(css.fontSize)
      font = `${css.fontStyle} ${css.fontWeight} ${px}px ${css.fontFamily}`
      ink = getComputedStyle(root.current!).color
      g.font = font
      const ascent = g.measureText("x").fontBoundingBoxAscent
      const node = p.firstChild!
      const r = document.createRange()
      const chars = [...node.textContent!]
      const old = letters
      letters = []
      let row = -1
      let lineY = -1e4
      let index = 0
      for (const char of chars) {
        r.setStart(node, index)
        r.setEnd(node, index + char.length)
        index += char.length
        if (!char.trim()) continue
        const q = r.getBoundingClientRect()
        const top = (q.top - box.top) / zoom
        if (Math.abs(top - lineY) > px * 0.5) [row, lineY] = [row + 1, top]
        const kept = old[letters.length]
        letters.push({
          char,
          x: (q.left - box.left) / zoom,
          y: top + ascent,
          w: q.width / zoom,
          row,
          up: kept?.up ?? Math.random(),
          angle: kept?.angle ?? Math.random() * Math.PI * 2,
          off: kept?.off ?? Math.random(),
          ground: false,
          chance: kept?.chance ?? Math.random(),
          home: kept?.home ?? 0,
          dust: false,
        })
      }
      const count = letters.length
      for (let i = 0; i < Math.min(260, count * 0.7); i++) {
        const like = letters[(i * 7) % count]
        const kept = old[count + i]
        letters.push({ ...like, up: kept?.up ?? Math.random(), angle: kept?.angle ?? Math.random() * 7, off: kept?.off ?? Math.random(), chance: kept?.chance ?? Math.random(), home: 0, dust: true })
      }
      const rows = Math.max(1, row)
      for (const l of letters) l.row /= rows
      block = { left: Math.min(...letters.map((l) => l.x)), right: Math.max(...letters.map((l) => l.x + l.w)) }
    }

    const radius = () => Math.min(W * 0.24, H * 0.3) * latest.current.size
    /** Half the width of the funnel at a height: a thin foot, a long throat and a wide mouth. */
    const wide = (u: number) => radius() * (0.06 + 0.4 * u ** 1.15 + 0.54 * u ** 7)

    /** Where it touches down: beside the words, but in sight. */
    const gate = () => Math.max(block.left - radius() * 0.55, Math.min(W * 0.3, radius() * 0.62))
    const draw = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      age += dt
      clock += dt * o.spin
      const R = radius()
      const reach = Math.max(R * 0.62, px * 5)
      const [from, to] = [gate(), block.right + R * 0.4]
      const gather = Math.min(1.1, o.duration * 0.2)

      if (mode === "arrive") {
        formed = Math.min(1, formed + dt / gather)
        const t = clamp((age - gather * 0.85) / (o.duration - gather * 0.85 - 0.6))
        const next = from + (to - from) * (0.75 * t + 0.25 * smooth(t))
        speed = (next - axis) / dt
        axis = next
      } else {
        if (mode === "held") speed += ((hand - axis) * 70 - speed * 13) * dt
        else speed += (W * 1.1 - speed) * Math.min(1, dt * 2.6)
        axis += speed * dt
        formed = Math.min(1, formed + dt * 3)
      }

      const dpr = el.width / W
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, el.width, el.height)
      g.fillStyle = ink
      g.font = font
      let loose = 0
      const settling = age < gather * 0.85 && mode === "arrive"
      const lean = clamp(speed / 900, -0.45, 0.45)
      const floor = H * 0.74
      for (const l of letters) {
        const lag = l.row * px * 2.6 + (l.chance - 0.5) * px * 5
        let goal = 1
        if (l.dust || settling) goal = 0
        else if (mode === "arrive") goal = axis > l.x + lag * 0.6 + px * 1.5 ? 1 : 0
        else if (Math.abs(l.x + l.w / 2 - axis) < reach * (0.75 + l.chance * 0.5)) goal = mode === "held" || (axis < l.x && l.home < 1) ? 0 : 1
        const flight = goal ? 0.62 : 0.5
        l.home = clamp(l.home + ((goal ? 1 : -1) * dt) / flight)
        if (l.home < 1 && !l.dust) loose++

        // Its place in the storm. It climbs slowly and turns faster near the foot.
        const ground = l.chance > 1 - o.debris
        l.up = (l.up + dt * 0.035 * o.spin) % 1
        l.angle += dt * o.spin * (ground ? 0.9 + l.off : 1.7 + 3.4 * (1 - l.up) ** 1.6)
        const front = Math.sin(l.angle) // 1 near, -1 far
        const side = Math.cos(l.angle)
        const u = l.up
        const sway = Math.sin(clock * 0.9 + u * 2.6) * R * 0.1 * u + Math.sin(clock * 2.1 + u * 6) * R * 0.03
        const wall = wide(u) * (0.8 + 0.3 * l.off) + px * 0.25
        const sx = ground ? axis + side * R * (0.6 + 1.5 * l.off) : axis + sway - lean * R * 0.9 * u + side * wall
        const sy = ground ? floor + H * 0.03 + front * H * (0.03 + 0.07 * l.off) - Math.abs(Math.sin(clock * 3 + l.angle * 3)) * px * 0.7 : floor - u * floor * 0.98 + front * wall * 0.13 + px * 0.4
        const near = (front + 1) / 2
        const shownAt = ground ? clamp(formed * 3 - 1.6) : clamp((formed * 1.35 - (1 - u)) * 5)
        const fade = ground ? 0.25 + 0.75 * near : clamp(u * 9) * clamp((1 - u) * 7) * (0.1 + 0.9 * near ** 1.5)

        // Out of the storm in a curve, then straight into the line.
        const t = 1 - (1 - l.home) ** 3
        const bow = Math.sin(Math.PI * l.home) * (l.chance - 0.35) * px * 2.2
        const x = sx + (l.x + l.w / 2 - sx) * t
        const y = sy + (l.y - sy) * t + bow * (1 - t)
        const alpha = (shownAt * fade + (1 - shownAt * fade) * smooth(t)) * (l.dust ? dust * 0.8 : 1)
        if (alpha < 0.02) continue
        const big = (ground ? 0.8 + 0.4 * near : 0.55 + 0.72 * near) * (1 - t) + t
        const thin = (0.55 + 0.7 * Math.abs(front)) * (1 - t) + t
        const slant = side * front * -0.5 * (1 - t)
        g.globalAlpha = alpha
        g.setTransform(dpr * big * thin, 0, dpr * big * slant, dpr * big, dpr * x, dpr * y)
        g.fillText(l.char, -l.w / 2, 0)
      }
      g.globalAlpha = 1
      const total = letters.reduce((sum, l) => sum + (l.dust ? 0 : 1), 0)
      dust += ((mode === "held" ? 1 : clamp((loose / total) * 1.4)) - dust) * Math.min(1, dt * 5)
      if (!loose && dust < 0.03 && mode !== "held") {
        mode = "idle"
        frame = 0
        setSettled(true)
        // The real words take over, so the canvas can go.
        requestAnimationFrame(() => requestAnimationFrame(() => mode === "idle" && g.clearRect(0, 0, 1e5, 1e5)))
        o.onDone?.()
        return
      }
      frame = requestAnimationFrame(draw)
    }
    const go = () => {
      setSettled(false)
      cancelAnimationFrame(frame)
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    api.current = {
      start: () => {
        if (reduce) return setSettled(true)
        // Words already on the page are lifted into the new storm.
        mode = "arrive"
        age = 0
        formed = letters.some((l) => l.home > 0) ? 0.8 : 0.3
        dust = formed > 0.5 ? 0 : 1
        axis = gate()
        go()
      },
      steer: (x) => {
        if (reduce) return
        if (x === null) {
          if (mode === "held") mode = "leave"
          return
        }
        hand = x
        if (mode === "held") return
        if (mode === "idle") [axis, speed, formed] = [x, 0, 0.6]
        mode = "held"
        go()
      },
    }

    let gone = false
    document.fonts.ready.then(() => {
      if (gone) return
      const seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || begun) return
        begun = true
        read()
        api.current.start()
      })
      seen.observe(root.current!)
      stop.push(() => seen.disconnect())
    })
    const stop: (() => void)[] = []
    const watch = new ResizeObserver(() => begun && read())
    watch.observe(root.current!)
    // The words have a 1 ms colour transition, so a theme switch announces itself.
    const theme = () => (ink = getComputedStyle(root.current!).color)
    root.current!.addEventListener("transitionend", theme)
    const host = root.current!
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      host.removeEventListener("transitionend", theme)
      stop.forEach((f) => f())
    }
  }, [text, reduce])

  const first = useRef(run)
  useEffect(() => {
    if (first.current === run) return
    first.current = run
    api.current.start()
  }, [run])

  const steer = (e: { clientX: number }) => {
    const box = root.current!.getBoundingClientRect()
    api.current.steer(((e.clientX - box.left) / box.width) * root.current!.offsetWidth)
  }
  return (
    <div
      ref={root}
      className={cn("relative isolate overflow-clip text-foreground [transition:color_1ms]", interactive && "cursor-grab touch-pan-y select-none active:cursor-grabbing", className)}
      style={{ color } as CSSProperties}
      onPointerDown={(e) => {
        if (!interactive || e.button || (e.target as Element).closest("button")) return
        e.currentTarget.setPointerCapture(e.pointerId)
        steer(e)
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && steer(e)}
      onPointerUp={() => api.current.steer(null)}
      onPointerCancel={() => api.current.steer(null)}
    >
      <p ref={words} className={cn("relative", textClassName, !settled && "opacity-0")}>
        {text}
      </p>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      {interactive && (
        <button type="button" onClick={() => api.current.start()} className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:left-3 focus-visible:rounded-full focus-visible:bg-foreground focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:text-background">
          Play again
        </button>
      )}
    </div>
  )
}
