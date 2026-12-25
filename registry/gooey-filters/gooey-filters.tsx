"use client"

// Rebuilt from the filter bar by Albia Hossain (https://x.com/AlbiaHossain/status/2119029653763674397). Only the video was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type GooeyFilter = {
  id: string
  label: string
}

export type GooeyFiltersProps = {
  filters: GooeyFilter[]
  /** How many results the chosen filters leave. */
  count: number
  /** Ids of the filters that are on. Leave it out to let the bar keep them. */
  value?: string[]
  defaultValue?: string[]
  onChange?: (value: string[]) => void
  /** Word after the number. */
  noun?: string
  /** The same word while you point at it with filters on. A press lets them all go. */
  clearLabel?: string
  /** How far the ink reaches for a chip, in em. */
  reach?: number
  /** How much the chips bend under the pointer. 0 keeps them stiff. */
  wobble?: number
  /** Speed of the pour. */
  speed?: number
  /** The ink. Follows the text colour when left out. */
  inkColor?: string
  /** Inside the empty chips, and the words on the ink. The page colour when left out. */
  paperColor?: string
  className?: string
}

type Spring = { v: number; vel: number }
type Chip = { x: Spring; w: number; on: boolean; fill: number; pull: number; dent: Spring; px: number; ring: number; ringX: number; z: number }
type Shape = { x0: number; x1: number; h: number }

const PILL = 2.36
const CHIP = 2.2
const LINE = 0.085
const GAP = 0.86
const PAD = 0.78
const PADY = 0.7
const spring = (v: number): Spring => ({ v, vel: 0 })
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))

