"use client"

// Shaped by the Burn Scroll Transition of Osmo (https://www.osmo.supply/resource/burn-scroll-transition).
// The fire here is Copia's own: it feeds on scroll speed, throws sparks and settles to a thin line of embers.

import { Children, type FocusEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type BurnScrollProps = {
  /** The sections, top to bottom. Each one fills the scroll area; give it its own background. */
  children: ReactNode
  /** The four layers of the burning edge, from the paper to the flame. */
  charColor?: string
  emberColor?: string
  flameColor?: string
  glowColor?: string
  /** How much scroll speed feeds the fire. 0 keeps a calm edge. */
  heat?: number
  /** Height of the fire at rest (px). */
  thickness?: number
  /** Sparks that fly off the edge while it moves. */
  sparks?: boolean
  className?: string
}

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }

const LAYERS = 4
const SPARKS = 36
/** Share of each scroll step the reader rests on a whole section, split between both ends. */
const REST = 0.16

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Smooth noise from 0 to 1, over a line and time. */
function noise(x: number, y: number) {
  const hash = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = x - i
  const v = y - j
  const a = u * u * u * (u * (u * 6 - 15) + 10)
  const b = v * v * v * (v * (v * 6 - 15) + 10)
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b)
}

/** Nearest ancestor that scrolls, or null for the window. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node === document.body || node === document.documentElement ? null : node
  }
  return null
}

/**
 * Sections that burn away as the page scrolls: the edge of the fire climbs the
 * screen and leaves the next section behind it. It uses whatever already scrolls.
 */
