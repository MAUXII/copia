"use client"

// Rebuilt from the preview of Genie save by DesignBookmark (https://designbookmark.com/motion/genie-save). No source code was used.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react"
import { ArrowDownToLine, Check } from "lucide-react"
import { cn } from "@/lib/utils"

export type GenieSaveProps = {
  /** The photo to save. */
  src: string
  /** What the photo shows. */
  alt: string
  /** Width of the photo, in px. It never gets wider than its container. */
  width?: number
  /** Height of the photo, in px. */
  height?: number
  /** Corner radius of the photo, in px. */
  radius?: number
  /** Space between the photo and the button, in px. */
  gap?: number
  /** Moves the button left (negative) or right of the middle, in px. The funnel bends to follow it. */
  buttonOffset?: number
  /** Whether the photo is in the button. Leave it out to let the component keep it. */
  saved?: boolean
  /** Starts with the photo in the button. */
  defaultSaved?: boolean
  /** Called when the photo is sent into the button, or taken out. */
  onSavedChange?: (saved: boolean) => void
  /** Name of the button for screen readers. */
  label?: string
  /** Icon while the photo is out. */
  icon?: ReactNode
  /** Icon once the photo is in. */
  savedIcon?: ReactNode
  /** The button. Defaults to the theme's muted surface. */
  buttonColor?: string
  /** The icon. Defaults to the theme's foreground. */
  iconColor?: string
  className?: string
}

const BUTTON = 48
// The playhead, in seconds: first the lower edge is drawn in, then everything runs down the funnel.
const NECK = 0.32
const SLIDE = 0.42
const END = NECK + SLIDE
const BACK = 0.44 // the way out is quicker
const STRETCH = 25 // px the lower edge drops while the neck forms
const PULL = 70 // px of hand that form the neck
const LET_GO = NECK + 0.05 // pulled past here, the button takes the rest
const HOME = { type: "spring", stiffness: 420, damping: 19 } as const
const PRESS = { type: "spring", stiffness: 520, damping: 20 } as const
const GULP = { type: "spring", stiffness: 480, damping: 14 } as const
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Playhead to how far the neck has formed. Below 0 (spring overshoot) the lower edge flares a little. */
const neckAt = (u: number) => (u < 0 ? Math.max(-0.1, u / NECK) : smooth(Math.min(1, u / NECK)))
/** Playhead to how far the photo has run down the funnel. */
const slideAt = (u: number) => Math.pow(clamp((u - NECK) / SLIDE, 0, 1), 1.45)

type Baked = { levels: HTMLCanvasElement[]; ratio: number }

/** Cuts the photo to size with its round corners, in halving sizes so narrow rows stay smooth. */
function bake(img: HTMLImageElement, w: number, h: number, radius: number, ratio: number): Baked | null {
  if (!img.complete || !img.naturalWidth) return null
  const levels: HTMLCanvasElement[] = []
  const height = Math.max(1, Math.round(h * ratio))
  for (let width = Math.round(w * ratio); width >= 16 && levels.length < 5; width = Math.round(width / 2)) {
    const c = document.createElement("canvas")
    c.width = width
    c.height = height
    const g = c.getContext("2d")
    if (!g) return null
    g.imageSmoothingQuality = "high"
    const above = levels[levels.length - 1]
    if (above) g.drawImage(above, 0, 0, width, height)
    else {
      g.beginPath()
      g.roundRect(0, 0, width, height, radius * ratio)
      g.clip()
      // The same crop as object-fit: cover.
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight)
      const sw = w / k
      const sh = h / k
      g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, width, height)
    }
    levels.push(c)
  }
  return { levels, ratio }
}

/**
 * Press the button and the photo pours into it through a curved funnel, row by row. Press again
 * and it flows back out. The photo can also be pulled down by hand.
 */