/** Distance from (x, y) to a lying pill centred on y = 0. */
function reachOf({ x0, x1, h }: Shape, x: number, y: number) {
  const r = Math.min(h, (x1 - x0) / 2)
  const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r
  const qy = y - h + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** Half the height of a round-ended bar at x. */
function capsule(x0: number, x1: number, h: number, x: number) {
  const inset = Math.min(x - x0, x1 - x)
  if (inset <= 0) return 0
  return inset >= h ? h : Math.sqrt(h * h - (h - inset) ** 2)
}

/** A path through half heights, mirrored under the line. */
function trace(path: Path2D, points: [number, number][], y: number) {
  points.forEach(([x, h], i) => (i ? path.lineTo(x, y - h) : path.moveTo(x, y - h)))
  for (let i = points.length - 1; i >= 0; i--) path.lineTo(points[i][0], y + points[i][1])
  path.closePath()
}

/** x positions from a to b, close together at both round ends. */
function columns(a: number, b: number, h: number) {
  const xs: number[] = []
  for (let i = 0; i <= 14; i++) xs.push(a + h * (1 - Math.cos((i / 14) * 1.57)), b - h * (1 - Math.cos((i / 14) * 1.57)))
  for (let x = a + h; x < b - h; x += 2) xs.push(x)
  return xs.filter((x) => x >= a && x <= b).sort((p, q) => p - q)
}

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A result count with filter chips beside it. A chosen chip slides over, the count reaches for it like
 * ink, fills it, and takes it in. Everything is drawn from half heights along one line, on one canvas.
 */
export function GooeyFilters({
  filters,
  count,
  value,
  defaultValue = [],
  onChange,
  noun = "results",
  clearLabel = "clear",
  reach = 2.1,
  wobble = 1,
  speed = 1,
  inkColor,
  paperColor,
  className,
}: GooeyFiltersProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const swatch = useRef<HTMLSpanElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const [own, setOwn] = useState(defaultValue)
  /** False until the canvas has something on it. Plain pills stand in, so the bar is never empty. */
  const [drawn, setDrawn] = useState(false)
  const picked = (value ?? own).filter((id) => filters.some((f) => f.id === id))
  const key = picked.join("|")
  const s = useRef({
    chips: new Map<string, Chip>(),
    rest: filters.map((f) => f.id),
    on: [] as string[],
    end: spring(0),
    left: spring(0),
    word: spring(0),
    wordOn: spring(0),
    digits: spring(0),
    shown: count,
    from: count,
    roll: 1,
    countHot: false,
    unit: 16,
    font: "",
    z: 1,
    /** Width on screen, whether the chips need more than that, and how far they are scrolled. */
    view: 0,
    wide: false,
    slide: 0,
    awake: true,
    ready: false,
  }).current

  const ctx = useCallback(() => canvas.current?.getContext("2d") ?? null, [])
  const text = useCallback((c: CanvasRenderingContext2D, weight: number, words: string) => {
    c.font = `${weight} ${s.unit}px ${s.font}`
    return c.measureText(words).width
  }, [s])
  const digit = useCallback((c: CanvasRenderingContext2D) => Math.max(...[..."0123456789"].map((d) => text(c, 600, d))), [text])

  /** Sizes the canvas for the widest state, which is the one with nothing chosen. */
  const measure = useCallback(() => {
    const [el, c, cv] = [root.current, ctx(), canvas.current]
    if (!el || !c || !cv || !track.current) return
    const look = getComputedStyle(el)
    s.unit = parseFloat(look.fontSize)
    s.font = look.fontFamily
    const e = s.unit
    filters.forEach((f, i) => {
      const w = text(c, 500, f.label) + 2 * PAD * e
      const chip = s.chips.get(f.id)
      if (chip) chip.w = w
      else s.chips.set(f.id, { x: spring(0), w, on: false, fill: 0, pull: 0, dent: spring(0), px: 0, ring: 9, ringX: 0, z: i / 100 })
    })
    const digits = Math.max(2, String(count).length)
    const widest = Math.max(text(c, 400, noun), text(c, 400, clearLabel))
    const total = digits * digit(c) + widest + (PAD * 2 + 0.7) * e + filters.reduce((sum, f) => sum + (s.chips.get(f.id)?.w ?? 0) + GAP * e, 0) + e
    const high = (PILL + PADY * 2) * e
    const dpr = Math.min(3, devicePixelRatio || 1)
    track.current.style.width = `${total}px`
    s.wide = total > el.clientWidth + 1
    s.view = el.clientWidth
    Object.assign(cv.style, { width: `${s.view}px`, height: `${high}px` })
    cv.width = Math.round(s.view * dpr)
    cv.height = Math.round(high * dpr)
    s.awake = true
  }, [ctx, s, filters, noun, clearLabel, count, text, digit])

  useLayoutEffect(() => {
    measure()
    const watch = new ResizeObserver(measure)
    if (root.current?.parentElement) watch.observe(root.current.parentElement)
    let live = true
    void document.fonts.ready.then(() => live && measure())
    return () => {
      live = false
      watch.disconnect()
    }
  }, [measure])

  // The list of ids is the truth; the bar only finds out which chips have to move.
  useLayoutEffect(() => {
    const next = key ? key.split("|") : []
    const known = filters.map((f) => f.id)
    for (const id of next) if (!s.on.includes(id)) Object.assign(s.chips.get(id) ?? {}, { on: true, z: ++s.z })
    for (const id of s.on) if (!next.includes(id)) Object.assign(s.chips.get(id) ?? {}, { on: false, z: ++s.z })
    const left = s.on.filter((id) => !next.includes(id) && known.includes(id))
    // One that leaves waits right beside the ink, where it dropped off.
    s.rest = [...left, ...s.rest.filter((id) => known.includes(id) && !left.includes(id)), ...known.filter((id) => !s.rest.includes(id) && !left.includes(id))].filter((id) => !next.includes(id))
    s.on = next
    s.awake = true
  }, [key, filters, s])

  useEffect(() => {
    if (count === Math.round(s.shown) && s.roll >= 1) return
    Object.assign(s, { from: s.shown, roll: 0, awake: true })
  }, [count, s])
  useEffect(() => void (s.awake = true), [inkColor, paperColor, wobble, reach, s])

  const change = (next: string[]) => {
    if (value === undefined) setOwn(next)
    onChange?.(next)
  }

  useAnimationFrame((_, delta) => {
    const [c, cv, el] = [ctx(), canvas.current, root.current]
    if (!s.awake || !c || !cv || !el) return
    const e = s.unit
    const dt = (Math.min(delta, 34) / 1000) * speed
    const first = !s.ready
    let busy = false
    const move = (p: Spring, to: number, k: number, damp: number) => {
      if (reduce || first) return void Object.assign(p, { v: to, vel: 0 })
      for (let i = 0; i < 4; i++) {
        p.vel += ((to - p.v) * k - p.vel * damp) * (dt / 4)
        p.v += p.vel * (dt / 4)
      }
      if (Math.abs(to - p.v) > 0.02 || Math.abs(p.vel) > 0.5) busy = true
      else Object.assign(p, { v: to, vel: 0 })
    }

    // Where everything wants to be
    const dw = digit(c)
    const clearing = s.countHot && s.on.length > 0
    const label = clearing ? clearLabel : noun
    move(s.wordOn, clearing ? 1 : 0, 420, 34)
    move(s.word, text(c, 400, label), 380, 32)
    move(s.digits, String(count).length, 380, 32)
    const head = (PAD + 0.12) * e + s.digits.v * dw + 0.36 * e + s.word.v + PAD * e
    let x = head
    let held = head
    for (const id of s.on) {
      const chip = s.chips.get(id)
      if (!chip) continue
      move(chip.x, x + 0.06 * e, 300, 27)
      x += chip.w
      // The ink only grows for a chip that has reached it.
      if (first || chip.fill > 0 || chip.x.v - s.end.v < 1.15 * e) held = x + 0.12 * e
    }
    move(s.end, held, 260, 24)
    if (s.on.length) x += 0.12 * e
    for (const id of s.rest) {
      const chip = s.chips.get(id)
      if (!chip) continue
      move(chip.x, x + GAP * e - s.slide, 300, 27)
      x += GAP * e + chip.w
    }
    move(s.left, Math.max(0, (s.view - x) / 2), 240, 28)
    // The count is pinned and the free chips slide away under it. Only ink wider than the screen moves too.
    const scroll = s.wide ? clamp(el.scrollLeft, 0, 1e6) : 0
    const shift = Math.min(scroll, Math.max(0, s.end.v + 0.3 * e - s.view))
    for (const id of s.rest) {
      const chip = s.chips.get(id)
      if (chip) chip.x.v += s.slide - (scroll - shift)
    }
    s.slide = scroll - shift
    const room = Math.max(s.view, x + 0.4 * e)
    if (s.wide && track.current && Math.abs(track.current.offsetWidth - room) > 1) track.current.style.width = `${room}px`
    el.toggleAttribute("data-over", s.wide && x - scroll > s.view + 2)
    if (s.roll < 1) {
      s.roll = reduce || first ? 1 : Math.min(1, s.roll + dt / 0.52)
      s.shown = s.from + (count - s.from) * (1 - (1 - s.roll) ** 3)
      busy = true
    }
    for (const chip of s.chips.values()) {
      const near = chip.x.v - s.end.v < 1.15 * e
      if (chip.on ? chip.fill < 1 && near : chip.fill > 0) {
        chip.fill = reduce || first ? +chip.on : clamp(chip.fill + ((chip.on ? 1 : -1) * dt) / 0.3)
        busy = true
      }
      // The pull lasts while the ink is inside only in part, and for a moment after.
      const wants = chip.on ? chip.fill < 1 : chip.fill > 0
      if (reduce) chip.pull = 0
      else if (wants || chip.pull > 0) {
        chip.pull = clamp(chip.pull + (wants ? dt / 0.07 : -dt / 0.2))
        busy = true
      }
      move(chip.dent, buttons.current.get([...s.chips].find(([, q]) => q === chip)?.[0] ?? "")?.matches(":hover, :focus-visible") ? 1 : 0, 190, 11)
      if (chip.ring < 0.8) {
        chip.ring += dt
        busy = true
      }
    }
    s.ready = true

    /** How much a chip's skin is bent at x: pressed in under the pointer, ringing after a press. */
    const bend = (chip: Chip, at: number) => {
      if (reduce || !wobble) return 0
      const inside = smooth(Math.min(at - chip.x.v, chip.x.v + chip.w - at) / (0.9 * e))
      const far = (at - chip.x.v - chip.px) / (0.85 * e)
      const away = Math.abs(at - chip.x.v - chip.ringX) / e
      const ring = chip.ring > 0.8 ? 0 : Math.sin(away * 5.2 - chip.ring * 34) * Math.exp(-chip.ring * 5.5) * smooth((chip.ring * 13 - away) * 1.4) * 0.075
      return (-0.15 * chip.dent.v * Math.exp(-far * far) + ring) * inside * wobble * e
    }

    const dpr = cv.width / s.view
    const y = ((PILL + PADY * 2) * e) / 2
    const ink = getComputedStyle(cv).color
    const paper = swatch.current ? getComputedStyle(swatch.current).color : "white"
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, cv.width, cv.height)
    c.translate(s.left.v - shift, 0)
    c.textBaseline = "alphabetic"
    const base = y + 0.355 * e
    const words = (chip: Chip, name: string, color: string) => {
      c.font = `500 ${e}px ${s.font}`
      c.fillStyle = color
      c.fillText(name, chip.x.v + PAD * e, base)
    }
    const r = (CHIP / 2) * e
    /** The empty part of a chip: all of it at first, then a drop that shrinks to the right. */
    const pocket = (chip: Chip) => {
      const path = new Path2D()
      const line = LINE * e
      const [a, b] = [chip.x.v + line, chip.x.v + chip.w - line]
      // Slow at both ends and quick through the word, which stays readable that way.
      const from = a + (b - a) * smooth(chip.fill)
      if (b - from < 1) return null
      const sharp = smooth(chip.fill * 2.4)
      const tip = r * (1 + 0.5 * sharp)
      trace(path, columns(from, b, r - line).map((at): [number, number] => {
        const u = clamp((at - from) / tip)
        const nose = chip.fill ? (r - line) * (1 - (1 - u) ** 2) ** (0.5 + 0.38 * sharp) : 1e9
        return [at, Math.max(0, Math.min(nose, capsule(a, b, r - line, at) + bend(chip, at)))]
      }), y)
      return path
    }

    const name = (id: string) => filters.find((f) => f.id === id)?.label ?? ""
    const all = [...s.chips].filter(([id]) => name(id)).sort((a, b) => a[1].z - b[1].z)
    const wet = ([, chip]: [string, Chip]) => chip.fill > 0 || chip.pull > 0
    c.save()
    if (s.slide > 0) {
      // Chips that have slid under the count must not come out on its other side.
      c.beginPath()
      c.rect(s.end.v / 2, 0, cv.width, cv.height)
      c.clip()
    }
    for (const [id, chip] of all.filter((q) => !wet(q))) {
      const skin = new Path2D()
      trace(skin, columns(chip.x.v, chip.x.v + chip.w, r).map((at) => [at, capsule(chip.x.v, chip.x.v + chip.w, r, at) + bend(chip, at)]), y)
      c.fillStyle = ink
      c.fill(skin)
      const hole = pocket(chip)
      c.fillStyle = paper
      if (hole) c.fill(hole)
      words(chip, name(id), ink)
    }
    c.restore()

    // The ink: the count and every chip it holds or reaches for, melted into one outline
    const inside = all.filter(wet)
    const body: Shape = { x0: 0, x1: Math.max(s.end.v, 1), h: (PILL / 2) * e }
    const parts = inside.filter(([, q]) => q.fill < 1 || q.pull > 0 || !q.on)
    const field = (px: number, py: number) => {
      let d = reachOf(body, px, py)
      for (const [, q] of parts) {
        const o = reachOf({ x0: q.x.v, x1: q.x.v + q.w, h: r }, px, py)
        // Once the ink lies over a chip there is nothing left to reach for.
        const k = Math.max(reach * e * q.pull * (1 - smooth((body.x1 - q.x.v) / (1.3 * e))), 0.01)
        const m = Math.max(k - Math.abs(d - o), 0) / k
        d = Math.min(d, o) - (m * m * k) / 4
      }
      return d
    }
    const xs = columns(0, body.x1, body.h)
    for (const [, q] of parts) xs.push(...columns(q.x.v, q.x.v + q.w, r))
    const right = Math.max(body.x1, ...parts.map(([, q]) => q.x.v + q.w))
    if (parts.length) for (let px = body.x1 - e; px < right + e; px += 1.5) xs.push(px)
    xs.sort((a, b) => a - b)
    const pool = new Path2D()
    let run: [number, number][] = []
    for (const px of xs) {
      let h = 0
      if (field(px, 0) < 0) {
        let [a, b] = [0, body.h * 1.3]
        for (let i = 0; i < 10; i++) {
          const mid = (a + b) / 2
          if (field(px, mid) < 0) a = mid
          else b = mid
        }
        h = Math.min(a, body.h)
        for (const [id, q] of inside) {
          const hot = q.dent.v
          h += bend(q, px)
          // Pointing at a filter inside the ink nicks the outline on both sides of it.
          const order = s.on.indexOf(id)
          if (order < 0 || q.fill < 1) continue
          const nick = (at: number) => Math.exp(-(((px - at) / (0.34 * e)) ** 2))
          h -= 0.13 * e * hot * wobble * (nick(q.x.v - 0.06 * e) + (order < s.on.length - 1 ? nick(q.x.v + q.w - 0.06 * e) : 0)) * (reduce ? 0 : 1)
        }
      }
      if (h > 0) run.push([px, h])
      else if (run.length) {
        trace(pool, run, y)
        run = []
      }
    }
    if (run.length) trace(pool, run, y)
    c.fillStyle = ink
    c.fill(pool)

    c.save()
    c.clip(pool)
    c.fillStyle = paper
    c.font = `600 ${e}px ${s.font}`
    c.textAlign = "center"
    const lift = 1.5 * e
    const slots = Math.max(String(count).length, String(Math.round(s.shown)).length)
    for (let place = 0; place < slots; place++) {
      const scale = 10 ** place
      const now = s.shown / scale
      const low = Math.floor(now + 1e-6)
      const f = place ? Math.max(0, (s.shown % scale) - (scale - 1)) : Math.max(0, now - low)
      const cx = (PAD + 0.12) * e + (s.digits.v - place - 0.5) * dw
      c.globalAlpha = clamp(s.digits.v - place)
      if (low || !place) c.fillText(String(low % 10), cx, base - f * lift)
      if (f > 0.001) c.fillText(String((low + 1) % 10), cx, base + (1 - f) * lift)
    }
    c.textAlign = "left"
    c.font = `400 ${e}px ${s.font}`
    const wx = (PAD + 0.48) * e + s.digits.v * dw
    const flip = clamp(s.wordOn.v)
    c.globalAlpha = 0.52 * (1 - flip)
    if (flip < 1) c.fillText(noun, wx, base - flip * lift * 0.6)
    c.globalAlpha = flip
    if (flip > 0) c.fillText(clearLabel, wx, base + (1 - flip) * lift * 0.6)
    const lead = s.on.length ? s.chips.get(s.on[0]) : inside[0]?.[1]
    if (lead) {
      c.globalAlpha = 0.24 * lead.fill
      c.fillRect(head, y - 0.5 * e, Math.max(1, e / 16), e)
    }
    c.globalAlpha = 1
    for (const [id, chip] of inside) words(chip, name(id), paper)
    c.restore()
    for (const [id, chip] of inside) {
      const hole = pocket(chip)
      if (!hole) continue
      c.fillStyle = paper
      c.fill(hole)
      c.save()
      c.clip(hole)
      words(chip, name(id), ink)
      c.restore()
    }

    for (const [id, chip] of s.chips) {
      const button = buttons.current.get(id)
      if (!button) continue
      button.style.transform = `translateX(${s.left.v + chip.x.v + scroll - shift}px)`
      button.style.zIndex = chip.on ? "2" : "0"
      button.style.width = `${chip.w}px`
    }
    const counter = buttons.current.get("")
    if (counter) {
      counter.style.transform = `translateX(${s.left.v + scroll - shift}px)`
      counter.style.width = `${s.on.length ? head : s.end.v}px`
    }
    if (!drawn) setDrawn(true)
    s.awake = busy
  })

  const hover = (id: string, e: { clientX: number; currentTarget: HTMLElement }, enter = false) => {
    const chip = s.chips.get(id)
    if (!chip) return
    chip.px = e.clientX - e.currentTarget.getBoundingClientRect().left
    // It swells a little before it gives in.
    if (enter) chip.dent.vel = -11
    s.awake = true
  }
  const wake = () => void (s.awake = true)

  return (
    <div
      ref={root}
      role="group"
      aria-label="Filters"
      onTransitionEnd={wake}
      onScroll={wake}
      className={cn("relative max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [line-height:1] text-[16px] text-foreground select-none [scrollbar-width:none] [transition:color_1ms] [&::-webkit-scrollbar]:hidden data-over:[mask-image:linear-gradient(90deg,#000_86%,transparent)]", className)}
      style={{ color: inkColor }}
    >
      <span ref={swatch} aria-hidden className="sr-only text-background" style={{ color: paperColor }} />
      <div ref={track} className="relative h-[3.76em]">
        <canvas ref={canvas} aria-hidden className="sticky left-0 block h-full w-0" />
        {!drawn && (
          <div aria-hidden className="mt-[-3.76em] flex h-full w-max items-center gap-[.86em] whitespace-nowrap">
            <span className="flex h-[2.36em] items-center gap-[.36em] rounded-full bg-current px-[.84em]">
              <span className="text-background" style={{ color: paperColor }}>
                <b className="font-semibold tabular-nums">{count}</b> <span className="opacity-50">{noun}</span>
              </span>
            </span>
            {[...picked, ...filters.map((f) => f.id).filter((id) => !picked.includes(id))].map((id) => (
              <span key={id} className={cn("flex h-[2.2em] items-center rounded-full px-[.78em] font-medium shadow-[inset_0_0_0_.085em_currentColor]", picked.includes(id) && "bg-foreground/15")}>
                {filters.find((f) => f.id === id)?.label}
              </span>
            ))}
          </div>
        )}
        <button
          ref={(el) => void (el && buttons.current.set("", el))}
          type="button"
          aria-label={picked.length ? `${count} ${noun}. Clear all filters` : `${count} ${noun}`}
          aria-disabled={!picked.length}
          onClick={() => {
            s.countHot = false
            if (picked.length) change([])
          }}
          onPointerEnter={(e) => e.pointerType === "mouse" && ((s.countHot = true), wake())}
          onPointerLeave={() => ((s.countHot = false), wake())}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && ((s.countHot = true), wake())}
          onBlur={() => ((s.countHot = false), wake())}
          className={cn("absolute top-[.7em] left-0 z-[1] h-[2.36em] rounded-full outline-offset-2 outline-ring focus-visible:outline-2", picked.length > 0 && "cursor-pointer")}
        />
        {filters.map((f) => (
          <button
            key={f.id}
            ref={(el) => void (el ? buttons.current.set(f.id, el) : buttons.current.delete(f.id))}
            type="button"
            aria-label={f.label}
            aria-pressed={picked.includes(f.id)}
            onClick={(e) => {
              const chip = s.chips.get(f.id)
              if (chip) Object.assign(chip, { ring: 0, ringX: e.detail ? chip.px : chip.w / 2 })
              change(picked.includes(f.id) ? picked.filter((id) => id !== f.id) : [...picked, f.id])
            }}
            onPointerEnter={(e) => hover(f.id, e, true)}
            onPointerMove={(e) => hover(f.id, e)}
            onPointerLeave={wake}
            onFocus={(e) => {
              const chip = s.chips.get(f.id)
              if (chip && e.currentTarget.matches(":focus-visible")) {
                chip.px = chip.w / 2
                // Out from under the ink, if it has slid there.
                if (!chip.on && chip.x.v < s.end.v) root.current?.scrollBy({ left: chip.x.v - s.end.v - GAP * s.unit })
              }
              wake()
            }}
            onBlur={wake}
            className="absolute top-[.78em] left-0 h-[2.2em] cursor-pointer touch-manipulation rounded-full outline-offset-2 outline-ring [-webkit-tap-highlight-color:transparent] focus-visible:outline-2"
          />
        ))}
      </div>
      <span role="status" className="sr-only">
        {count} {noun}
      </span>
    </div>
  )
}
