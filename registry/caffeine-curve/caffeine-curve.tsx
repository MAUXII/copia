"use client"

// Rebuilt from the caffeine curve by Charles Postiaux (https://x.com/PostiauxCharles/status/2119801461278146758). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { Moon, Plus } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type CaffeineCup = {
  id: string | number
  /** Minutes after midnight. Past 24 hours it counts on, so 01:00 the next night is 1500. */
  time: number
  /** Caffeine in the cup, in mg. */
  mg: number
}

export type CaffeineCurveProps = {
  /** The cups of the day. Leave it out and the chart keeps its own. */
  cups?: CaffeineCup[]
  /** Where it starts when you do not control the cups. */
  defaultCups?: CaffeineCup[]
  /** Called when a cup is moved, added or thrown away. */
  onCupsChange?: (cups: CaffeineCup[]) => void
  /** The cup that is lit. */
  selected?: CaffeineCup["id"] | null
  /** Called when another cup is touched. */
  onSelectedChange?: (id: CaffeineCup["id"] | null) => void
  /** Bedtime, in minutes after midnight. */
  bedtime?: number
  /** Called while the bedtime line is dragged. */
  onBedtimeChange?: (time: number) => void
  /** Hours until half of the caffeine is gone. */
  halfLife?: number
  /** The most you want in you at bedtime, in mg. */
  limit?: number
  /** Caffeine in a cup you add, in mg. */
  serving?: number
  /** Hour the chart starts. It always shows 24. */
  startHour?: number
  /** Distance between two dots, in px. */
  gap?: number
  /** The cup you hold and what it adds. */
  color?: string
  /** Bedtime when there is more in you than the limit. */
  warnColor?: string
  /** Dots and words. The theme's text colour when left out. */
  textColor?: string
  className?: string
}

