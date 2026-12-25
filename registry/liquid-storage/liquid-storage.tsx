"use client"

// Rebuilt from the liquid storage bar by Alim Joldaspayev (https://x.com/alimdesigner_/status/2111076529421635891). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Trash2, Undo2 } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LiquidStorageItem = {
  id: string
  label: string
  /** How much it takes, in the same unit as `total`. */
  size: number
  color: string
  /** The Clean up button empties it. */
  junk?: boolean
}

export type LiquidStorageProps = {
  /** What is in there, from left to right. */
  items: LiquidStorageItem[]
  /** How much fits. */
  total: number
  /** Written after the numbers. */
  unit?: string
  title?: string
  /** Ids that are emptied. Leave it out and the piece keeps its own list. */
  emptied?: string[]
  /** Called when something is emptied or poured back. */
  onEmptiedChange?: (emptied: string[]) => void
  /** Id of the part that is lifted, as if the pointer were on it. */
  active?: string | null
  /** Tilts the bar, from -1 to 1. Tie it to a scroll or a phone's lean. */
  tilt?: number
  /** How much the liquid moves, 0 to 2. */
  slosh?: number
  /** How thick the liquid is. High stops the waves sooner. */
  thickness?: number
  /** Space that was won back. */
  freedColor?: string
  /** Words and lines. The theme's text colour when left out. */
  textColor?: string
  className?: string
}

