"use client"

// Based on Spoiler Text by Kokonut UI (https://kokonutui.com/docs/texts/spoiler-text), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"

export type SpoilerTextProps = {
  /** The hidden words. They stay inline and wrap with the text around them. */
  children: ReactNode
  /** Controlled state. Leave it out and the spoiler keeps its own. */
  revealed?: boolean
  /** Starting state when uncontrolled. */
  defaultRevealed?: boolean
  /** Called when a press asks to show or hide the words. */
  onRevealedChange?: (revealed: boolean) => void
  /** Lets a second press hide the words again: the specks gather back to where you touched. */
  toggle?: boolean
  /** What screen readers hear while the text is hidden. */
  label?: string
  /** Colour of the specks. Defaults to the colour of the text. */
  speckColor?: string
  className?: string
}

// Specks per square pixel of hidden text. About one every 6px², like the
// grain on a scratch card, so even one short word reads as a solid patch.
const DENSITY = 1 / 6
const MAX_SPECKS = 5000
// How far a speck wanders, in px per second, while it shimmers in place.
const DRIFT = 7
// The reveal wave crosses the whole spoiler in this long, whatever its size.
const WAVE_MS = 520
// Once the wave passes a speck it is thrown out and fades over this long.
const FADE_MS = 360
const THROW = 70
// The numbers above were tuned on 15px text; larger type throws further.
const BASE_TYPE = 15
const END = WAVE_MS + FADE_MS
// Holding the press opens a hole this far into the wave, and waits there.
const HOLD_MS = 45
// Going back, the patch fades in once most specks are home.
const COVER_MS = 260
const TEXT_MS = 450
const TEXT_EASE = "cubic-bezier(0.23,1,0.32,1)"

type Speck = {
  x: number
  y: number
  vx: number
  vy: number
  /** Where in its twinkle the speck is, 0 to 1. */
  phase: number
  /** Twinkles per second. */
  rate: number
  size: number
  /** The rectangle (one per line) the speck is kept inside. */
  box: number
  /** How hard the wave throws it, 0.5 to 1.5. */
  push: number
}
type Box = { left: number; top: number; right: number; bottom: number }
type Point = { x: number; y: number }

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** Distance from a point to the farthest corner of the text: how far the wave has to travel. */
const reach = (at: Point, w: number, h: number) =>
  Math.max(Math.hypot(at.x, at.y), Math.hypot(w - at.x, at.y), Math.hypot(at.x, h - at.y), Math.hypot(w - at.x, h - at.y))
/** When an ease-out wave gets `share` of the way, in ms. */
const arrival = (share: number) => WAVE_MS * (1 - Math.cbrt(1 - clamp(share)))

function makeSpecks(boxes: Box[]): Speck[] {
  const specks: Speck[] = []
  const area = boxes.reduce((sum, b) => sum + (b.right - b.left) * (b.bottom - b.top), 0)
  const scale = Math.min(1, MAX_SPECKS / Math.max(1, area * DENSITY))
  const grain = 1 / Math.sqrt(scale) // fewer specks than the area asks for: larger ones cover the same
  boxes.forEach((box, index) => {
    const width = box.right - box.left
    const height = box.bottom - box.top
    const count = Math.round(width * height * DENSITY * scale)
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = DRIFT * (0.3 + Math.random() * 0.7)
      specks.push({
        x: box.left + Math.random() * width,
        y: box.top + Math.random() * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        phase: Math.random(),
        rate: 0.35 + Math.random() * 0.9,
        size: (Math.random() < 0.18 ? 1.5 : 1) * grain,
        box: index,
        push: 0.5 + Math.random(),
      })
    }
  })
  return specks
}

/** A speck drifts and bounces around inside its own line. */
function drift(s: Speck, dt: number, box: Box) {
  s.x += s.vx * dt
  s.y += s.vy * dt
  s.phase = (s.phase + s.rate * dt) % 1
  if (s.x < box.left || s.x > box.right) {
    s.vx = -s.vx
    s.x = clamp(s.x, box.left, box.right)
  }
  if (s.y < box.top || s.y > box.bottom) {
    s.vy = -s.vy
    s.y = clamp(s.y, box.top, box.bottom)
  }
}

/** Whether a speck sits outside the patch's rounded corner. */
function cut(s: Speck, b: Box, r: number) {
  const x = Math.max(b.left + r - s.x, s.x + s.size - b.right + r, 0)
  const y = Math.max(b.top + r - s.y, s.y + s.size - b.bottom + r, 0)
  return x * x + y * y > r * r
}

/**
 * Inline text hidden under a field of drifting specks, like a spoiler in a chat app.
 * Press it and the specks are blown away from the point you touched while the words come
 * into focus. The whole thing runs on one clock, so it can turn back at any moment.
 */
