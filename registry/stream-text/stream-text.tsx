"use client"

// Rebuilt from Streaming text by Kubai (https://x.com/Kubai087/status/2132276886772269225). Only the video was used.
import { useEffect, useMemo, useRef, type CSSProperties } from "react"
import { cn } from "@/lib/utils"

export type StreamTextProps = {
  /** The reply so far. It may keep growing: new words join the queue. */
  text: string
  effect?: "edge" | "decode" | "pixels" | "blur" | "rise"
  /** What arrives together. */
  unit?: "letter" | "word" | "phrase"
  /** Letters per second. */
  speed?: number
  /** How many letters are still settling behind the newest one (edge, decode, pixels). */
  tail?: number
  /** How long one unit takes to settle, in ms (blur, rise). */
  duration?: number
  playing?: boolean
  /** Shows everything at once, as a reader who does not want to wait. */
  skip?: boolean
  /** Colour next to the settled text. */
  color?: string
  /** Colour at the very front. */
  frontColor?: string
  onDone?: () => void
  className?: string
}

const GLYPHS = "aeounmrcsvxz.:;,'-+=il"
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Index at which the unit that holds each letter starts. */
function starts(text: string, unit: NonNullable<StreamTextProps["unit"]>) {
  const ends = unit === "word" ? /\s/ : /[,.;:!?\n]/
  let from = 0
  return Array.from(text, (_, i) => {
    if (unit === "letter") return i
    if (i && ends.test(text[i - 1]) && !ends.test(text[i])) from = i
    return from
  })
}

/**
 * Writes a reply as it streams in. Five ways to arrive: a coloured soft edge, letters that decode,
 * pixels that sharpen, a blur, or a small rise. Lines never move once a word has its place.
 */