const COLUMNS = 96
const STEP = 1 / 120
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
type Drop = { x: number; y: number; vx: number; vy: number; r: number; color: string }

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** A number that rolls to its new value. */
function Roll({ value, digits }: { value: number; digits: number }) {
  const reduce = useStill()
  const el = useRef<HTMLSpanElement>(null)
  const now = useRef(value)
  useEffect(() => {
    let frame = 0
    const from = now.current
    const start = performance.now()
    const step = (t: number) => {
      const p = reduce ? 1 : Math.min(1, (t - start) / 700)
      now.current = from + (value - from) * (1 - (1 - p) ** 3)
      if (el.current) el.current.textContent = now.current.toFixed(digits)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, digits, reduce])
  return (
    <>
      <span ref={el} aria-hidden className="tabular-nums">
        {value.toFixed(digits)}
      </span>
      <span className="sr-only">{value.toFixed(digits)}</span>
    </>
  )
}

/**
 * A storage bar filled with liquid. Drag it and the colours slosh and spill, point at one and it swells
 * out of the rest, clean up and it drains away while the others flow into its place.
 */
export function LiquidStorage({
  items,
  total,
  unit = "GB",
  title = "Storage",
  emptied: emptiedProp,
  onEmptiedChange,
  active: activeProp,
  tilt = 0,
  slosh = 1,
  thickness = 1,
  freedColor = "#22a55b",
  textColor,
  className,
}: LiquidStorageProps) {
  const reduce = useStill()
  const [ownEmptied, setOwnEmptied] = useState<string[]>([])
  const [near, setNear] = useState<string | null>(null)
  const emptied = emptiedProp ?? ownEmptied
  const isOut = (id: string) => emptied.includes(id)
  const wanted = near ?? activeProp ?? null
  const active = wanted && !isOut(wanted) ? wanted : null
  const used = items.reduce((sum, i) => sum + (isOut(i.id) ? 0 : i.size), 0)
  const full = items.reduce((sum, i) => sum + i.size, 0)
  const junk = items.filter((i) => i.junk).map((i) => i.id)
  const cleaned = junk.length > 0 && junk.every(isOut)

  const tray = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stand = useRef<HTMLDivElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const wake = useRef<() => void>(() => {})
  /** Where the hand has pulled the bar, and the push the liquid still has to feel. */
  const hand = useRef({ id: -1, from: 0, x: 0, to: 0, push: 0, stir: null as null | { x: number; v: number } })
  const latest = useRef({ items, emptied, active, used, total, tilt, slosh, thickness, reduce })
  useEffect(() => {
    latest.current = { items, emptied, active, used, total, tilt, slosh, thickness, reduce }
    wake.current()
  })
  // Falls down a little when something leaves or comes back.
  const splash = useRef<string[]>([])
  const before = useRef(emptied)
  useEffect(() => {
    splash.current.push(...items.map((i) => i.id).filter((id) => before.current.includes(id) !== emptied.includes(id)))
    before.current = emptied
    wake.current()
  }, [emptied, items])

  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext("2d")!
    const y = new Float32Array(COLUMNS) // height above the resting line, in px
    const v = new Float32Array(COLUMNS)
    let shift = 0 // how far the liquid leans sideways at its top
    let shiftV = 0
    let level = -1
    let widths: { id: string; w: number; v: number; lit: number; lift: number; liftV: number }[] = []
    let drops: Drop[] = []
    let carX = 0
    let carV = 0
    let frame = 0
    let last = 0
    let owed = 0
    let sat = 0
    let lastTilt = latest.current.tilt

    const draw = (now: number) => {
      const o = latest.current
      stand.current!.hidden = true
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      const css = getComputedStyle(el)
      const ink = css.color
      const pad = 14 // room above and beside for drops
      const W = el.clientWidth - pad * 2
      const H = el.clientHeight - pad * 2
      const h = hand.current
      const gain = o.reduce ? 0 : o.slosh
      if (widths.length !== o.items.length || widths.some((w, i) => w.id !== o.items[i].id)) {
        widths = o.items.map((i) => ({ id: i.id, w: o.emptied.includes(i.id) ? 0 : i.size / (o.used || 1), v: 0, lit: 1, lift: 0, liftV: 0 }))
      }
      const goalLevel = H * clamp(o.used / o.total, 0, 0.94) * 0.86
      if (level < 0 || o.reduce) level = goalLevel

      // Edges of the parts, for the swell
      const edges: number[] = [0]
      for (const w of widths) edges.push(edges.at(-1)! + w.w * W)

      owed += dt
      while (owed >= STEP) {
        owed -= STEP
        // The bar follows the hand on a stiff spring; its acceleration rocks the liquid.
        const force = (h.to - carX) * 420 - carV * 30
        carV += force * STEP
        carX += carV * STEP
        const tiltPush = (o.tilt - lastTilt) * 5200
        lastTilt = o.tilt
        const push = ((force * 0.95 + o.tilt * 900 + tiltPush) * gain * H) / 60
        level += (goalLevel - level) * Math.min(1, STEP * 5)
        shiftV += (-push * 0.32 - shift * 150 - shiftV * 9 * o.thickness) * STEP
        shift += shiftV * STEP
        let mean = 0
        for (let i = 0; i < COLUMNS; i++) {
          const l = y[Math.max(0, i - 1)]
          const r = y[Math.min(COLUMNS - 1, i + 1)]
          // The walls push hardest, and the wave they start runs through to the other side.
          const wall = Math.exp(-i / 9) - Math.exp(-(COLUMNS - 1 - i) / 9)
          const lean = (0.5 - (i + 0.5) / COLUMNS) * 0.75 + wall * 0.55
          v[i] += (13000 * (l + r - 2 * y[i]) - 16 * y[i] + lean * push - v[i] * 2.1 * o.thickness) * STEP
          mean += y[i]
        }
        mean /= COLUMNS
        for (let i = 0; i < COLUMNS; i++) {
          y[i] += v[i] * STEP
          // Nothing is lost: what rises on one side is missing on the other.
          y[i] -= mean * 0.08
          const top = H - level
          if (y[i] > top) {
            // It hits the ceiling and spills a drop at the ends.
            if (v[i] > 130 && drops.length < 26 && Math.random() < 0.09) spill(i, v[i])
            y[i] = top
            v[i] *= -0.25
          }
          if (y[i] < -level * 0.86) {
            y[i] = -level * 0.86
            v[i] *= -0.2
          }
        }
        for (const w of widths) {
          const item = o.items.find((i) => i.id === w.id)!
          const goal = o.emptied.includes(w.id) ? 0 : item.size / (o.used || 1)
          w.v += ((goal - w.w) * 90 - w.v * 17) * STEP
          w.w = Math.max(0, o.reduce ? goal : w.w + w.v * STEP)
          const on = o.active === w.id
          w.liftV += (((on ? 1 : 0) - w.lift) * 210 - w.liftV * 17) * STEP
          w.lift += w.liftV * STEP
          w.lit += ((o.active && !on ? 0.36 : 1) - w.lit) * STEP * 14
        }
        const sum = widths.reduce((a, w) => a + w.w, 0) || 1
        if (o.used > 0) for (const w of widths) w.w /= sum
        for (const d of drops) {
          d.vy += 900 * STEP
          d.x += d.vx * STEP
          d.y += d.vy * STEP
        }
      }
      function spill(i: number, speed: number) {
        const x = ((i + 0.5) / COLUMNS) * W
        const k = Math.max(0, edges.findIndex((e) => e > x) - 1)
        drops.push({ x, y: 2, vx: (Math.random() - 0.5) * 90 + carV * 0.1, vy: -speed * (0.25 + Math.random() * 0.35), r: 1 + Math.random() * 1.9, color: o.items[k]?.color ?? ink })
      }
      // A stir with the pointer, and a dent where something went or came.
      if (h.stir && gain) {
        const i = Math.round(clamp(h.stir.x / W) * (COLUMNS - 1))
        for (let k = -5; k <= 5; k++) if (v[i + k] !== undefined) v[i + k] += clamp(h.stir.v, -900, 900) * 0.12 * gain * Math.exp(-(k * k) / 9)
        h.stir = null
      }
      for (const id of splash.current.splice(0)) {
        const k = widths.findIndex((w) => w.id === id)
        const mid = (edges[k] + edges[k + 1]) / 2
        const gone = o.emptied.includes(id)
        for (let i = 0; i < COLUMNS; i++) v[i] += (gone ? -1 : 1) * 210 * gain * Math.exp(-((((i + 0.5) / COLUMNS) * W - mid) ** 2) / (W * 0.12) ** 2)
      }
      const surface = (x: number) => {
        const f = clamp(x / W) * COLUMNS - 0.5
        const i = clamp(Math.floor(f), 0, COLUMNS - 1)
        const j = Math.min(COLUMNS - 1, i + 1)
        // The part you point at swells above the rest.
        let lift = 0
        const soft = H * 0.42
        widths.forEach((w, k) => (lift += w.lift * smooth(clamp((x - edges[k]) / soft + 0.4)) * smooth(clamp((edges[k + 1] - x) / soft + 0.4))))
        return Math.max(0, H - level - (y[i] + (y[j] - y[i]) * clamp(f - i)) - lift * H * 0.17)
      }
      drops = drops.filter((d) => d.y < surface(d.x) + 2 || d.vy < 0)

      // Paint
      const dpr = el.width / el.clientWidth || 1
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, el.clientWidth, el.clientHeight)
      g.translate(pad, pad)
      const radius = H / 2
      const capsule = new Path2D()
      capsule.roundRect(0, 0, W, H, radius)
      g.globalAlpha = 0.045
      g.fillStyle = ink
      g.fill(capsule)
      g.globalAlpha = 1
      g.save()
      g.clip(capsule)
      // Cuts between the parts lean with the liquid, more at the top than at the bottom.
      let x = 0
      widths.forEach((w, k) => {
        const item = o.items[k]
        const x1 = k === widths.length - 1 ? W : x + w.w * W
        if (w.w > 0.0005) {
          const lean = (q: number) => (q <= 0.5 ? 0 : q >= W - 0.5 ? 0 : clamp(shift, -H * 0.42, H * 0.42))
          const a = x + lean(x)
          const b = x1 + lean(x1)
          g.beginPath()
          g.moveTo(x - (x <= 0.5 ? 2 : 0.4), H + 1)
          g.lineTo(a - (x <= 0.5 ? 2 : 0.4), surface(a))
          const steps = Math.max(2, Math.ceil((b - a) / 4))
          for (let i = 0; i <= steps; i++) g.lineTo(a + ((b - a) * i) / steps, surface(a + ((b - a) * i) / steps))
          g.lineTo(x1 + (x1 >= W - 0.5 ? 2 : 0), H + 1)
          g.closePath()
          g.globalAlpha = w.lit
          g.fillStyle = item.color
          g.fill()
        }
        x = x1
      })
      // A thread of light on the surface
      if (o.used > 0) {
        g.beginPath()
        for (let q = 0; q <= W; q += 3) g.lineTo(q, surface(q) + 0.75)
        g.globalAlpha = 0.34
        g.strokeStyle = "#fff"
        g.lineWidth = 1.5
        g.stroke()
      }
      g.restore()
      for (const d of drops) {
        g.globalAlpha = 1
        g.fillStyle = d.color
        g.beginPath()
        g.arc(clamp(d.x, 2, W - 2), d.y, d.r, 0, 7)
        g.fill()
      }
      g.globalAlpha = 0.13
      g.strokeStyle = ink
      g.lineWidth = 1
      g.stroke(capsule)
      g.globalAlpha = 1

      tray.current!.style.translate = `${carX.toFixed(2)}px 0`
      const at = widths.findIndex((w) => w.id === o.active)
      if (at >= 0 && tip.current) {
        const mid = widths.slice(0, at).reduce((a, w) => a + w.w, 0) + widths[at].w / 2
        const half = tip.current.offsetWidth / 2
        const px = mid * W
        tip.current.style.translate = `${clamp(px - half, -pad / 2, Math.max(0, W - half * 2 + pad / 2)).toFixed(1)}px 0`
        tip.current.style.setProperty("--at", `${(px - clamp(px - half, -pad / 2, Math.max(0, W - half * 2 + pad / 2))).toFixed(1)}px`)
      }

      let stir = Math.abs(carV) + Math.abs(h.to - carX) + Math.abs(shiftV) + Math.abs(goalLevel - level) * 4 + drops.length
      for (let i = 0; i < COLUMNS; i += 4) stir += Math.abs(v[i])
      for (const w of widths) stir += Math.abs(w.v) * 100 + Math.abs(w.lift - (o.active === w.id ? 1 : 0)) * 20 + Math.abs(w.lit - (o.active && o.active !== w.id ? 0.36 : 1)) * 20
      sat = stir < 1.2 ? sat + 1 : 0
      frame = sat > 12 || o.reduce ? 0 : requestAnimationFrame(draw)
    }
    wake.current = () => {
      sat = 0
      if (frame) return
      last = performance.now()
      if (latest.current.reduce) {
        // No travel: jump to where it ends.
        for (let i = 0; i < 40; i++) {
          last = performance.now() - 40
          draw(performance.now())
        }
      } else frame = requestAnimationFrame(draw)
    }
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(el.clientWidth * dpr)
      el.height = Math.round(el.clientHeight * dpr)
      level = -1
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    watch.observe(el)
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    const theme = () => wake.current()
    el.addEventListener("transitionend", theme)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      el.removeEventListener("transitionend", theme)
      wake.current = () => {}
    }
  }, [])

  const change = (next: string[]) => {
    setNear(null)
    setOwnEmptied(next)
    onEmptiedChange?.(next)
  }
  const digits = items.some((i) => i.size % 1) ? 1 : 0
  /** Which part is under the pointer. */
  const partAt = (clientX: number) => {
    const box = tray.current!.getBoundingClientRect()
    let left = clamp((clientX - box.left) / box.width) * used
    return items.find((i) => !isOut(i.id) && (left -= i.size) <= 0)?.id ?? null
  }
  const shown = items.find((i) => i.id === active)
  // The label keeps its words while it fades.
  const [last, setLast] = useState(shown)
  if (shown && shown !== last) setLast(shown)
  const moved = useRef({ x: 0, y: 0, t: 0 })

  return (
    <div className={cn("w-full text-[14px] text-foreground select-none", className)} style={{ color: textColor } as CSSProperties}>
      <div className="flex items-start justify-between gap-[1em]">
        <div>
          <p className="text-[1.55em] leading-tight font-semibold tracking-[-.02em]">{title}</p>
          <p className="mt-[.35em] flex flex-wrap items-baseline gap-x-[.6em]">
            <span>
              <b className="font-semibold">
                <Roll value={used} digits={digits} />
              </b>{" "}
              <span className="opacity-50">
                of {total} {unit}
              </span>
            </span>
            <AnimatePresence>
              {full - used > 0.001 && (
                <motion.span initial={{ opacity: 0, x: reduce ? 0 : -8, filter: "blur(4px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.15 } }} transition={{ delay: 0.25, duration: 0.3 }} className="font-medium" style={{ color: freedColor }}>
                  {(full - used).toFixed(digits)} {unit} freed
                </motion.span>
              )}
            </AnimatePresence>
          </p>
        </div>
        {junk.length > 0 && (
          <button
            type="button"
            onClick={() => change(cleaned ? emptied.filter((id) => !junk.includes(id)) : [...new Set([...emptied, ...junk])])}
            className="grid h-[2.7em] cursor-pointer items-center overflow-clip rounded-[.8em] bg-foreground/7 px-[1.05em] font-medium outline-offset-2 outline-ring transition-[background-color,scale] duration-150 hover:bg-foreground/11 focus-visible:outline-2 active:scale-95"
          >
            <AnimatePresence initial={false}>
              <motion.span
                key={cleaned ? "undo" : "clean"}
                initial={{ opacity: 0, y: reduce ? 0 : "80%", filter: "blur(4px)" }}
                animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }}
                exit={{ opacity: 0, y: reduce ? 0 : "-80%", filter: "blur(4px)" }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="flex items-center justify-center gap-[.5em] whitespace-nowrap [grid-area:1/1]"
              >
                {cleaned ? <Undo2 className="size-[1.1em]" /> : <Trash2 className="size-[1.1em]" />}
                {cleaned ? "Undo" : "Clean up"}
              </motion.span>
            </AnimatePresence>
          </button>
        )}
      </div>

      <div ref={tray} className="relative mt-[1.1em] pt-[3.3em]">
        <div ref={tip} aria-hidden className={cn("pointer-events-none absolute top-0 left-0 z-10 flex h-[2.5em] w-max items-center gap-[.55em] rounded-[.85em] border border-border bg-popover px-[.95em] shadow-lg transition-[opacity,scale] duration-200", shown ? "opacity-100" : "scale-95 opacity-0")}>
          <i className="size-[.6em] rounded-full" style={{ background: last?.color }} />
          <span className="font-medium">{last?.label}</span>
          <span className="opacity-50 tabular-nums">{last && `${last.size} ${unit}`}</span>
          <i className="absolute top-full left-[var(--at)] -mt-[.36em] size-[.7em] -translate-x-1/2 rotate-45 rounded-br-[.2em] border-r border-b border-border bg-popover" />
        </div>
        <div
          onPointerDown={(e) => {
            if (e.button) return
            e.currentTarget.setPointerCapture(e.pointerId)
            Object.assign(hand.current, { id: e.pointerId, from: e.clientX })
            if (e.pointerType !== "mouse") setNear(partAt(e.clientX))
          }}
          onPointerMove={(e) => {
            const h = hand.current
            const box = e.currentTarget.getBoundingClientRect()
            const t = performance.now()
            const m = moved.current
            if (h.id === e.pointerId) {
              // Pulled further, it gives less and less.
              const d = e.clientX - h.from
              h.to = Math.sign(d) * 90 * (1 - Math.exp(-Math.abs(d) / 130))
              if (Math.abs(d) > 6) setNear(null)
            } else {
              setNear(partAt(e.clientX))
              h.stir = { x: ((e.clientX - box.left) / box.width) * e.currentTarget.offsetWidth, v: ((m.y - e.clientY) / Math.max(8, t - m.t)) * 1000 }
            }
            moved.current = { x: e.clientX, y: e.clientY, t }
            wake.current()
          }}
          onPointerUp={(e) => {
            Object.assign(hand.current, { id: -1, to: 0 })
            if (e.pointerType === "mouse") setNear(partAt(e.clientX))
            wake.current()
          }}
          onPointerCancel={() => {
            Object.assign(hand.current, { id: -1, to: 0 })
            wake.current()
          }}
          onPointerLeave={(e) => e.pointerType === "mouse" && setNear(null)}
          className="relative h-[4.2em] cursor-grab touch-pan-y active:cursor-grabbing"
        >
          {/* The same bar in plain CSS, until the canvas is there */}
          <div ref={stand} aria-hidden className="absolute inset-0 overflow-clip rounded-full border border-foreground/13 bg-foreground/5">
            <div className="absolute inset-x-0 bottom-0 flex" style={{ height: `${clamp(used / total, 0, 0.94) * 86}%` }}>
              {items.map((i) => !isOut(i.id) && <i key={i.id} style={{ flex: i.size, background: i.color }} />)}
            </div>
          </div>
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -inset-[14px] h-[calc(100%+28px)] w-[calc(100%+28px)] [transition:color_1ms]" />
        </div>
      </div>

      <ul className="mt-[1.1em] flex flex-wrap gap-x-[.7em] gap-y-[.35em] min-[480px]:gap-x-[1.1em]">
        {items.map((item) => {
          const out = isOut(item.id)
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={!out}
                aria-label={`${item.label}, ${item.size} ${unit}. ${out ? "Pour it back" : "Empty it"}`}
                onClick={() => change(out ? emptied.filter((id) => id !== item.id) : [...emptied, item.id])}
                onPointerEnter={(e) => e.pointerType === "mouse" && setNear(item.id)}
                onPointerLeave={() => setNear(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setNear(item.id)}
                onBlur={() => setNear(null)}
                className={cn("flex cursor-pointer items-center gap-[.5em] rounded-md py-[.15em] outline-offset-4 outline-ring transition-opacity duration-200 focus-visible:outline-2", (active && active !== item.id) || out ? "opacity-40" : "opacity-85", active === item.id && "opacity-100")}
              >
                <i className={cn("size-[.6em] rounded-full transition-transform duration-200", active === item.id && "scale-140", out && "scale-60")} style={{ background: item.color }} />
                <span className={cn("bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_55%] bg-no-repeat transition-[background-size] duration-300", out ? "bg-[length:100%_1px]" : "bg-[length:0%_1px]")}>{item.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
