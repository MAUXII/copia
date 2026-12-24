"use client"

// Rebuilt from the vibe dropdown by vanjek (https://x.com/vanjek/status/2107120208964116634). Only the video was used.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export type PixelOption = {
  value: string
  label: string
  /** The two colours of its pixels, left to right. */
  colors: [string, string]
}

export type PixelSelectProps = {
  options: PixelOption[]
  /** The chosen value. Leave it out to let the menu keep it. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** Quiet word in front of the choice. */
  label?: string
  /** Size of one pixel, in px. */
  pixel?: number
  /** Speed of the spray. */
  speed?: number
  /** How far the pixels fly out of line. */
  scatter?: number
  /** Button and menu. Follows the theme when left out. */
  surfaceColor?: string
  /** The words. Follows the theme when left out. */
  textColor?: string
  className?: string
}

/** One pixel of the menu: where it lives, where it flies from and through, when, and its two colours. */
type Grain = { x: number; y: number; fx: number; fy: number; cx: number; cy: number; tx: number; ty: number; wait: number; time: number; hue: number[]; face: number[]; nowX: number; nowY: number; mix: number; from: number; rnd: number }
type Letter = { ax: number; ay: number; bx: number; by: number; wait: number; swing: number }

const ROW = 2.1
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const out = (t: number) => 1 - (1 - t) ** 3
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Any CSS colour as red, green, blue and alpha. */
function rgba(color: string) {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!c) return [0, 0, 0, 255]
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  return [...c.getImageData(0, 0, 1, 1).data]
}

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A select whose menu is sprayed out of the button as pixels in the colour of the choice, lands, turns
 * into words, and is sucked back in when you pick. Press again halfway and every pixel turns round.
 */