export function BurnScroll({
  children,
  charColor = "#8f1d14",
  emberColor = "#ec4310",
  flameColor = "#ff7a4d",
  glowColor = "#ffc046",
  heat = 1,
  thickness = 58,
  sparks = true,
  className,
}: BurnScrollProps) {
  const sections = Children.toArray(children)
  const count = sections.length
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const fire = useRef<SVGSVGElement>(null)
  const options = useRef({ heat, thickness, sparks })
  const [height, setHeight] = useState(0)

  useEffect(() => {
    options.current = { heat, thickness, sparks }
  }, [heat, thickness, sparks])

  // The stage is as tall as the scroll area, which is not always the window.
  useLayoutEffect(() => {
    const scroller = scrollParent(root.current)
    const measure = () => setHeight(scroller ? scroller.clientHeight : window.innerHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller ?? document.documentElement)
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [])

  useEffect(() => {
    const el = root.current
    const box = stage.current
    const svg = fire.current
    if (!el || !box || !svg || !height) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const panels = [...box.querySelectorAll<HTMLElement>("[data-panel]")]
    const layers = [...svg.querySelectorAll("path")]
    const dots = [...svg.querySelectorAll("circle")]
    const flying: Spark[] = []
    const scroller = scrollParent(el)
    let frame = 0
    let last = 0
    let before = NaN
    let burn = 0 // how strong the fire is right now, fed by speed
    let clock = 0

    const draw = (now: number) => {
      frame = 0
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
      last = now
      const width = box.clientWidth
      const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0
      const position = clamp((top - el.getBoundingClientRect().top) / height, 0, count - 1)
      const speed = Number.isNaN(before) ? 0 : Math.abs(position - before) / dt
      before = position
      const { heat, thickness, sparks } = options.current
      burn += (Math.min(1.6, speed * 0.9) * heat - burn) * (1 - Math.exp(-dt * (speed * 0.9 * heat > burn ? 9 : 2.6)))
      if (calm) burn = 0
      else clock += dt * (0.35 + burn * 1.1)

      const index = Math.min(count - 2, Math.floor(position))
      const t = clamp((position - index - REST / 2) / (1 - REST))
      const live = t > 0 && t < 1
      panels.forEach((panel, i) => {
        const shown = i === index || (i === index + 1 && t > 0)
        panel.style.visibility = shown ? "visible" : "hidden"
        panel.style.pointerEvents = i === (t < 0.5 ? index : index + 1) ? "" : "none"
        if (!shown) return
        const inner = panel.firstElementChild as HTMLElement
        // The old section drifts up a little once the fire hides its foot, so the fire is not a flat wipe.
        inner.style.transform = calm ? "" : `translate3d(0, ${i === index ? -(Math.max(0, t - 0.3) ** 2) * height * 0.18 : 0}px, 0)`
        if (i === index || t === 1) panel.style.clipPath = ""
      })
      svg.style.visibility = live || flying.length ? "visible" : "hidden"
      svg.style.zIndex = String(index * 2 + 1)

      if (live) {
        const body = thickness * clamp(height / 760, 0.55, 1.1) * (0.6 + 0.6 * burn)
        const swell = Math.min(height * 0.16, 90) * (0.75 + 0.35 * burn)
        const base = mix(height + swell * 1.2, -swell * 1.2 - body * 1.9, t)
        const steps = Math.ceil(width / 9)
        const seed = index * 17.3
        const lift = t * 2.2
        const edges: string[] = []
        const line: number[] = []
        // One more edge than layers: the last one is where the new section starts.
        for (let k = 0; k <= LAYERS; k++) {
          let d = ""
          for (let s = 0; s <= steps; s++) {
            const x = (s / steps) * width
            const u = x / 260
            const wide = noise(u + seed, lift + clock * 0.25) + 0.5 * noise(u * 2.3 + seed + 9, lift * 1.4 + clock * 0.5) + 0.2 * noise(u * 7 + seed + 4, clock * 0.8) - 0.85
            // Every layer has its own thickness along the line, so they pinch and swell.
            const share = 0.35 + 1.3 * noise(u * 1.7 + seed + k * 5.1, lift * 1.3 + clock * 0.6 + k)
            const own = (k * body * share) / LAYERS
            // Tongues reach up when the fire is fed; the paper side reaches the most.
            const tongue = Math.pow(noise(x / 46 + seed + k * 3.7, clock * 1.9 + k), 2) * body * 0.9 * burn * (1 - k / LAYERS)
            const y = base + wide * swell * 1.35 + own - tongue
            if (k === LAYERS) line.push(x, y)
            d += `${s ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`
          }
          edges.push(`${d}L${width} ${height + 200}L0 ${height + 200}Z`)
        }
        layers.forEach((layer, k) => layer.setAttribute("d", edges[k]))
        panels[index + 1].style.clipPath = `path("${edges[LAYERS]}")`
        if (sparks && !calm && burn > 0.12) {
          let born = Math.random() < burn * dt * 60 ? 1 + Math.round(burn) : 0
          while (born-- > 0 && flying.length < SPARKS) {
            const at = Math.floor(Math.random() * (line.length / 2)) * 2
            flying.push({ x: line[at], y: line[at + 1] - body * 0.7, vx: (Math.random() - 0.5) * 70, vy: -60 - Math.random() * 190 * (0.5 + burn), age: 0, life: 0.5 + Math.random() * 0.8, size: 1 + Math.random() * 2.1 })
          }
        }
      }

      if (!live) layers.forEach((layer) => layer.setAttribute("d", ""))

      for (let i = flying.length - 1; i >= 0; i--) {
        const spark = flying[i]
        spark.age += dt
        spark.vx += (Math.random() - 0.5) * 420 * dt
        spark.vy += 40 * dt
        spark.x += spark.vx * dt
        spark.y += spark.vy * dt
        if (spark.age > spark.life) flying.splice(i, 1)
      }
      dots.forEach((dot, i) => {
        const spark = flying[i]
        dot.setAttribute("r", spark ? (spark.size * (1 - spark.age / spark.life)).toFixed(2) : "0")
        if (!spark) return
        dot.setAttribute("cx", spark.x.toFixed(1))
        dot.setAttribute("cy", spark.y.toFixed(1))
      })

      // It keeps breathing while an edge is on screen, and sleeps on a whole section.
      if ((!calm && live) || flying.length || burn > 0.01) wake()
      else last = 0
    }
    const wake = () => {
      frame ||= requestAnimationFrame(draw)
    }
    let near = true
    const seen = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting
      if (near) wake()
      else {
        cancelAnimationFrame(frame)
        frame = 0
      }
    })
    seen.observe(el)
    const scrolled = () => near && wake()
    const source: HTMLElement | Window = scroller ?? window
    source.addEventListener("scroll", scrolled, { passive: true })
    wake()
    return () => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      source.removeEventListener("scroll", scrolled)
    }
  }, [count, height])

  /** Tabbing into a section that is still covered scrolls to it. */
  const reveal = (event: FocusEvent, i: number) => {
    const el = root.current
    if (!el || !height || !(event.target as HTMLElement).matches(":focus-visible")) return
    const scroller = scrollParent(el)
    const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0
    const from = (top - el.getBoundingClientRect().top) / height
    if (Math.abs(from - i) > 0.4) (scroller ?? window).scrollBy({ top: (i - from) * height, behavior: "instant" })
  }

  return (
    <div ref={root} className={cn("relative w-full", className)} style={{ height: height ? height * count : `${count * 100}svh` }}>
      <div ref={stage} className="sticky top-0 h-svh w-full overflow-clip" style={height ? { height } : undefined}>
        {/* The fire sits between the section that burns (even z-index) and the one behind it. */}
        {sections.map((section, i) => (
          <div key={i} data-panel="" onFocus={(event) => reveal(event, i)} className="absolute inset-0 overflow-clip" style={{ zIndex: i * 2, visibility: i ? "hidden" : undefined }}>
            <div className="absolute inset-0 will-change-transform *:size-full">{section}</div>
          </div>
        ))}
        <svg ref={fire} aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" style={{ zIndex: 1, visibility: "hidden" }}>
          {[charColor, emberColor, flameColor, glowColor].map((color, k) => (
            <path key={k} fill={color} />
          ))}
          {Array.from({ length: SPARKS }, (_, i) => (
            <circle key={i} r={0} fill={i % 3 ? glowColor : flameColor} />
          ))}
        </svg>
      </div>
    </div>
  )
}
