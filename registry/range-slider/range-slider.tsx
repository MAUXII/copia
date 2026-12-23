"use client"

// Rebuilt from Range Slider by DesignBookmark (https://designbookmark.com/motion/range-slider).
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type RangeSliderProps = {
  /** Name of the range, shown on the card and read out for the group. */
  label?: string
  /** Quiet text next to the name, such as the unit. */
  hint?: string
  /** Smallest value. */
  min?: number
  /** Largest value. */
  max?: number
  /** Distance between two values. Arrow keys move by one step, Page Up and Page Down by ten. */
  step?: number
  /** Controlled range, low value first. */
  value?: [number, number]
  /** Starting range when uncontrolled. */
  defaultValue?: [number, number]
  /** Called with every new range while it changes. */
  onValueChange?: (value: [number, number]) => void
  /** Called once when a drag ends, or after each key press. */
  onValueCommit?: (value: [number, number]) => void
  /** Writes a value for the bubbles and for screen readers. */
  format?: (value: number) => string
  /** Accessible names of the two thumbs, low one first. */
  thumbLabels?: [string, string]
  /** Dragging the bar between the thumbs moves the whole range. */
  dragRange?: boolean
  /** Thumbs, bar and bubbles. Defaults to the theme's foreground. */
  color?: string
  /** Text in the bubbles. Defaults to the theme's background. */
  valueColor?: string
  /** The empty part of the track. Defaults to a faint foreground. */
  trackColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const FOLLOW = { type: "spring", stiffness: 260, damping: 24, restDelta: 0.01, restSpeed: 0.01 } as const // thumb to value
const MERGE = { type: "spring", stiffness: 300, damping: 26, restDelta: 0.001, restSpeed: 0.001 } as const // two bubbles into one
const THUMB = 28
const MIN_GAP = 34 // px the thumbs always keep between their centres
const BUBBLE_GAP = 8 // px between bubbles below which they merge
const TILT = 0.02 // degrees per px/s
const MAX_TILT = 12
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const money = (v: number) => `$${v.toLocaleString("en-US")}`

type Grab = { part: "low" | "high" | "range"; pointer: number; offset: number; span: number }

/**
 * Two thumbs set a range. A bubble rides over each thumb and leans into its motion.
 * When the thumbs come close the two bubbles melt into one that shows the whole range.
 */
export function RangeSlider({
  label = "Price",
  hint = "per night",
  min = 0,
  max = 1000,
  step = 10,
  value,
  defaultValue = [240, 640],
  onValueChange,
  onValueCommit,
  format = money,
  thumbLabels = ["Minimum", "Maximum"],
  dragRange = true,
  color,
  valueColor,
  trackColor,
  className,
}: RangeSliderProps) {
  const reduce = !!useReducedMotion()
  const [own, setOwn] = useState(defaultValue)
  const [width, setWidth] = useState(0)
  const [grabbed, setGrabbed] = useState<Grab["part"] | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const thumbs = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)]
  const lowTip = useRef<HTMLSpanElement>(null)
  const highTip = useRef<HTMLSpanElement>(null)
  const bothTip = useRef<HTMLSpanElement>(null)
  const grab = useRef<Grab | null>(null)

  const size = max - min || 1
  const snap = (v: number) => {
    const stepped = min + Math.round((v - min) / step) * step
    return clamp(Number(stepped.toFixed(6)), min, max)
  }
  // The thumbs never touch, whatever the track width.
  const gap = Math.min(size, Math.ceil(((MIN_GAP / Math.max(1, width || 280)) * size) / step) * step)
  const [low, high] = keepApart(value ?? own, gap, min, max, snap)
  const latest = useRef<[number, number]>([low, high])
  useEffect(() => {
    latest.current = [low, high]
  }, [low, high])

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const measure = () => setWidth(el.offsetWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Shares of the track, 0 to 1. Each follows its value on a spring.
  const a = useMotionValue((low - min) / size)
  const b = useMotionValue((high - min) / size)
  const merge = useMotionValue(0)
  const merged = useRef(false)

  useEffect(() => {
    const run = animate(a, (low - min) / size, reduce ? { duration: 0 } : FOLLOW)
    return () => run.stop()
  }, [a, low, min, size, reduce])
  useEffect(() => {
    const run = animate(b, (high - min) / size, reduce ? { duration: 0 } : FOLLOW)
    return () => run.stop()
  }, [b, high, min, size, reduce])

  /** Centre of a bubble in px, kept over the card at both ends of the track. */
  const inside = (x: number, tip: RefObject<HTMLSpanElement | null>) => {
    const half = Math.max(0, (tip.current?.offsetWidth ?? 0) / 2 - THUMB / 2)
    return clamp(x, half, Math.max(half, width - half))
  }

  useEffect(() => {
    if (!width) return
    const look = () => {
      const la = lowTip.current?.offsetWidth ?? 0
      const lb = highTip.current?.offsetWidth ?? 0
      const half = (w: number) => Math.max(0, w / 2 - THUMB / 2)
      const xa = clamp(a.get() * width, half(la), width - half(la))
      const xb = clamp(b.get() * width, half(lb), width - half(lb))
      const next = xb - xa < (la + lb) / 2 + BUBBLE_GAP
      if (next === merged.current) return
      merged.current = next
      animate(merge, next ? 1 : 0, reduce ? { duration: 0 } : MERGE)
    }
    look()
    const offs = [a.on("change", look), b.on("change", look)]
    return () => offs.forEach((off) => off())
  }, [a, b, merge, width, reduce])

  const text = (share: number) => format(snap(min + share * size))
  const lowText = useTransform(a, text)
  const highText = useTransform(b, text)
  const bothText = useTransform([a, b], ([x, y]: number[]) => `${text(x)} – ${text(y)}`)
  const lowLeft = useTransform(a, (v) => `${v * 100}%`)
  const highLeft = useTransform(b, (v) => `${v * 100}%`)
  const barWidth = useTransform([a, b], ([x, y]: number[]) => `${Math.max(0, y - x) * 100}%`)

  // The separate bubbles slide toward the middle while they fade into the merged one.
  const place = (side: "low" | "high" | "both") => (values: number[]) => {
    const [x, y, m] = values
    const mid = ((x + y) / 2) * width
    if (side === "both") return inside(mid, bothTip)
    const own = inside((side === "low" ? x : y) * width, side === "low" ? lowTip : highTip)
    return own + (mid - own) * clamp(m, 0, 1)
  }
  const lowX = useTransform([a, b, merge], place("low"))
  const highX = useTransform([a, b, merge], place("high"))
  const bothX = useTransform([a, b, merge], place("both"))
  const lean = (speed: number) => (reduce ? 0 : clamp(speed * width * -TILT, -MAX_TILT, MAX_TILT))
  const lowTilt = useTransform(a, () => lean(a.getVelocity()))
  const highTilt = useTransform(b, () => lean(b.getVelocity()))
  const bothTilt = useTransform([a, b], () => lean((a.getVelocity() + b.getVelocity()) / 2))
  const apart = useTransform(merge, (m) => 1 - clamp(m, 0, 1))
  const together = useTransform(merge, (m) => clamp(m, 0, 1))
  const apartScale = useTransform(merge, (m) => 1 - 0.2 * clamp(m, 0, 1))
  const togetherScale = useTransform(merge, (m) => 0.8 + 0.2 * clamp(m, 0, 1))

  const change = (next: [number, number]) => {
    if (next[0] === latest.current[0] && next[1] === latest.current[1]) return
    latest.current = next
    if (!value) setOwn(next)
    onValueChange?.(next)
  }
  const setLow = (v: number) => change([clamp(snap(v), min, latest.current[1] - gap), latest.current[1]])
  const setHigh = (v: number) => change([latest.current[0], clamp(snap(v), latest.current[0] + gap, max)])

  const valueAt = (event: PointerEvent) => {
    const r = area.current!.getBoundingClientRect()
    return min + clamp((event.clientX - r.left) / r.width, 0, 1) * size
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || grab.current) return
    const at = valueAt(event)
    const [l, h] = latest.current
    const target = event.target as Element
    const reach = ((THUMB / 2) * size) / Math.max(1, width)
    let part: Grab["part"]
    if (thumbs[0].current?.contains(target)) part = "low"
    else if (thumbs[1].current?.contains(target)) part = "high"
    else if (dragRange && at > l + reach && at < h - reach) part = "range"
    else part = Math.abs(at - l) <= Math.abs(at - h) ? "low" : "high"
    const from = part === "high" ? h : l
    const onThumb = Math.abs(at - from) <= reach
    // Hold a thumb where you took it. A press on the bare track brings the thumb to you.
    grab.current = { part, pointer: event.pointerId, offset: part === "range" || onThumb ? at - from : 0, span: h - l }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Not a live pointer (a scripted event): the drag still works while it stays over the track.
    }
    setGrabbed(part)
    if (part !== "range") {
      event.preventDefault()
      thumbs[part === "low" ? 0 : 1].current?.focus({ preventScroll: true })
      if (!onThumb) (part === "low" ? setLow : setHigh)(at)
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const held = grab.current
    if (!held || held.pointer !== event.pointerId) return
    const to = valueAt(event) - held.offset
    if (held.part === "low") setLow(to)
    else if (held.part === "high") setHigh(to)
    else {
      const start = clamp(snap(to), min, max - held.span)
      change([start, start + held.span])
    }
  }

  const drop = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.pointer !== event.pointerId) return
    grab.current = null
    setGrabbed(null)
    onValueCommit?.(latest.current)
  }

  const onKeyDown = (event: KeyboardEvent, isLow: boolean) => {
    const now = latest.current[isLow ? 0 : 1]
    const moves: Record<string, number> = {
      ArrowRight: now + step,
      ArrowUp: now + step,
      ArrowLeft: now - step,
      ArrowDown: now - step,
      PageUp: now + step * 10,
      PageDown: now - step * 10,
      Home: min,
      End: max,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    ;(isLow ? setLow : setHigh)(moves[event.key])
    onValueCommit?.(latest.current)
  }

  const ink = { backgroundColor: color ?? "var(--foreground)" }
  const tip =
    "pointer-events-none absolute bottom-10 left-0 rounded-[10px] px-2.5 py-[5px] text-[13px] leading-[1.2] font-semibold whitespace-nowrap tabular-nums"
  const tipStyle = { ...ink, color: valueColor ?? "var(--background)", visibility: width ? "visible" : "hidden" } as const
  const center = (_: object, transform: string) => `translateX(-50%) ${transform}`

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("w-[320px] max-w-full rounded-[28px] bg-muted px-5 pt-[18px] pb-6 text-foreground select-none", className)}
    >
      <div className="flex items-baseline gap-2">
        <b className="text-[17px] leading-tight font-semibold tracking-[-0.01em]">{label}</b>
        {hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}
      </div>

      <div
        ref={area}
        className="relative mt-[52px] h-7 cursor-pointer touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        <span
          aria-hidden
          className="absolute inset-x-0 top-3 h-1 rounded-full bg-foreground/[.14]"
          style={trackColor ? { backgroundColor: trackColor } : undefined}
        />
        <motion.span
          aria-hidden
          className={cn("absolute inset-y-0", dragRange && (grabbed === "range" ? "cursor-grabbing" : "cursor-grab"))}
          style={{ left: lowLeft, width: barWidth }}
        >
          <span className="absolute inset-x-0 top-3 h-1 rounded-full" style={ink} />
        </motion.span>

        <motion.span
          ref={lowTip}
          aria-hidden
          className={tip}
          style={{ ...tipStyle, x: lowX, rotate: lowTilt, scale: apartScale, opacity: apart, transformOrigin: "50% 100%" }}
          transformTemplate={center}
        >
          {lowText}
        </motion.span>
        <motion.span
          ref={highTip}
          aria-hidden
          className={tip}
          style={{ ...tipStyle, x: highX, rotate: highTilt, scale: apartScale, opacity: apart, transformOrigin: "50% 100%" }}
          transformTemplate={center}
        >
          {highText}
        </motion.span>
        <motion.span
          ref={bothTip}
          aria-hidden
          className={tip}
          style={{ ...tipStyle, x: bothX, rotate: bothTilt, scale: togetherScale, opacity: together, transformOrigin: "50% 100%" }}
          transformTemplate={center}
        >
          {bothText}
        </motion.span>

        {([low, high] as const).map((v, i) => (
          <Thumb
            key={i}
            ref={thumbs[i]}
            left={i ? highLeft : lowLeft}
            color={color}
            held={grabbed === (i ? "high" : "low")}
            label={`${thumbLabels[i]} ${label.toLowerCase()}`}
            min={i ? low + gap : min}
            max={i ? max : high - gap}
            now={v}
            text={format(v)}
            onKeyDown={(event) => onKeyDown(event, i === 0)}
          />
        ))}
      </div>
    </div>
  )
}

/** Pushes a pair apart around its middle until it keeps the smallest gap, inside the limits. */
function keepApart(
  [l, h]: [number, number],
  gap: number,
  min: number,
  max: number,
  snap: (v: number) => number,
): [number, number] {
  const low = clamp(Math.min(l, h), min, max)
  const high = clamp(Math.max(l, h), min, max)
  if (high - low >= gap) return [low, high]
  const start = clamp(snap(low - (gap - (high - low)) / 2), min, max - gap)
  return [start, start + gap]
}

type ThumbProps = {
  ref: RefObject<HTMLSpanElement | null>
  left: MotionValue<string>
  color?: string
  held: boolean
  label: string
  min: number
  max: number
  now: number
  text: string
  onKeyDown: (event: KeyboardEvent) => void
}

function Thumb({ ref, left, color, held, label, min, max, now, text, onKeyDown }: ThumbProps) {
  return (
    <motion.span
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={now}
      aria-valuetext={text}
      onKeyDown={onKeyDown}
      className={cn(
        "absolute top-0 -ml-3.5 size-7 rounded-full focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-foreground/70",
        held ? "cursor-grabbing" : "cursor-grab",
      )}
      style={{ left, backgroundColor: color ?? "var(--foreground)" }}
    />
  )
}