export function GenieSave({
  src,
  alt,
  width = 264,
  height = 174,
  radius = 18,
  gap = 58,
  buttonOffset = 0,
  saved: controlled,
  defaultSaved = false,
  onSavedChange,
  label = "Save photo",
  icon = <ArrowDownToLine />,
  savedIcon = <Check />,
  buttonColor,
  iconColor,
  className,
}: GenieSaveProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultSaved)
  const saved = controlled ?? own
  const [landed, setLanded] = useState(saved)

  const rootRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const baked = useRef<Baked | null>(null)
  const run = useRef<{ stop: () => void } | null>(null)
  const grab = useRef<{ id: number; x: number; y: number; u: number; scale: number } | null>(null)
  const shown = useRef(saved) // where the photo is, or is heading

  const head = useMotionValue(saved ? END : 0)
  const lean = useMotionValue(0) // sideways pull of the hand, in px
  const press = useMotionValue(1)
  const flat = useTransform(head, (u) => (Math.abs(u) < 0.0005 ? 1 : 0))
  const faded = useTransform(head, (u) => 1 - clamp(u / END, 0, 1))

  // Room around the photo for the overshoot, the lean and a button that sits outside it.
  const margin = 48 + Math.max(0, Math.ceil(Math.abs(buttonOffset) - width / 2 + BUTTON / 2))
  const mouth = height + gap + BUTTON / 2 // middle of the button, from the top of the photo

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    const img = imgRef.current
    if (!canvas || !root || !img || reduce) return
    const u = head.get()
    const g = canvas.getContext("2d")
    if (!g) return
    const w = root.offsetWidth
    if (Math.abs(u) < 0.0005 || u >= END || !w) {
      g.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    // One canvas pixel per screen pixel, even when a parent is scaled.
    const ratio = Math.min(4, (root.getBoundingClientRect().width / w) * devicePixelRatio) || 1
    if (!baked.current || baked.current.ratio !== ratio) baked.current = bake(img, w, height, radius, ratio)
    if (!baked.current) return
    const { levels } = baked.current
    const cw = Math.round((w + margin * 2) * ratio)
    const ch = Math.round((mouth + margin) * ratio)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
    } else g.clearRect(0, 0, cw, ch)

    const neck = neckAt(u)
    const drop = slideAt(u) * mouth
    const hand = lean.get() * (1 - slideAt(u))
    const stretch = STRETCH * neck
    const full = levels[0].height
    const first = Math.round((margin + drop) * ratio)
    const last = Math.min(ch, Math.round((margin + drop + height + stretch) * ratio), Math.round((margin + mouth) * ratio))
    let v = 0
    const left: number[] = []
    const right: number[] = []
    for (let py = first; py < last; py++) {
      const y = (py + 0.5) / ratio - margin // this row, from the resting top of the photo
      // Which row of the photo lands here: the stretch grows toward the lower edge.
      const row = y - drop
      for (let i = 0; i < 3; i++) v = clamp(v - (height * v + stretch * Math.pow(v, 1.6) - row) / (height + 1.6 * stretch * Math.pow(v, 0.6)), 0, 1)
      // The funnel does not move: full width at the top of the photo, the button's width at its middle.
      const f = Math.pow(smooth(clamp(y / mouth, 0, 1)), 3.3) * neck
      const wide = w + (BUTTON - w) * f
      const mid = w / 2 + buttonOffset * f + hand * v * v
      const px = wide * ratio
      const x = (margin + mid - wide / 2) * ratio
      left.push(x)
      right.push(x + px)
      let level = 0
      while (level < levels.length - 1 && levels[level + 1].width >= px) level++
      const from = levels[level]
      g.drawImage(from, 0, clamp(v * full - 0.5, 0, full - 1), from.width, 1, x - 1, py, px + 2, 1)
    }
    // Rows alone leave a stair on the slopes: trim them along one smooth outline.
    g.globalCompositeOperation = "destination-in"
    g.beginPath()
    left.forEach((x, i) => g.lineTo(x, first + i + 0.5))
    const end = first + left.length
    if (left.length) {
      g.lineTo(left[left.length - 1], end)
      g.lineTo(right[right.length - 1], end)
    }
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i], first + i + 0.5)
    if (left.length) {
      g.lineTo(right[0], first)
      g.lineTo(left[0], first)
    }
    g.fill()
    g.globalCompositeOperation = "source-over"
  }, [buttonOffset, head, height, lean, margin, mouth, radius, reduce])

  useMotionValueEvent(head, "change", draw)
  useMotionValueEvent(lean, "change", draw)
  useEffect(() => {
    baked.current = null
    draw()
  }, [draw, src])

  /** Sends the playhead to the button or home, from wherever it is. */
  const travel = useCallback(
    (into: boolean, byHand = false) => {
      shown.current = into
      run.current?.stop()
      baked.current = null
      const u = head.get()
      animate(lean, 0, HOME)
      if (!into) setLanded(false)
      const done = () => {
        if (!into) return
        setLanded(true)
        if (!reduce) animate(press, 1, { ...GULP, velocity: -2.6 })
      }
      if (into) run.current = animate(head, END, { duration: Math.max(0, END - u), ease: "linear", onComplete: done })
      else if (byHand && !reduce) run.current = animate(head, 0, HOME)
      else run.current = animate(head, 0, { duration: (Math.max(0, u) / END) * BACK, ease: "linear" })
    },
    [head, lean, press, reduce],
  )

  useEffect(() => {
    if (saved !== shown.current) travel(saved)
  }, [saved, travel])
  useEffect(() => () => run.current?.stop(), [])

  const change = (next: boolean) => {
    if (controlled === undefined) {
      setOwn(next)
      travel(next)
    }
    onSavedChange?.(next)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || saved || reduce) return
    run.current?.stop()
    lean.stop()
    const root = rootRef.current
    const scale = root ? root.getBoundingClientRect().width / root.offsetWidth || 1 : 1
    grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY, u: head.get(), scale }
    baked.current = null
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // a scripted event has no pointer to capture
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    const dy = (e.clientY - g.y) / g.scale
    lean.set(clamp((e.clientX - g.x) / g.scale, -90, 90) * 0.5 * clamp(dy / PULL, 0, 1))
    let u: number
    if (dy < 0) u = -0.03 * (1 - Math.exp(dy / 60))
    else if (dy < PULL) u = (dy / PULL) * NECK
    else u = NECK + SLIDE * Math.pow(Math.min(1, (dy - PULL) / mouth), 1 / 1.45)
    head.set(Math.min(END - 0.02, g.u + u))
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    grab.current = null
    if (e.type === "pointerup" && head.get() > LET_GO) {
      change(true)
      // A parent that keeps `saved` may say no: then the photo must not hang there.
      if (controlled !== undefined) requestAnimationFrame(() => !shown.current && travel(false, true))
    } else travel(false, true)
  }

  return (
    <div
      ref={rootRef}
      className={cn("relative max-w-full select-none", className)}
      style={{ width, height: height + gap + BUTTON }}
    >
      <motion.div
        className={cn("absolute inset-x-0 top-0 touch-none", saved ? "pointer-events-none" : "cursor-grab active:cursor-grabbing")}
        style={{ height, opacity: reduce ? faded : flat }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imgRef} src={src} alt={alt} draggable={false} className="size-full object-cover" style={{ borderRadius: radius }} />
      </motion.div>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute max-w-none"
        style={{ left: -margin, top: -margin, width: `calc(100% + ${margin * 2}px)`, height: mouth + margin }}
      />
      <motion.button
        type="button"
        aria-label={label}
        aria-pressed={saved}
        className="absolute bottom-0 left-1/2 grid cursor-pointer place-items-center overflow-hidden rounded-full bg-muted text-foreground [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/80"
        style={{ width: BUTTON, height: BUTTON, marginLeft: buttonOffset - BUTTON / 2, scale: press, backgroundColor: buttonColor, color: iconColor }}
        onPointerDown={() => animate(press, 0.9, PRESS)}
        onPointerUp={() => animate(press, 1, PRESS)}
        onPointerLeave={() => animate(press, 1, PRESS)}
        onPointerCancel={() => animate(press, 1, PRESS)}
        onClick={() => change(!saved)}
      >
        <AnimatePresence initial={false}>
          <motion.span
            key={landed ? "in" : "out"}
            aria-hidden
            className="col-start-1 row-start-1 [&_svg]:size-[18px] [&_svg]:stroke-[2.25]"
            initial={reduce ? false : { y: landed ? 20 : -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: landed ? -20 : 20, opacity: 0 }}
            transition={reduce ? { duration: 0 } : ROLL}
          >
            {landed ? savedIcon : icon}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </div>
  )
}
