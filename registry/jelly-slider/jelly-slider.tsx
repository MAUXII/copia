"use client"

// Rebuilt from Jelly Slider by DesignBookmark (https://designbookmark.com/motion/jelly-slider).
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type JellySliderProps = {
  /** Controlled value. */
  value?: number
  /** Starting value when uncontrolled. */
  defaultValue?: number
  /** Called with every new value while dragging and on key presses. */
  onChange?: (value: number) => void
  /** Value at the left end. */
  min?: number
  /** Value at the right end. */
  max?: number
  /** Distance between two values. */
  step?: number
  /** Text for a value, in the drop and on the scale. Keep it to about four characters. */
  formatValue?: (value: number) => string
  /** Show the scale under the track. */
  scale?: boolean
  /** Accessible name. */
  label?: string
  /** Thumb, drop and fill. Defaults to the theme's foreground. */
  color?: string
  /** Number inside the drop. Defaults to the theme's background. */
  valueColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: readonly [number, number]) => {
  s.k = k
  s.c = c
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Springs from the reference: "stiffness damping".
const FOLLOW = [900, 50] as const // thumb on the pointer
const RELEASE = [300, 14] as const // snap back after an over-drag
const GLIDE = [420, 34] as const // keyboard and outside changes
const R = 12 // thumb radius
const DRAWN = 14 // the goo filter trims about 2px, so the thumb is drawn bigger
const DROP = 18 // drop radius
const CY = 16 // middle of the 32px rail
const RISE = -38
const REST = 0.5 // drop scale while it hides in the thumb
const PAD_X = 40 // the goo layer reaches past the rail by this much
const PAD_TOP = 80

/** Give past either end: the further you pull, the less it moves, up to 18px. */
const rubber = (x: number, min: number, max: number, d = 18) => {
  const over = (o: number) => (1 - 1 / ((o * 0.55) / d + 1)) * d
  return x < min ? min - over(min - x) : x > max ? max + over(x - max) : x
}

/**
 * A slider made of jelly. The thumb stretches with its speed, a drop with the value
 * peels off it while you drag and leans behind, and both ends give like rubber.
 */
export function JellySlider({
  value: valueProp,
  defaultValue = 40,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  formatValue = String,
  scale = true,
  label = "Value",
  color,
  valueColor,
  className,
}: JellySliderProps) {
  const reduce = useReducedMotion()
  const goo = `goo${useId().replace(/\W/g, "")}`
  const decimals = (String(step).split(".")[1] ?? "").length
  const snap = (v: number) => clamp(Number((min + Math.round((v - min) / step) * step).toFixed(decimals)), min, max)

  const [own, setOwn] = useState(defaultValue)
  const value = snap(valueProp ?? own)
  const [shown, setShown] = useState(value) // what the moving thumb passes over

  const rail = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  const drop = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  const width = useRef(0)
  const drag = useRef<number | null>(null)
  const hover = useRef(false)
  const lifted = useRef(false) // keyboard focus keeps the drop up
  const latest = useRef(value)
  const springs = useRef({
    x: spring(0, ...FOLLOW), // thumb centre
    dx: spring(0, 260, 18), // the drop lags behind, so it leans
    dy: spring(CY, 420, 22),
    ds: spring(REST, 420, 22),
    press: spring(1, 520, 16),
  })

  // The thumb travels inside the track: its centre runs from R to width - R.
  const toX = (v: number) => R + ((v - min) / (max - min || 1)) * Math.max(width.current - 2 * R, 1)
  const toValue = (x: number) => min + clamp((x - R) / Math.max(width.current - 2 * R, 1), 0, 1) * (max - min)

  const place = useRef(() => {})
  useLayoutEffect(() => {
    place.current = () => {
      const { x, dx } = springs.current
      x.x = x.to = dx.x = dx.to = toX(value)
      x.v = dx.v = 0
    }
  })
  useLayoutEffect(() => {
    const el = rail.current
    if (!el) return
    const measure = () => {
      if (!el.offsetWidth || el.offsetWidth === width.current) return
      width.current = el.offsetWidth
      place.current()
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // A new value from the keyboard or the parent: glide there. A drag is already on its way.
  useEffect(() => {
    latest.current = value
    if (drag.current !== null || !width.current) return
    const { x } = springs.current
    const to = R + ((value - min) / (max - min || 1)) * Math.max(width.current - 2 * R, 1)
    if (Math.abs(x.to - to) < 0.01) return
    tune(x, GLIDE)
    x.to = to
  }, [value, min, max])

  const sync = () => {
    const { dy, ds, press } = springs.current
    const up = drag.current !== null || lifted.current
    dy.to = up ? CY + RISE : CY
    ds.to = up ? 1 : REST
    press.to = drag.current !== null ? 1.16 : hover.current ? 1.08 : 1
  }

  useAnimationFrame((_, delta) => {
    if (!width.current || !thumb.current || !drop.current || !text.current || !fill.current || !handle.current || !layer.current) return
    const s = springs.current
    const dt = Math.min(delta / 1000, 1 / 30) / 4
    for (let i = 0; i < 4; i++) {
      s.dx.to = s.x.x
      for (const o of Object.values(s)) {
        if (reduce) {
          o.x = o.to
          o.v = 0
          continue
        }
        o.v += (o.k * (o.to - o.x) - o.c * o.v) * dt
        o.x += o.v * dt
      }
    }
    if (reduce) s.dx.x = s.x.x
    const x = s.x.x
    // Stretch along the track with speed, keeping the area.
    const stretch = 1 + Math.min(Math.abs(s.x.v) / 2400, 0.4)
    thumb.current.style.transform = `translate(${x - DRAWN + PAD_X}px, ${CY - DRAWN + PAD_TOP}px) scale(${stretch * s.press.x}, ${s.press.x / stretch})`
    const lean = clamp((s.dx.x - x) * 0.9, -28, 28)
    const at = `translate(${s.dx.x - DROP}px, ${s.dy.x - DROP}px) rotate(${lean}deg) scale(${s.ds.x})`
    drop.current.style.transform = `translate(${PAD_X}px, ${PAD_TOP}px) ${at}`
    text.current.style.transform = at
    text.current.style.opacity = String(clamp((s.ds.x - 0.7) / 0.25, 0, 1))
    // The fill ends under the thumb and is gone by the time the thumb sits at the start.
    fill.current.style.width = `${clamp(x, 0, width.current) * clamp((x - R) / R, 0, 1)}px`
    handle.current.style.left = `${x - R}px`
    layer.current.style.opacity = "1"
    const over = snap(toValue(x))
    if (over !== shown) setShown(over)
  })

  const change = (v: number) => {
    if (v === latest.current) return
    latest.current = v
    setOwn(v)
    onChange?.(v)
  }
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) * (el.offsetWidth / r.width) // right under a CSS scale too
    springs.current.x.to = rubber(x, R, width.current - R)
    change(snap(toValue(x)))
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current !== e.pointerId) return
    drag.current = null
    tune(springs.current.x, RELEASE)
    springs.current.x.to = toX(valueProp === undefined ? latest.current : value)
    sync()
  }
  const key = (e: KeyboardEvent) => {
    const range = max - min
    const small = Math.max(step, range / 20)
    const large = Math.max(step, range / 10)
    const next = {
      ArrowRight: value + small,
      ArrowUp: value + small,
      ArrowLeft: value - small,
      ArrowDown: value - small,
      PageUp: value + large,
      PageDown: value - large,
      Home: min,
      End: max,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    lifted.current = true
    sync()
    change(snap(next))
  }

  const at = (p: number) => ({ left: `calc(${R}px + (100% - ${2 * R}px) * ${p})` })
  const progress = (shown - min) / (max - min || 1)
  const lit = (p: number) => progress > 0 && p <= progress + 1e-6

  return (
    <div className={cn("w-full max-w-[320px] text-foreground select-none", className)}>
      <div
        ref={rail}
        className="relative h-8 cursor-pointer touch-pan-y [-webkit-tap-highlight-color:transparent]"
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current !== null) return
          drag.current = e.pointerId
          lifted.current = false
          if (e.nativeEvent.isTrusted) {
            e.currentTarget.setPointerCapture(e.pointerId)
            handle.current?.focus({ preventScroll: true })
          }
          tune(springs.current.x, FOLLOW)
          follow(e)
          sync()
        }}
        onPointerMove={(e) => {
          if (drag.current === e.pointerId) follow(e)
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse") return
          hover.current = true
          sync()
        }}
        onPointerLeave={() => {
          hover.current = false
          sync()
        }}
      >
        <div className="absolute inset-x-0 top-[13px] h-1.5 overflow-hidden rounded-full bg-foreground/[.14]">
          <div ref={fill} className="absolute inset-y-0 left-0 rounded-full bg-foreground" style={{ width: 0, backgroundColor: color }} />
        </div>
        {/* Thumb and drop share one goo layer, so the drop peels off and melts back like liquid. */}
        <div
          ref={layer}
          aria-hidden
          className="pointer-events-none absolute"
          style={{ left: -PAD_X, right: -PAD_X, top: -PAD_TOP, height: 140, filter: `url(#${goo})`, opacity: 0 }}
        >
          <div ref={drop} className="absolute top-0 left-0 size-9 rounded-full will-change-transform bg-foreground" style={{ backgroundColor: color }} />
          <div ref={thumb} className="absolute top-0 left-0 size-7 rounded-full will-change-transform bg-foreground" style={{ backgroundColor: color }} />
        </div>
        <div
          ref={text}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 grid size-9 place-items-center text-xs font-semibold whitespace-nowrap text-background tabular-nums will-change-transform"
          style={{ opacity: 0, color: valueColor }}
        >
          {formatValue(shown)}
        </div>
        <div
          ref={handle}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={formatValue(value)}
          onKeyDown={key}
          onFocus={(e) => {
            if (!e.currentTarget.matches(":focus-visible")) return
            lifted.current = true
            sync()
          }}
          onBlur={() => {
            lifted.current = false
            sync()
          }}
          className="absolute top-1 size-6 rounded-full outline-none"
        />
      </div>

      {scale && (
        <div aria-hidden className="mt-2">
          <div className="relative h-2">
            {Array.from({ length: 21 }, (_, i) => {
              const major = i % 5 === 0
              return (
                <i
                  key={i}
                  className={cn(
                    "absolute top-0 -ml-[.75px] w-[1.5px] rounded-[1px] transition-colors duration-200",
                    major ? "h-2" : "h-1",
                    lit(i / 20) ? (major ? "bg-foreground" : "bg-foreground/[.78]") : major ? "bg-foreground/50" : "bg-foreground/[.14]",
                  )}
                  style={at(i / 20)}
                />
              )
            })}
          </div>
          <div className="relative mt-1.5 h-3.5 text-[11px] leading-[14px] font-medium tracking-[.01em] tabular-nums">
            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
              <span
                key={p}
                className={cn(
                  "absolute top-0 -translate-x-1/2 whitespace-nowrap transition-colors duration-200",
                  lit(p) ? "text-foreground/[.78]" : "text-muted-foreground",
                )}
                style={at(p)}
              >
                {formatValue(snap(min + p * (max - min)))}
              </span>
            ))}
          </div>
        </div>
      )}

      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={goo} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </svg>
    </div>
  )
}