export function StreamText({
  text,
  effect = "edge",
  unit = "letter",
  speed = 90,
  tail = 16,
  duration = 420,
  playing = true,
  skip = false,
  color = "#6d4df2",
  frontColor = "#ff8fb8",
  onDone,
  className,
}: StreamTextProps) {
  const root = useRef<HTMLParagraphElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const kick = useRef<() => void>(() => {})
  const live = useRef({ text, speed, tail, duration, playing, skip, onDone })
  useEffect(() => {
    live.current = { text, speed, tail, duration, playing, skip, onDone }
    kick.current()
  })

  // Words are kept whole, and every letter keeps its own box from the first frame.
  const words = useMemo(() => {
    const out: { word: string; at: number; gap: string }[] = []
    for (const m of text.matchAll(/(\S+)(\s*)/g)) out.push({ word: m[1], at: m.index, gap: m[2] })
    return out
  }, [text])

  useEffect(() => {
    const p = root.current
    const layer = canvas.current
    if (!p || !layer) return
    const pen = layer.getContext("2d")!
    const small = document.createElement("canvas")
    const dot = small.getContext("2d", { willReadFrequently: true })!
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const born: number[] = []
    const settled = new Set<number>()
    let specks: { x: number; y: number; vx: number; vy: number; life: number }[] = []
    let head = 0
    let frame = 0
    let last = 0
    let told = false
    let seenText = ""
    let begin: number[] = []

    const settle = (el: HTMLElement, i: number) => {
      settled.add(i)
      delete el.dataset.glyph
      el.style.cssText = "opacity:1"
    }
    const draw = (now: number) => {
      frame = 0
      const { text, speed, tail, duration, playing, skip, onDone } = live.current
      if (text !== seenText) {
        if (!text.startsWith(seenText)) {
          // Another reply: start over
          head = 0
          born.length = 0
          settled.clear()
        }
        seenText = text
        begin = starts(text, unit)
        told = false
      }
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      const all = skip || still
      const trailing = effect === "edge" || effect === "decode" || effect === "pixels"
      const goal = text.length + (trailing ? tail : 0)
      if (all) head = goal
      else if (playing) head = Math.min(goal, head + speed * dt)

      const dpr = Math.min(devicePixelRatio || 1, 2)
      if (effect === "pixels") {
        const [w, h] = [p.offsetWidth + 32, p.offsetHeight + 32]
        if (layer.width !== Math.round(w * dpr) || layer.height !== Math.round(h * dpr)) {
          layer.width = Math.round(w * dpr)
          layer.height = Math.round(h * dpr)
        }
        pen.setTransform(1, 0, 0, 1, 0, 0)
        pen.clearRect(0, 0, layer.width, layer.height)
        pen.setTransform(dpr, 0, 0, dpr, 16 * dpr, 16 * dpr)
        pen.imageSmoothingEnabled = false
      }
      const style = getComputedStyle(p)
      const size = parseFloat(style.fontSize)
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`

      let busy = false
      for (const el of p.querySelectorAll<HTMLElement>("[data-at]")) {
        const i = Number(el.dataset.at)
        if (settled.has(i)) continue
        if (all) {
          settle(el, i)
          continue
        }
        if (head <= begin[i]) {
          busy = true
          break // letters are in order: nothing after this one has started
        }
        const behind = head - begin[i]
        if (trailing) {
          const t = clamp(behind / tail)
          if (t >= 1) {
            settle(el, i)
            continue
          }
          busy = true
          if (effect === "edge") {
            el.style.opacity = String(t * t * (3 - 2 * t))
            el.style.color = `color-mix(in oklab, currentColor ${Math.round(clamp(t * 1.5 - 0.5) * 100)}%, color-mix(in oklab, var(--near) ${Math.round(clamp(t * 1.8) * 100)}%, var(--front)))`
          } else if (effect === "decode") {
            const step = Math.floor(now / 55) + i * 7
            el.style.cssText = "opacity:1;-webkit-text-fill-color:transparent"
            el.style.setProperty("--glyph-mix", `${Math.round(t * 100)}%`)
            el.style.setProperty("--glyph-in", String(mix(0.25, 0.85, t)))
            el.dataset.glyph = GLYPHS[Math.floor(Math.abs(Math.sin(step * 12.9898) * 43758.5453)) % GLYPHS.length]
          } else {
            const px = mix(size * 0.21, size * 0.07, t)
            const [x, y, w, h] = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]
            small.width = Math.ceil(w / px) + 1
            small.height = Math.ceil(h / px) + 1
            dot.setTransform(1 / px, 0, 0, 1 / px, 0, 0)
            dot.font = font
            dot.fillStyle = style.color
            const box = dot.measureText("x")
            dot.fillText(el.textContent!, 0, (h - box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2 + box.fontBoundingBoxAscent)
            pen.globalAlpha = mix(0.55, 1, t)
            pen.drawImage(small, x, y, small.width * px, small.height * px)
            if (born[i] === undefined) {
              born[i] = now
              for (let k = 0; k < 2; k++) specks.push({ x: x + Math.random() * w, y: y + h * (0.25 + Math.random() * 0.5), vx: 8 + Math.random() * 40, vy: -30 - Math.random() * 34, life: 1 })
            }
          }
        } else {
          born[i] ??= now
          const t = clamp((now - born[i]) / duration)
          if (t >= 1) {
            settle(el, i)
            continue
          }
          busy = true
          const e = 1 - (1 - t) ** 3
          el.style.opacity = String(e)
          el.style.filter = `blur(${((1 - e) * size * (effect === "blur" ? 0.28 : 0.09)).toFixed(2)}px)`
          if (effect === "rise") el.style.transform = `translateY(${((1 - e) * 0.55).toFixed(3)}em)`
        }
      }
      if (effect === "pixels") {
        const px = size * 0.13
        pen.fillStyle = style.color
        specks = specks.filter((s) => (s.life -= dt * 2.2) > 0)
        for (const s of specks) {
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.vy += 60 * dt
          pen.globalAlpha = s.life * 0.5
          pen.fillRect(Math.round(s.x / px) * px, Math.round(s.y / px) * px, px, px)
        }
      }
      if (!busy && !specks.length) {
        if (!told && text) {
          told = true
          onDone?.()
        }
        return
      }
      if (playing || specks.length) frame = requestAnimationFrame(draw)
    }
    kick.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    // A new effect or unit writes the text again.
    for (const el of p.querySelectorAll<HTMLElement>("[data-at]")) {
      delete el.dataset.glyph
      el.style.cssText = "opacity:0"
    }
    pen.clearRect(0, 0, layer.width, layer.height)
    kick.current()
    return () => {
      cancelAnimationFrame(frame)
      kick.current = () => {}
    }
  }, [effect, unit])

  return (
    <p ref={root} className={cn("relative whitespace-pre-wrap", className)} style={{ "--near": color, "--front": frontColor } as CSSProperties}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map(({ word, at, gap }) => (
          <span key={at}>
            <span className="inline-block whitespace-nowrap">
              {Array.from({ length: word.length }, (_, i) => (
                <span
                  key={i}
                  data-at={at + i}
                  style={{ opacity: 0 }}
                  className="inline-block after:pointer-events-none data-[glyph]:relative data-[glyph]:after:absolute data-[glyph]:after:inset-x-0 data-[glyph]:after:text-center data-[glyph]:after:opacity-[var(--glyph-in)] data-[glyph]:after:content-[attr(data-glyph)] data-[glyph]:after:[-webkit-text-fill-color:color-mix(in_oklab,var(--near)_var(--glyph-mix),var(--front))]"
                >
                  {word[i]}
                </span>
              ))}
            </span>
            {gap}
          </span>
        ))}
      </span>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -inset-4 size-[calc(100%+2rem)]" />
    </p>
  )
}