export function SpoilerText({
  children,
  revealed: revealedProp,
  defaultRevealed = false,
  onRevealedChange,
  toggle = false,
  label = "Hidden text. Activate to reveal.",
  speckColor,
  className,
}: SpoilerTextProps) {
  const [own, setOwn] = useState(defaultRevealed)
  const revealed = revealedProp ?? own
  const [settled, setSettled] = useState(revealed) // revealed, and the last speck is gone
  const [covered, setCovered] = useState(!revealed) // the soft patch under the specks
  const root = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const clock = useRef(revealed ? END : 0) // ms into the reveal; hiding runs it backwards
  const target = useRef(revealed ? END : 0)
  const press = useRef<Point | null>(null) // where it was touched, in client coordinates
  const wake = useRef(() => {})

  if (!revealed && settled) setSettled(false)
  const showSpecks = !settled

  useLayoutEffect(() => {
    target.current = revealed ? END : 0
    wake.current()
  }, [revealed])

  useLayoutEffect(() => {
    const rootEl = root.current
    const textEl = text.current
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!showSpecks || !rootEl || !textEl || !el || !ctx) return

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
    let boxes: Box[] = []
    let specks: Speck[] = []
    let width = 0 // of the text; the canvas is `bleed` larger on every side
    let height = 0
    let bleed = 0
    let throwBy = 0
    let corner = 0 // radius of the patch
    let origin: Point = { x: 0, y: 0 }
    let frame = 0
    let last = 0
    let visible = true

    // The words follow the same clock as the specks, so both turn back together.
    const words = textEl.animate(
      reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, filter: "blur(6px)" },
            { opacity: 1, filter: "blur(0px)" },
          ],
      { duration: TEXT_MS, easing: TEXT_EASE, fill: "both" },
    )
    words.pause()
    words.currentTime = Math.min(TEXT_MS, clock.current)

    /**
     * Puts the canvas over the text and finds each line's box inside it. Inline text over
     * several lines has no single box to position against, and browsers disagree on where its
     * absolute children go. So the canvas is parked at 0,0, measured, then moved by the
     * difference. Its measured size also gives any CSS scale on the way.
     */
    let scale = 1
    let bounds: Box = { left: 0, top: 0, right: 0, bottom: 0 }
    const place = () => {
      const lines = [...rootEl.getClientRects()].filter((r) => r.width > 0)
      if (!lines.length) return false
      bounds = {
        left: Math.min(...lines.map((r) => r.left)),
        top: Math.min(...lines.map((r) => r.top)),
        right: Math.max(...lines.map((r) => r.right)),
        bottom: Math.max(...lines.map((r) => r.bottom)),
      }
      el.style.left = el.style.top = "0px"
      el.style.width = el.style.height = "100px"
      const parked = el.getBoundingClientRect()
      scale = parked.width / 100 || 1
      width = (bounds.right - bounds.left) / scale
      height = (bounds.bottom - bounds.top) / scale
      const type = Math.max(1, parseFloat(getComputedStyle(rootEl).fontSize) / BASE_TYPE)
      corner = parseFloat(getComputedStyle(rootEl).borderTopLeftRadius) || 0
      throwBy = reduced ? 0 : (THROW * type * FADE_MS) / 1000
      bleed = Math.ceil(throwBy * 1.5)
      // Never past the page's right edge, where it would add a scrollbar.
      const room = (document.documentElement.clientWidth - bounds.right) / scale
      const right = clamp(room, 0, bleed)
      el.style.left = `${(bounds.left - parked.left) / scale - bleed}px`
      el.style.top = `${(bounds.top - parked.top) / scale - bleed}px`
      const w = width + bleed + right
      const h = height + bleed * 2
      const dpr = Math.min(devicePixelRatio || 1, 2) * Math.max(1, scale)
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      el.style.width = `${w}px`
      el.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, bleed * dpr, bleed * dpr)
      boxes = lines.map((r) => ({
        left: (r.left - bounds.left) / scale,
        top: (r.top - bounds.top) / scale,
        right: (r.right - bounds.left) / scale,
        bottom: (r.bottom - bounds.top) / scale,
      }))
      return true
    }
    const layout = () => {
      if (place()) specks = makeSpecks(boxes)
      takePress()
    }
    /** The wave starts where you touched, or at the start of the first line. */
    const takePress = () => {
      const first = boxes[0]
      if (press.current) {
        const now = rootEl.getClientRects()[0]
        // The page may have scrolled since the boxes were measured.
        const dx = now && first ? now.left - (bounds.left + first.left * scale) : 0
        const dy = now && first ? now.top - (bounds.top + first.top * scale) : 0
        origin = { x: (press.current.x - dx - bounds.left) / scale, y: (press.current.y - dy - bounds.top) / scale }
      } else if (first) origin = { x: first.left + 4, y: (first.top + first.bottom) / 2 }
    }

    const draw = (now: number) => {
      const ms = last ? clamp(now - last, 0, 50) : 0
      last = now
      const goal = target.current
      const t = clock.current < goal ? Math.min(goal, clock.current + ms) : Math.max(goal, clock.current - ms)
      clock.current = t
      words.currentTime = t <= HOLD_MS && goal <= HOLD_MS ? 0 : Math.min(TEXT_MS, t)

      setCovered(goal < END && t < COVER_MS)

      ctx.clearRect(-bleed, -bleed, el.width, el.height)
      ctx.fillStyle = getComputedStyle(el).color
      const far = reach(origin, width, height) || 1
      for (const s of specks) {
        if (!reduced) drift(s, ms / 1000, boxes[s.box])
        if (cut(s, boxes[s.box], corner)) continue
        const dx = s.x - origin.x
        const dy = s.y - origin.y
        const length = Math.hypot(dx, dy) || 1
        // How far out this speck is: 0 at home, 1 thrown and gone.
        const out = clamp((t - arrival(length / far)) / FADE_MS)
        if (t > 0 && out >= 1) continue
        // Each speck twinkles between faint and full, out of step with the
        // others, so the patch shimmers instead of flashing.
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(s.phase * Math.PI))
        ctx.globalAlpha = twinkle * (1 - out) * 0.9
        const by = (throwBy * s.push * out) / length
        ctx.fillRect(s.x + dx * by, s.y + dy * by, s.size, s.size)
      }
      ctx.globalAlpha = 1

      if (t >= END && goal >= END) return setSettled(true)
      if ((!reduced || t !== goal) && visible) frame = requestAnimationFrame(draw)
      else frame = 0
    }
    const start = () => {
      if (frame) return
      last = 0
      frame = requestAnimationFrame(draw)
    }
    wake.current = () => {
      if (clock.current <= 0 || clock.current >= END) takePress()
      if (visible) start()
    }

    layout()
    start()

    // Text rewraps when its container changes width; lay the specks out again.
    const resize = new ResizeObserver(() => {
      layout()
      start()
    })
    resize.observe(rootEl.parentElement ?? rootEl)
    let mounted = true
    document.fonts?.ready.then(() => mounted && (layout(), start()))

    // Off screen, the shimmer stops.
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      if (visible) start()
      else {
        cancelAnimationFrame(frame)
        frame = 0
      }
    })
    seen.observe(rootEl)

    // A still patch (reduced motion) has to be painted again when the theme changes.
    const theme = new MutationObserver(start)
    for (let up: Element | null = rootEl; up; up = up.parentElement) theme.observe(up, { attributes: true, attributeFilter: ["class", "style"] })

    return () => {
      mounted = false
      wake.current = () => {}
      cancelAnimationFrame(frame)
      words.cancel()
      resize.disconnect()
      seen.disconnect()
      theme.disconnect()
    }
  }, [showSpecks])

  const change = useCallback(
    (at: Point | null) => {
      press.current = at
      setOwn(!revealed)
      onRevealedChange?.(!revealed)
    },
    [revealed, onRevealedChange],
  )

  const active = !revealed || toggle

  const onClick = (event: MouseEvent<HTMLSpanElement>) => {
    // Dragging over the shown words selects them instead of hiding them.
    if (revealed && getSelection()?.toString() && root.current?.contains(getSelection()!.anchorNode)) return
    // A press from assistive tech has no position; start from the first line instead.
    change(event.detail === 0 ? null : { x: event.clientX, y: event.clientY })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    if (!event.repeat) change(null)
  }

  const hold = (event: PointerEvent<HTMLSpanElement>) => {
    if (revealed || event.button !== 0 || clock.current > 0) return
    press.current = { x: event.clientX, y: event.clientY }
    wake.current()
    target.current = HOLD_MS
  }
  const letGo = () => {
    if (!revealed) target.current = 0
    wake.current()
  }

  return (
    <span
      ref={root}
      role={active ? "button" : undefined}
      // -1 keeps focus here when the keyboard opened it, instead of falling back to the page.
      tabIndex={active ? 0 : -1}
      aria-label={revealed ? undefined : label}
      aria-expanded={toggle ? revealed : undefined}
      onClick={active ? onClick : undefined}
      onKeyDown={active ? onKeyDown : undefined}
      onPointerDown={active ? hold : undefined}
      onPointerCancel={letGo}
      onPointerLeave={letGo}
      className={cn(
        "relative rounded-[.2em] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]",
        "transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
        active && "cursor-pointer [-webkit-tap-highlight-color:transparent]",
        !active && "outline-hidden",
        covered && "bg-foreground/[.06] hover:bg-foreground/10",
        className,
      )}
    >
      <span ref={text} aria-hidden={revealed ? undefined : true} className={revealed ? undefined : "opacity-0 select-none"}>
        {children}
      </span>
      {showSpecks && (
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute max-w-none" style={{ color: speckColor }} />
      )}
    </span>
  )
}