const DAY = 1440
const SNAP = 5
/** How fast a cup gets into you, per hour. The peak comes after about 50 minutes. */
const RISE = 4
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const clock = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(Math.round(t) % 60).padStart(2, "0")}`

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** What is left of one cup, in mg, `minutes` after it. */
function left(mg: number, minutes: number, halfLife: number) {
  if (minutes <= 0) return 0
  const fall = Math.LN2 / halfLife
  const h = minutes / 60
  return ((mg * RISE) / (RISE - fall)) * (Math.exp(-fall * h) - Math.exp(-RISE * h))
}

/**
 * Your caffeine through the day, in dots. Drag a cup and its spike travels with it, the tail redraws
 * itself behind it, and you see what is still in you when you want to sleep.
 */
export function CaffeineCurve({
  cups: cupsProp,
  defaultCups = [],
  onCupsChange,
  selected: selectedProp,
  onSelectedChange,
  bedtime: bedProp,
  onBedtimeChange,
  halfLife = 5,
  limit = 50,
  serving = 95,
  startHour = 6,
  gap = 6.5,
  color = "#3b82f6",
  warnColor = "#ff6f3c",
  textColor,
  className,
}: CaffeineCurveProps) {
  const reduce = useStill()
  const [ownCups, setOwnCups] = useState(defaultCups)
  const [ownSelected, setOwnSelected] = useState<CaffeineCup["id"] | null>(null)
  const [ownBed, setOwnBed] = useState(23 * 60)
  const cups = cupsProp ?? ownCups
  const selected = selectedProp !== undefined ? selectedProp : ownSelected
  const bed = bedProp ?? ownBed
  /** The cup in hand, and whether it is pulled far enough to be thrown away. */
  const [held, setHeld] = useState<{ id: CaffeineCup["id"]; x: number; y: number; moved: boolean; off: boolean } | null>(null)
  const start = startHour * 60
  const kept = held?.off ? cups.filter((c) => c.id !== held.id) : cups
  const level = (t: number, list = kept) => list.reduce((sum, c) => sum + left(c.mg, t - c.time, halfLife), 0)

  const plot = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stand = useRef<HTMLDivElement>(null)
  const hover = useRef<number | null>(null)
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ kept, selected, bed, halfLife, limit, start, gap, color, warnColor, reduce })
  useEffect(() => {
    latest.current = { kept, selected, bed, halfLife, limit, start, gap, color, warnColor, reduce }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext("2d")!
    let frame = 0
    let last = 0
    let top = 0 // mg at the top of the chart
    let peakAt = { time: 0, seen: 0 }
    // What each column shows now, on its way to what it should show.
    let shown = new Float32Array(0) // mg
    let lit = new Float32Array(0) // how fresh the caffeine is
    let tint = new Float32Array(0) // the same for the cup in hand
    let under = new Float32Array(0) // mg without that cup

    const draw = (now: number) => {
      const o = latest.current
      stand.current!.hidden = true
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      const ease = (rate: number) => (o.reduce ? 1 : 1 - Math.exp(-rate * dt))
      const css = getComputedStyle(el)
      const ink = css.color
      const em = parseFloat(css.fontSize)
      const [W, H] = [el.clientWidth, el.clientHeight]
      const dpr = el.width / W || 1
      const x0 = em * 1.2
      const x1 = W - em * 4.2
      const axis = H - em * 4.4
      // Two labels do not fit side by side on a phone, so the peak goes one floor lower.
      const floor2 = W < em * 40 ? em * 2.7 : 0
      const ceiling = em * 3.6 + floor2
      const columns = Math.max(24, Math.round((x1 - x0) / o.gap))
      const pitch = (x1 - x0) / columns
      const at = (t: number) => x0 + ((t - o.start) / DAY) * (x1 - x0)
      const fresh = shown.length !== columns
      if (fresh) [shown, lit, tint, under] = [0, 1, 2, 3].map(() => new Float32Array(columns))

      const all = (t: number) => o.kept.reduce((sum, c) => sum + left(c.mg, t - c.time, o.halfLife), 0)
      const mine = o.kept.find((c) => c.id === o.selected)
      const crest = (Math.log((RISE * o.halfLife) / Math.LN2) / (RISE - Math.LN2 / o.halfLife)) * 60
      // Fine steps, so the peak does not hop from dot to dot.
      let peak = 0
      let when = o.start
      for (let t = o.start; t <= o.start + DAY; t += 4) if (all(t) > peak) [peak, when] = [all(t), t]
      const goal = Math.max(o.limit * 1.7, peak * 1.12)
      if (!top || o.reduce) top = goal
      top += (goal - top) * ease(7)
      let moving = Math.abs(goal - top) > 0.3
      const rows = Math.floor((axis - ceiling) / pitch)
      const perRow = top / rows

      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      const say = (text: string, x: number, y: number, fill: string, alpha: number, align: CanvasTextAlign = "left") => {
        g.font = `${css.fontWeight} ${em * 0.86}px ${css.fontFamily}`
        g.textAlign = align
        g.fillStyle = fill
        g.globalAlpha = alpha
        g.fillText(text, x, y)
      }
      const rule = (x: number, y: number, toX: number, toY: number, stroke: string, alpha: number, dash: number[] = [], width = 1) => {
        g.beginPath()
        g.setLineDash(dash)
        g.moveTo(x, y)
        g.lineTo(toX, toY)
        g.strokeStyle = stroke
        g.globalAlpha = alpha
        g.lineWidth = width
        g.stroke()
        g.setLineDash([])
      }

      // The dots
      const groups = new Map<string, Path2D>()
      const dot = (x: number, y: number, r: number, fill: string, alpha: number) => {
        const key = `${fill}|${Math.round(clamp(alpha) * 24)}`
        const path = groups.get(key) ?? groups.set(key, new Path2D()).get(key)!
        path.moveTo(x + r, y)
        path.arc(x, y, r, 0, 7)
      }
      for (let c = 0; c < columns; c++) {
        const t = o.start + ((c + 0.5) / columns) * DAY
        const total = all(t)
        const age = (cup: CaffeineCup) => t - cup.time
        const glow = (a: number, tail: number) => (a <= 0 ? 0 : a <= crest ? 1 : Math.exp(-(a - crest) / tail))
        const hot = o.kept.reduce((m, cup) => Math.max(m, glow(age(cup), 16) * clamp(cup.mg / 60)), 0)
        const blue = mine ? glow(age(mine), 46) : 0
        const base = mine ? total - left(mine.mg, age(mine), o.halfLife) : total
        const follow = (list: Float32Array, to: number, up: number, down: number) => {
          list[c] += (to - list[c]) * (fresh ? 1 : ease(to > list[c] ? up : down))
          if (Math.abs(to - list[c]) > 0.004 * (list === shown || list === under ? 60 : 1)) moving = true
        }
        // Light comes fast and goes slowly, so a dragged spike leaves a trail.
        follow(shown, total, 22, 9)
        follow(under, base, 22, 9)
        follow(lit, hot, 26, 7)
        follow(tint, blue, 26, 7)
        const x = x0 + (c + 0.5) * pitch
        const height = shown[c] / perRow
        for (let r = 0; r < Math.min(rows + 3, height + 7); r++) {
          const y = axis - (r + 0.8) * pitch
          const depth = height - r // rows below the curve
          const mist = 0.045 * clamp((8 + depth) / 8)
          if (depth < 0) {
            if (height > 1.5) dot(x, y, pitch * 0.15, ink, mist)
            continue
          }
          const floor = clamp((r - 1) / (rows * 0.24) + 0.12)
          const crown = Math.exp(-depth / 2.6)
          const body = (0.15 + 0.16 * crown) * floor
          const high = clamp(1 - (depth / Math.max(6, height)) * 0.85)
          const light = Math.max(body, lit[c] * high * high * 1.05)
          const inside = (r + 0.5) * perRow > under[c] - perRow * 2 ? tint[c] : 0
          const size = pitch * (0.17 + 0.05 * crown + 0.23 * Math.max(lit[c] * Math.sqrt(high) * clamp(depth + 0.3), inside * 0.9))
          if (inside < 0.96) dot(x, y, size, ink, light * (1 - inside))
          if (inside > 0.04) dot(x, y, size, o.color, inside * (0.35 + 0.65 * high))
        }
      }
      for (const [key, path] of groups) {
        const [fill, alpha] = key.split("|")
        g.fillStyle = fill
        g.globalAlpha = Number(alpha) / 24
        g.fill(path)
      }

      // The limit
      const limitY = axis - (o.limit / perRow) * pitch
      rule(x0, limitY, x1, limitY, ink, 0.3, [3, 4])
      say(String(o.limit), x1 + em * 0.6, limitY + em * 0.3, ink, 0.45)
      // The axis
      rule(x0, axis, x1, axis, ink, 0.22)
      for (let h = 0; h <= 24; h += 3) {
        const x = x0 + (h / 24) * (x1 - x0)
        rule(x, axis, x, axis + em * 0.4, ink, 0.35)
        if (h % 6 === 0) say(clock(o.start + h * 60).slice(0, 2), x, H - em * 0.35, ink, 0.35, "center")
      }
      // Each cup stands on a dotted line
      for (const cup of o.kept) {
        const x = at(cup.time)
        const on = cup === mine
        const y = axis - (all(cup.time + crest) / perRow) * pitch
        rule(x, axis + em * 1.1, x, Math.min(axis, y), on ? o.color : ink, on ? 0.8 : 0.2, [1.5, 4])
      }
      // Bedtime
      const bedX = at(o.bed)
      const rest = all(o.bed)
      const over = rest > o.limit
      const late = bedX > W - em * 11.5
      rule(bedX, em * 0.2, bedX, axis + em * 0.8, over ? o.warnColor : ink, 0.75)
      const side = late ? -em * 0.6 : em * 0.6
      say(`BED ${clock(o.bed)}`, bedX + side, em * 0.95, ink, 0.95, late ? "right" : "left")
      say(`${Math.round(rest)} MG STILL IN YOU`, bedX + side, em * 2.15, over ? o.warnColor : ink, 0.95, late ? "right" : "left")
      // The peak, unless bedtime stands in its place
      const peakX = at(when)
      const room = bedX - peakX > em * 7.6 || peakX - bedX > (floor2 ? 0 : em * 11)
      peakAt.seen += ((peak > 1 && room ? 1 : 0) - peakAt.seen) * ease(14)
      if (peak > 1 && room) peakAt = { time: when, seen: peakAt.seen }
      if (peakAt.seen > 0.02) {
        const x = at(peakAt.time)
        rule(x, em * 0.2 + floor2, x, axis - (peak / perRow) * pitch - pitch, ink, 0.35 * peakAt.seen)
        say(`PEAK ${Math.round(peak)} MG`, x + em * 0.6, em * 0.95 + floor2, ink, 0.95 * peakAt.seen)
        say(clock(when), x + em * 0.6, em * 2.15 + floor2, ink, 0.45 * peakAt.seen)
      }
      if (Math.abs(peakAt.seen - (peak > 1 && room ? 1 : 0)) > 0.02) moving = true
      // Under the pointer
      if (hover.current !== null) {
        const t = hover.current
        const x = at(t)
        const y = axis - (all(t) / perRow) * pitch - pitch * 0.5
        g.globalAlpha = 1
        g.fillStyle = ink
        g.beginPath()
        g.arc(x, y, em * 0.24, 0, 7)
        g.fill()
        const back = x > W - em * 10
        say(`${clock(t)} · ${Math.round(all(t))} MG`, x + (back ? -em * 0.7 : em * 0.7), y - em * 0.6, ink, 0.95, back ? "right" : "left")
      }
      g.globalAlpha = 1
      frame = moving ? requestAnimationFrame(draw) : 0
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(el.clientWidth * dpr)
      el.height = Math.round(el.clientHeight * dpr)
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    watch.observe(el)
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    const theme = () => wake.current()
    el.addEventListener("transitionend", theme)
    document.fonts?.ready.then(theme)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      el.removeEventListener("transitionend", theme)
      wake.current = () => {}
    }
  }, [])

  const change = (next: CaffeineCup[]) => {
    setOwnCups(next)
    onCupsChange?.(next)
  }
  const select = (id: CaffeineCup["id"] | null) => {
    setOwnSelected(id)
    onSelectedChange?.(id)
  }
  const setBed = (time: number) => {
    setOwnBed(time)
    onBedtimeChange?.(time)
  }
  const snap = (t: number) => clamp(Math.round(t / SNAP) * SNAP, start, start + DAY)
  /** The time under the pointer. The chart's inner edges are 1.2em and 4.2em in. */
  const timeAt = (e: { clientX: number }) => {
    const box = plot.current!.getBoundingClientRect()
    const em = parseFloat(getComputedStyle(plot.current!).fontSize) * (box.width / plot.current!.offsetWidth)
    return start + ((e.clientX - box.left - em * 1.2) / (box.width - em * 5.4)) * DAY
  }
  const add = (time: number) => {
    const id = `cup-${cups.length}-${Math.round(performance.now())}`
    change([...cups, { id, time: snap(time), mg: serving }])
    select(id)
  }
  const remove = (id: CaffeineCup["id"]) => {
    change(cups.filter((c) => c.id !== id))
    if (selected === id) select(null)
  }
  const nudge = (e: KeyboardEvent) => (({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }) as Record<string, number>)[e.key]
  const x = (t: number) => `calc(1.2em + (100% - 5.4em) * ${(t - start) / DAY})`
  const total = kept.reduce((sum, c) => sum + c.mg, 0)
  const curve = Array.from({ length: 97 }, (_, i) => level(start + (i / 96) * DAY))
  const tallest = Math.max(limit * 1.7, ...curve.map((mg) => mg * 1.12))
  const outline = ["0% 100%", ...curve.map((mg, i) => `${((i / 96) * 100).toFixed(1)}% ${(100 - (mg / tallest) * 100).toFixed(1)}%`), "100% 100%"].join(",")

  // The latest time the last cup could move to and still be under the line at bedtime.
  const ordered = [...kept].sort((a, b) => a.time - b.time)
  const final = ordered.at(-1)
  const others = level(bed, ordered.slice(0, -1))
  let advice = "No caffeine yet"
  if (final && others > limit) advice = "Over the line even without the last cup"
  else if (final) {
    // In the last hour a cup has not arrived yet, so look from an hour before bed.
    let safe = bed - 60
    while (safe > start && others + left(final.mg, bed - safe, halfLife) > limit) safe -= SNAP
    advice = `Last cup by ${clock(safe)}`
  }

  return (
    <div className={cn("flex min-h-72 w-full flex-col font-mono text-[14px] text-foreground uppercase select-none [&_*]:[-webkit-tap-highlight-color:transparent]", className)} style={{ "--cup": color, color: textColor } as CSSProperties}>
      <div className="px-[1.2em] pt-[1em] text-[.86em] leading-[1.45]">
        <p>Caffeine</p>
        <p className="opacity-50">
          {kept.length} {kept.length === 1 ? "cup" : "cups"} · {total} mg · half-life {halfLife}h
        </p>
      </div>
      <div ref={plot} className="relative mx-[.6em] mt-auto max-h-[36em] min-h-0 flex-1 min-[700px]:mx-[4em]">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full [transition:color_1ms]" />
        {/* The same curve in plain CSS, until the canvas is there */}
        <div ref={stand} aria-hidden className="absolute top-[3.6em] right-[4.2em] bottom-[4.4em] left-[1.2em] bg-[radial-gradient(currentColor_1px,transparent_1.4px)] bg-[length:6px_6px] opacity-35" style={{ clipPath: `polygon(${outline})` }} />
        {/* The chart itself: read it with the pointer, press to add a cup */}
        <div
          className="absolute inset-x-0 top-[3em] bottom-[4.4em] cursor-copy"
          onPointerMove={(e) => {
            const t = timeAt(e)
            hover.current = e.pointerType === "mouse" && t >= start && t <= start + DAY ? t : null
            wake.current()
          }}
          onPointerLeave={() => {
            hover.current = null
            wake.current()
          }}
          onClick={(e) => add(timeAt(e))}
        />
        <button
          type="button"
          role="slider"
          aria-label="Bedtime"
          aria-valuemin={start}
          aria-valuemax={start + DAY}
          aria-valuenow={bed}
          aria-valuetext={`${clock(bed)}, ${Math.round(level(bed))} mg still in you`}
          onKeyDown={(e) => {
            const by = nudge(e)
            if (!by) return
            e.preventDefault()
            setBed(snap(bed + by * SNAP))
          }}
          onPointerDown={(e) => !e.button && e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && setBed(snap(timeAt(e)))}
          className="absolute bottom-[2.1em] grid size-[2.2em] -translate-x-1/2 cursor-ew-resize touch-none place-items-center rounded-full outline-ring focus-visible:outline-2"
          style={{ left: x(bed) }}
        >
          <Moon className="size-[1em] fill-background" strokeWidth={2} />
        </button>
        {cups.map((cup) => {
          const mine = held?.id === cup.id
          const on = selected === cup.id
          return (
            <button
              key={cup.id}
              type="button"
              role="slider"
              aria-label={`Cup of ${cup.mg} mg. Delete removes it`}
              aria-valuemin={start}
              aria-valuemax={start + DAY}
              aria-valuenow={cup.time}
              aria-valuetext={clock(cup.time)}
              onFocus={() => select(cup.id)}
              onKeyDown={(e) => {
                if (e.key === "Delete" || e.key === "Backspace") return remove(cup.id)
                if (e.key === "Escape") return e.currentTarget.blur()
                const by = nudge(e)
                if (!by) return
                e.preventDefault()
                change(cups.map((c) => (c.id === cup.id ? { ...c, time: snap(c.time + by * SNAP) } : c)))
              }}
              onPointerDown={(e) => {
                if (e.button) return
                e.currentTarget.setPointerCapture(e.pointerId)
                select(cup.id)
                setHeld({ id: cup.id, x: e.clientX, y: e.clientY, moved: false, off: false })
              }}
              onPointerMove={(e) => {
                if (!mine) return
                const off = e.clientY - held.y > 58
                // A press that hardly moves only selects.
                const moved = held.moved || Math.abs(e.clientX - held.x) > 3
                if (off !== held.off || moved !== held.moved) setHeld({ ...held, moved, off })
                const time = snap(timeAt(e))
                if (moved && time !== cup.time) change(cups.map((c) => (c.id === cup.id ? { ...c, time } : c)))
              }}
              onPointerUp={() => {
                if (mine && held.off) remove(cup.id)
                setHeld(null)
              }}
              onPointerCancel={() => setHeld(null)}
              className={cn("absolute bottom-[1.5em] flex h-[2.7em] w-[2.7em] -translate-x-1/2 cursor-grab touch-none flex-col items-center rounded-lg pt-[.75em] outline-ring transition-[translate,opacity] duration-200 focus-visible:outline-2 active:cursor-grabbing", on && "z-10", mine && held.off && "translate-y-[2.2em] opacity-50")}
              style={{ left: x(cup.time), color: on ? "var(--cup)" : undefined }}
            >
              <span className={cn("size-[.72em] shrink-0 rounded-full bg-current transition-transform duration-200", on ? "scale-115" : "opacity-85", mine && "scale-150")} />
              <span className={cn("mt-[.28em] text-[.82em] leading-none whitespace-nowrap transition-opacity duration-150", on ? "bg-background px-[.2em]" : "opacity-0")}>{mine && held.off ? "Let go" : clock(cup.time)}</span>
            </button>
          )
        })}
      </div>
      <div className="flex items-center justify-between gap-[1em] px-[1.2em] pt-[.5em] pb-[.9em] text-[.86em]">
        <p role="status">{advice}</p>
        <button type="button" onClick={() => add(clamp((final?.time ?? start + 60) + 150, start, start + DAY - 120))} className="flex h-[2.3em] shrink-0 cursor-pointer items-center gap-[.4em] rounded-full border border-border px-[.9em] uppercase outline-ring transition-colors hover:bg-muted focus-visible:outline-2">
          <Plus className="size-[1.1em]" />
          Cup
        </button>
      </div>
    </div>
  )
}