export function PixelSelect({
  options,
  value,
  defaultValue,
  onChange,
  label = "Mood",
  pixel = 4,
  speed = 1,
  scatter = 1,
  surfaceColor,
  textColor,
  className,
}: PixelSelectProps) {
  const reduce = useStill()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const spray = useRef<HTMLCanvasElement>(null)
  const word = useRef<HTMLSpanElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value)
  const chosen = Math.max(0, options.findIndex((o) => o.value === (value ?? own)))
  const option = options[chosen]
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [hot, setHot] = useState(-1)
  /** The real menu only shows while nothing flies. It can be pressed before that. */
  const [landed, setLanded] = useState(false)
  const typed = useRef({ text: "", at: 0 })
  const s = useRef({
    grains: [] as Grain[],
    cols: 0,
    rows: 0,
    side: 0,
    above: 0,
    below: 0,
    cw: 4,
    ch: 4,
    art: null as HTMLCanvasElement | null,
    dots: null as HTMLCanvasElement | null,
    sharp: null as HTMLCanvasElement | null,
    mask: null as HTMLCanvasElement | null,
    t: 0,
    dir: 0 as 0 | 1 | -1,
    up: false,
    letters: [] as Letter[],
    lt: 9,
    was: option?.label ?? "",
    hue: [0, 0, 0, 255],
    text: [0, 0, 0, 255],
  }).current

  /** Draws the menu once, off screen, from where its words really are. */
  const paint = useCallback(
    (colors: [string, string], mark: number) => {
      const [box, cv] = [panel.current, spray.current]
      if (!box || !cv) return false
      const dpr = Math.min(3, devicePixelRatio || 1)
      const [w, h] = [box.offsetWidth, box.offsetHeight]
      const e = parseFloat(getComputedStyle(box).fontSize)
      const look = getComputedStyle(box)
      const fresh = (cw: number, ch: number) => Object.assign(document.createElement("canvas"), { width: cw, height: ch })
      const art = fresh(Math.round(w * dpr), Math.round(h * dpr))
      const c = art.getContext("2d", { willReadFrequently: true })
      if (!c) return false
      c.scale(dpr, dpr)
      c.beginPath()
      c.roundRect(0, 0, w, h, parseFloat(look.borderTopLeftRadius) || 0)
      c.fillStyle = look.backgroundColor
      c.fill()
      c.clip()
      c.lineWidth = 2
      c.strokeStyle = look.borderTopColor
      c.stroke()
      c.fillStyle = c.strokeStyle = look.color
      c.textBaseline = "middle"
      box.querySelectorAll<HTMLElement>("[role=option]").forEach((row, i) => {
        c.font = `${i === mark ? 500 : 400} ${e}px ${look.fontFamily}`
        c.globalAlpha = i === mark ? 1 : 0.72
        const y = row.offsetTop + row.offsetHeight / 2
        c.fillText(options[i].label, row.offsetLeft + 0.7 * e, y + 0.02 * e)
        if (i !== mark) return
        const x = row.offsetLeft + row.offsetWidth - 1.5 * e
        c.lineWidth = e * 0.1
        c.lineCap = c.lineJoin = "round"
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 0.25 * e, y + 0.25 * e)
        c.lineTo(x + 0.75 * e, y - 0.28 * e)
        c.stroke()
      })
      const cols = Math.max(8, Math.round(w / pixel))
      const rows = Math.max(6, Math.round(h / pixel))
      const [cw, ch] = [w / cols, h / rows]
      const edge = (trigger.current?.offsetHeight ?? 40) + 0.4 * e
      const fit = s.cols === cols && s.rows === rows
      Object.assign(s, { cols, rows, cw, ch, art, side: Math.ceil(cols * 0.32), above: Math.ceil((edge + 1.5 * e) / ch), below: 9 })
      const [gw, gh] = [cols + 2 * s.side, rows + s.above + s.below]
      s.dots = fresh(gw, gh)
      s.sharp = fresh(art.width, art.height)
      s.mask = fresh(cols, rows)
      Object.assign(cv, { width: Math.round(gw * cw * dpr), height: Math.round(gh * ch * dpr) })
      Object.assign(cv.style, { width: `${gw * cw}px`, height: `${gh * ch}px`, left: `${-s.side * cw}px`, top: `${s.up ? -h - 0.4 * e - s.below * ch : edge - s.above * ch}px` })
      const data = c.getImageData(0, 0, art.width, art.height).data
      const [a, b] = colors.map(rgba)
      const old = fit ? s.grains : []
      s.grains = Array.from({ length: cols * rows }, (_, i) => {
        const [x, y] = [i % cols, Math.floor(i / cols)]
        const p = (Math.min(art.height - 1, Math.floor((y + 0.5) * ch * dpr)) * art.width + Math.min(art.width - 1, Math.floor((x + 0.5) * cw * dpr))) * 4
        const rnd = Math.random()
        const m = clamp(x / cols + (Math.random() - 0.5) * 0.35)
        const tone = 0.82 + Math.random() * 0.3
        const mouth = { nowX: cols / 2 + (x - cols / 2) * 0.25, nowY: y, mix: 0 }
        const now = old[i] ?? mouth
        return { x, y, fx: 0, fy: 0, cx: 0, cy: 0, tx: 0, ty: 0, wait: 0, time: 1, from: 0, rnd, nowX: now.nowX, nowY: now.nowY, mix: now.mix, hue: a.map((v, n) => clamp((v + (b[n] - v) * m) * tone, 0, 255)), face: [...data.slice(p, p + 4)] }
      })
      return true
    },
    [options, pixel, s],
  )

  /** Sends every pixel on its way: 1 lands the menu, -1 takes it back. */
  const fly = useCallback(
    (dir: 1 | -1) => {
      const { cols, rows, above, up: over } = s
      const [mid, half] = [cols / 2, cols / 2]
      const turning = s.dir !== 0
      // Rows are counted away from the button, so the same flight works above and below it.
      const away = (y: number) => (over ? rows - 1 - y : y)
      for (const g of s.grains) {
        const u = (g.x - mid) / half
        const v = away(g.y) / rows
        const odd = Math.random() - 0.5
        g.from = g.mix
        if (!turning && dir > 0) {
          g.nowX = mid + u * half * 0.3 + odd * 6
          g.nowY = -4
        } else if (!turning) g.nowY = away(g.y)
        g.fx = g.nowX
        g.fy = g.nowY
        if (dir > 0) {
          // Out sideways first and then down, the middle ahead of the ends.
          g.tx = g.x
          g.ty = away(g.y)
          g.cx = g.x + u * half * 0.62 * scatter + odd * 5 * scatter
          g.cy = g.fy + (g.ty - g.fy) * 0.12
          g.wait = turning ? g.rnd * 0.06 : 0.17 * Math.abs(u) ** 1.3 + g.rnd * 0.09 + (1 - v) * 0.05
          g.time = 0.3 + 0.27 * v
        } else {
          // A puff downwards, then in behind the button. A few overshoot and come out above it.
          g.tx = mid + (u * 0.42 + odd * 0.5) * half
          g.ty = g.rnd > 0.62 ? -above * (0.55 + 0.4 * g.rnd) : -above * 0.45
          g.cx = g.x + (u * 0.42 + odd * 0.3) * half * scatter
          g.cy = g.fy + rows * (0.05 + 0.26 * (1 - Math.abs(u)) * v) * scatter + 2
          g.wait = turning ? g.rnd * 0.06 : 0.16 * (1 - v) + g.rnd * 0.1
          g.time = 0.38 + 0.12 * g.rnd
        }
      }
      s.dir = dir
      s.t = 0
    },
    [s, scatter],
  )

  const letters = useCallback(
    (from: string, to: string) => {
      const [cv, el] = [ink.current, word.current]
      const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
      if (!cv || !el || !c || from === to) return
      const look = getComputedStyle(el)
      const e = parseFloat(look.fontSize)
      const cell = Math.max(1.4, pixel * 0.42)
      const font = `500 ${e / cell}px ${look.fontFamily}`
      c.font = font
      const w = Math.ceil(Math.max(c.measureText(from).width, c.measureText(to).width)) + 4
      const h = Math.ceil((1.4 * e) / cell)
      const read = (text: string) => {
        Object.assign(c.canvas, { width: w, height: h })
        c.font = font
        c.textBaseline = "middle"
        c.fillText(text, 0, h / 2)
        const { data } = c.getImageData(0, 0, w, h)
        const on: [number, number][] = []
        for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 110) on.push([i % w, Math.floor(i / w)])
        return on
      }
      const [a, b] = [read(from), read(to)]
      if (!a.length || !b.length) return
      const n = Math.max(a.length, b.length)
      s.letters = Array.from({ length: n }, (_, i) => {
        const [p, q] = [a[Math.floor((i / n) * a.length)], b[Math.floor((i / n) * b.length)]]
        return { ax: p[0], ay: p[1], bx: q[0], by: q[1], wait: Math.random() * 0.12, swing: (Math.random() - 0.5) * 2 }
      })
      const dpr = Math.min(3, devicePixelRatio || 1)
      Object.assign(cv, { width: Math.round(w * cell * dpr), height: Math.round(h * cell * dpr) })
      Object.assign(cv.style, { width: `${w * cell}px`, height: `${h * cell}px` })
      s.text = rgba(look.color)
      s.lt = 0
      el.style.opacity = "0"
    },
    [pixel, s],
  )

  const toggle = (next: boolean, pick = chosen, byKey = false) => {
    if (next === open) return
    if (next) {
      setHot(byKey ? pick : -1)
      const box = root.current?.getBoundingClientRect()
      const tall = (panel.current?.offsetHeight ?? 0) + 12
      const over = !!box && box.bottom + tall > innerHeight && box.top > tall && box.top > innerHeight - box.bottom
      // Never change sides in mid-air.
      if (s.dir === 0) {
        s.up = over
        setUp(over)
      }
    }
    setOpen(next)
    if (reduce) return setLanded(next)
    setLanded(false)
    if (s.dir === 0 || pick !== chosen) paint(options[pick].colors, pick)
    fly(next ? 1 : -1)
  }

  const pick = (i: number) => {
    const next = options[i]
    if (!next) return
    if (value === undefined) setOwn(next.value)
    if (i !== chosen) onChange?.(next.value)
    toggle(false, i)
    trigger.current?.focus({ preventScroll: true })
  }

  // The name in the button breaks up into the next one, whoever changes it.
  const name = option?.label ?? ""
  useLayoutEffect(() => {
    if (s.was === name) return
    s.hue = option ? rgba(option.colors[0]) : s.hue
    if (!reduce) letters(s.was, name)
    s.was = name
  }, [name, option, reduce, letters, s])

  useEffect(() => {
    if (!open) return
    const leave = (e: PointerEvent) => !root.current?.contains(e.target as Node) && closeRef.current()
    addEventListener("pointerdown", leave, true)
    return () => removeEventListener("pointerdown", leave, true)
  }, [open])
  const closeRef = useRef(() => {})
  useEffect(() => {
    closeRef.current = () => toggle(false)
  })

  useAnimationFrame((_, delta) => {
    const dt = (Math.min(delta, 34) / 1000) * speed
    const cv = ink.current
    if (s.lt < 0.62 && cv) {
      s.lt += dt
      const c = cv.getContext("2d")
      const cell = Math.max(1.4, pixel * 0.42)
      if (c && s.lt < 0.62) {
        const dpr = cv.width / cv.clientWidth
        c.setTransform(dpr * cell, 0, 0, dpr * cell, 0, 0)
        c.clearRect(0, 0, cv.width, cv.height)
        for (const l of s.letters) {
          const t = clamp((s.lt - l.wait) / 0.46)
          const loose = Math.sin(Math.PI * t)
          const e = inOut(t)
          c.fillStyle = `rgb(${s.text.slice(0, 3).map((v, i) => Math.round(v + (s.hue[i] - v) * loose * 0.9)).join(" ")})`
          c.fillRect(Math.round(l.ax + (l.bx - l.ax) * e + l.swing * loose * 7), Math.round(l.ay + (l.by - l.ay) * e + l.swing * loose * 4 * (l.swing > 0.4 ? -1 : 1)), 1, 1)
        }
      } else {
        c?.clearRect(0, 0, cv.width, cv.height)
        if (word.current) word.current.style.opacity = ""
      }
    }

    const view = spray.current
    const c = view?.getContext("2d")
    const [d, k] = [s.dots?.getContext("2d"), s.sharp?.getContext("2d")]
    if (!s.dir || !view || !c || !d || !k || !s.dots || !s.sharp || !s.mask || !s.art) return
    s.t += dt
    const { cols, rows, side, above, below } = s
    const [gw, gh] = [cols + 2 * side, rows + above + below]
    const dots = d.createImageData(gw, gh)
    const mask = d.createImageData(cols, rows)
    let busy = false
    for (const g of s.grains) {
      const t = clamp((s.t - g.wait) / g.time)
      const opening = s.dir > 0
      if (t < 1) busy = true
      if (!opening && t >= 0.97) continue
      if (opening && s.t < g.wait && g.fy < 0 && g.from === 0) continue
      const e = opening ? out(t) : inOut(t) * 0.9 + 0.1 * t
      const f = 1 - e
      g.nowX = f * f * g.fx + 2 * f * e * g.cx + e * e * g.tx
      g.nowY = f * f * g.fy + 2 * f * e * g.cy + e * e * g.ty
      const settle = s.t - g.wait - g.time * 0.72
      g.mix = opening ? Math.max(g.from * (1 - t), clamp(settle / 0.3)) : g.from * clamp(1 - (s.t - g.wait + 0.07) / 0.1)
      if (opening && g.mix < 1) busy = true
      const crisp = opening ? settle > 0.34 + g.rnd * 0.14 : g.mix > 0.98 && t < 0.02
      if (opening && !crisp) busy = true
      if (crisp) {
        mask.data[(g.y * cols + g.x) * 4 + 3] = 255
        continue
      }
      const px = Math.round(g.nowX) + side
      const row = Math.round(g.nowY)
      const py = s.up ? rows - 1 - row + below : row + above
      if (px < 0 || py < 0 || px >= gw || py >= gh) continue
      const q = (py * gw + px) * 4
      for (let n = 0; n < 4; n++) dots.data[q + n] = g.hue[n] + (g.face[n] - g.hue[n]) * g.mix
    }
    d.clearRect(0, 0, gw, gh)
    d.putImageData(dots, 0, 0)
    c.imageSmoothingEnabled = k.imageSmoothingEnabled = false
    c.clearRect(0, 0, view.width, view.height)
    // Where a pixel has settled, the real drawing of the menu shows through it.
    s.mask.getContext("2d")?.putImageData(mask, 0, 0)
    k.globalCompositeOperation = "copy"
    k.drawImage(s.mask, 0, 0, s.sharp.width, s.sharp.height)
    k.globalCompositeOperation = "source-in"
    k.drawImage(s.art, 0, 0)
    const dpr = view.width / (gw * s.cw)
    c.drawImage(s.sharp, side * s.cw * dpr, (s.up ? below : above) * s.ch * dpr, cols * s.cw * dpr, rows * s.ch * dpr)
    c.drawImage(s.dots, 0, 0, view.width, view.height)
    if (busy) return
    if (s.dir > 0) setLanded(true)
    else for (const g of s.grains) g.mix = 0
    s.dir = 0
    // One frame later the real menu is there, so nothing blinks.
    requestAnimationFrame(() => requestAnimationFrame(() => s.dir === 0 && c.clearRect(0, 0, view.width, view.height)))
  })

  const onKeyDown = (e: KeyboardEvent) => {
    const go = (i: number) => {
      e.preventDefault()
      setHot(clamp(i, 0, options.length - 1))
    }
    if (e.key === "Escape" || e.key === "Tab") {
      if (open && e.key === "Escape") e.stopPropagation()
      return toggle(false)
    }
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault()
      return toggle(true, chosen, true)
    }
    const now = hot < 0 ? chosen : hot
    if (open && e.key === "ArrowDown") return go(now + 1)
    if (open && e.key === "ArrowUp") return go(now - 1)
    if (open && e.key === "Home") return go(0)
    if (open && e.key === "End") return go(options.length - 1)
    if (open && (e.key === "Enter" || (e.key === " " && !typed.current.text))) {
      e.preventDefault()
      return pick(now)
    }
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey) return
    typed.current = { text: (e.timeStamp - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: e.timeStamp }
    const found = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text))
    if (found < 0) return
    if (open) setHot(found)
    else if (value === undefined) setOwn(options[found].value)
    if (!open && found !== chosen) onChange?.(options[found].value)
  }

  return (
    <div
      ref={root}
      className={cn("relative w-[17em] [line-height:1] text-[16px] text-foreground select-none [--sheet:#fff] dark:[--sheet:#1b1b1e]", className)}
      style={{ ...(surfaceColor && { "--sheet": surfaceColor }), color: textColor } as CSSProperties}
    >
      <div
        ref={panel}
        id={`${id}list`}
        role="listbox"
        aria-label={label}
        className={cn(
          "absolute inset-x-0 z-0 rounded-[1em] border border-border bg-(--sheet) p-[.35em] shadow-[0_1em_2em_-1em_rgb(0_0_0/.28)]",
          up ? "bottom-[calc(100%+.4em)]" : "top-[calc(100%+.4em)]",
          !open ? "invisible" : !landed && "opacity-0",
        )}
      >
        {options.map((o, i) => (
          <div
            key={o.value}
            id={`${id}${i}`}
            role="option"
            aria-selected={i === chosen}
            onPointerMove={() => hot !== i && setHot(i)}
            onClick={() => pick(i)}
            className={cn("relative flex cursor-pointer items-center rounded-[.7em] px-[.7em]", i === chosen ? "font-medium" : "text-current/72", i === hot && "bg-foreground/[.06]")}
            style={{ height: `${ROW}em` }}
          >
            {o.label}
            {i === chosen && <Check strokeWidth={2.4} className="ml-auto size-[1.1em]" />}
          </div>
        ))}
      </div>
      <canvas ref={spray} aria-hidden className="pointer-events-none absolute z-[1] max-w-none" />
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}list`}
        aria-activedescendant={open ? `${id}${hot < 0 ? chosen : hot}` : undefined}
        onClick={() => toggle(!open)}
        onKeyDown={onKeyDown}
        className={cn(
          "relative z-[2] flex h-[2.9em] w-full cursor-pointer touch-manipulation items-center gap-[.6em] rounded-full border border-border bg-(--sheet) px-[1.15em] text-left shadow-[0_.1em_.3em_rgb(0_0_0/.05)] outline-offset-2 outline-ring transition-[border-color] [-webkit-tap-highlight-color:transparent] focus-visible:outline-2",
          open && "border-foreground/25",
        )}
      >
        <span className="opacity-55">{label}</span>
        <span className="relative font-medium">
          <span ref={word} className="whitespace-nowrap">
            {name}
          </span>
          <canvas ref={ink} aria-hidden className="pointer-events-none absolute top-1/2 left-0 max-w-none -translate-y-1/2" />
        </span>
        <ChevronDown strokeWidth={2.4} className={cn("ml-auto size-[1.1em] transition-transform duration-300", open && "rotate-180")} />
      </button>
    </div>
  )
}
