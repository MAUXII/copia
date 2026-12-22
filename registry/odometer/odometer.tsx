"use client"

// Rebuilt from Odometer by DesignBookmark (https://designbookmark.com/motion/odometer).
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type OdometerProps = {
  /** The number on show: a whole number, zero or more. */
  value: number
  /** Sign before the number, such as "$". */
  prefix?: string
  /** Largest value the wheels may be turned to. */
  max?: number
  /** Lets people turn each wheel by hand: drag a digit, or use the arrow keys. */
  editable?: boolean
  /** Called while a wheel is turned by hand. */
  onValueChange?: (value: number) => void
  /** Accessible name when `editable`. */
  label?: string
  /** Milliseconds each higher wheel waits, so a carry ripples left. */
  stagger?: number
  /** Strength of the motion blur. 0 turns it off. */
  blur?: number
  /** The digits. Defaults to the text colour around it. */
  color?: string
  /** The prefix. Defaults to the theme's muted foreground. */
  prefixColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
type Wheel = { roll: Spring; width: Spring; timer?: ReturnType<typeof setTimeout>; blur: number }

// Springs from the reference: "stiffness damping".
const SETTLE = [280, 22] as const // a wheel rolling to its digit
const FOLLOW = [900, 50] as const // a wheel held by the pointer
const GROW = [380, 22] as const // a new wheel opening, or folding away
const spring = (x: number, [k, c]: readonly [number, number]): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: readonly [number, number]) => {
  s.k = k
  s.c = c
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const placesOf = (v: number) => String(v).length
const whole = (v: number) => Math.max(0, Math.floor(v) || 0)

/**
 * A number on real wheels. Every digit is a shallow drum on its own spring: it curves away
 * at the top and bottom and smears with its own speed. A carry ripples left, wheel by wheel,
 * and new wheels grow in at the front.
 */
export function Odometer({
  value: valueProp,
  prefix = "",
  max = 999_999_999,
  editable = false,
  onValueChange,
  label = "Amount",
  stagger = 70,
  blur = 1,
  color,
  prefixColor,
  className,
}: OdometerProps) {
  const value = whole(valueProp)
  const reduce = useReducedMotion()
  const id = useId()
  const [first] = useState(value) // the server draws this one; after that the wheels draw themselves
  const [count, setCount] = useState(placesOf(value))
  if (placesOf(value) > count) setCount(placesOf(value))
  const [held, setHeld] = useState<number | null>(null) // the wheel under the pointer, by place
  const [place, setPlace] = useState(0) // the wheel the arrow keys turn
  const [keys, setKeys] = useState(false)

  const probe = useRef<HTMLSpanElement>(null)
  const cols = useRef<(HTMLSpanElement | null)[]>([])
  const commas = useRef<(HTMLSpanElement | null)[]>([])
  const blurs = useRef<(SVGFEGaussianBlurElement | null)[]>([])
  const wheels = useRef<Wheel[]>([])
  const frame = useRef(0)
  const size = useRef({ h: 0, w: 0, comma: 0 })
  const shown = useRef(value)
  const drag = useRef<{
    id: number
    place: number
    y: number
    h: number
    from: number
    base: number
    turns: number
    last: number
    at: number
    speed: number
  } | null>(null)
  const draw = useRef(() => {})

  const settings = useRef({ blur, reduce })
  useLayoutEffect(() => {
    settings.current = { blur, reduce }
  })

  const wheel = (c: number) => (wheels.current[c] ??= { roll: spring(0, SETTLE), width: spring(0, GROW), blur: 0 })

  // The loop only runs while something moves.
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    let last = 0
    const paint = () => {
      const { h, w, comma } = size.current
      const drum = h * 0.9
      wheels.current.forEach((o, c) => {
        const el = cols.current[c]
        if (!el || !h) return
        const x = o.roll.x
        const base = Math.floor(x)
        ;[...el.querySelectorAll<HTMLElement>("[data-digit]")].forEach((n, k) => {
          const i = base - 1 + k
          const blank = i < 0 || (c > 0 && i === 0) // no leading zeros
          const text = blank ? "" : String(i % 10)
          if (n.textContent !== text) n.textContent = text
          const a = clamp(((i - x) * h) / drum, -1.5, 1.5)
          const cos = Math.cos(a)
          n.style.transform = `translate3d(-50%, ${(drum * Math.sin(a)).toFixed(2)}px, 0) scaleY(${cos.toFixed(3)})`
          n.style.opacity = (cos * cos * cos).toFixed(3)
        })
        const open = Math.max(0, o.width.x)
        const seen = clamp(open * 1.5 - 0.2, 0, 1)
        el.style.width = `${(open * w).toFixed(2)}px`
        el.style.opacity = String(seen)
        const sep = commas.current[c]
        if (sep) {
          sep.style.width = `${(open * comma).toFixed(2)}px`
          sep.style.opacity = String(seen)
        }
        const strength = settings.current.reduce ? 0 : settings.current.blur
        const speed = Math.abs(o.roll.v) * h // px a second
        const b = Math.round(Math.min(speed * 0.0032 * strength, h * 0.16) * 4) / 4
        if (b !== o.blur) {
          o.blur = b
          blurs.current[c]?.setAttribute("stdDeviation", `0 ${b}`)
          el.style.filter = b < 0.25 ? "none" : `url(#${CSS.escape(`${id}${c}`)})`
        }
        el.style.transform = `scale(${(0.45 + 0.55 * Math.min(open, 1)).toFixed(3)}, ${(1 + Math.min(speed * 0.00005 * strength, 0.16)).toFixed(3)})`
      })
    }
    draw.current = paint
    const tick = (now: number) => {
      const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30) / 4
      last = now
      let moving = false
      for (const o of wheels.current) {
        for (const s of [o.roll, o.width]) {
          if (settings.current.reduce) {
            s.x = s.to
            s.v = 0
            continue
          }
          for (let i = 0; i < 4; i++) {
            s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
            s.x += s.v * dt
          }
          if (Math.abs(s.to - s.x) < 0.001 && Math.abs(s.v) < 0.01) {
            s.x = s.to
            s.v = 0
          } else moving = true
        }
      }
      paint()
      frame.current = moving ? requestAnimationFrame(tick) : 0
    }
    wake.current = () => {
      if (frame.current) return
      last = performance.now()
      frame.current = requestAnimationFrame(tick)
    }
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [id])

  // Digits are drawn in px, so their size is read again when the font or its size changes.
  useLayoutEffect(() => {
    const el = probe.current
    if (!el) return
    const measure = () => {
      const [zero, comma] = [...el.children].map((n) => n.getBoundingClientRect())
      const scale = zero.height / parseFloat(getComputedStyle(el).fontSize) || 1 // undo a CSS scale around it
      size.current = { h: zero.height / scale, w: zero.width / scale, comma: comma.width / scale }
      draw.current()
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Every wheel goes to its digit, higher ones a beat later.
  const ready = useRef(false)
  useLayoutEffect(() => {
    shown.current = value
    for (let c = 0; c < count; c++) {
      const o = wheel(c)
      const go = () => {
        o.timer = undefined
        const to = Math.floor(shown.current / 10 ** c)
        const s = o.roll
        const d = to - s.x
        // A big jump turns twice at most: skip whole turns, the digit on show stays the same.
        if (Math.abs(d) > 25 && (c === 0 || s.x >= 1)) s.x += Math.trunc((d - Math.sign(d) * 15) / 10) * 10
        o.width.to = c === 0 || to > 0 ? 1 : 0
        if (drag.current?.place === c) return // the hand has it
        tune(s, SETTLE)
        s.to = to
        wake.current()
      }
      if (!ready.current) {
        o.roll = spring(Math.floor(value / 10 ** c), SETTLE)
        o.width = spring(1, GROW)
      } else if (c === 0 || !stagger || reduce) go()
      else o.timer ??= setTimeout(go, c * stagger)
    }
    ready.current = true
    draw.current()
  }, [value, count, stagger, reduce])

  useEffect(() => {
    const all = wheels.current
    return () =>
      all.forEach((o) => {
        clearTimeout(o.timer)
        o.timer = undefined
      })
  }, [])

  const change = (next: number) => {
    const v = clamp(next, 0, max)
    if (v === shown.current) return
    shown.current = v
    onValueChange?.(v)
  }

  const grab = (e: PointerEvent<HTMLSpanElement>) => {
    const col = (e.target as Element).closest<HTMLElement>("[data-place]")
    if (!editable || !col || e.button !== 0 || drag.current) return
    const c = Number(col.dataset.place)
    const h = probe.current!.children[0].getBoundingClientRect().height
    drag.current = {
      id: e.pointerId,
      place: c,
      y: e.clientY,
      h,
      from: shown.current,
      base: Math.floor(shown.current / 10 ** c),
      turns: 0,
      last: 0,
      at: performance.now(),
      speed: 0,
    }
    tune(wheel(c).roll, FOLLOW)
    setHeld(c)
    setPlace(c)
    setKeys(false)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // a scripted event has no pointer to capture
  }
  const turn = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const p = 10 ** d.place
    d.turns = clamp((d.y - e.clientY) / d.h, -d.base, Math.floor((max - d.from) / p))
    const now = performance.now()
    const dt = Math.max(now - d.at, 1)
    d.speed += ((d.turns - d.last) / dt - d.speed) * 0.5
    d.last = d.turns
    d.at = now
    const o = wheel(d.place)
    o.roll.to = d.base + d.turns
    wake.current()
    change(d.from + Math.round(d.turns) * p)
  }
  const drop = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setHeld(null)
    const p = 10 ** d.place
    // A flick carries on for a moment; a hand that stopped first does not.
    const carry = performance.now() - d.at < 60 && e.type === "pointerup" ? clamp(d.speed * 160, -6, 6) : 0
    const turns = clamp(Math.round(d.turns + carry), -d.base, Math.floor((max - d.from) / p))
    const o = wheel(d.place)
    tune(o.roll, SETTLE)
    o.roll.to = d.base + turns
    wake.current()
    change(d.from + turns * p)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!editable) return
    const top = placesOf(shown.current) - 1
    const p = 10 ** Math.min(place, top)
    if (e.key === "ArrowUp") change(Math.min(shown.current + p, max))
    else if (e.key === "ArrowDown") change(Math.max(shown.current - p, 0))
    else if (e.key === "ArrowLeft") setPlace(Math.min(place + 1, top))
    else if (e.key === "ArrowRight") setPlace(Math.max(Math.min(place, top) - 1, 0))
    else return
    e.preventDefault()
    setKeys(true)
  }

  const text = prefix + value.toLocaleString("en-US")
  const lit = held ?? (editable && keys ? Math.min(place, placesOf(value) - 1) : null)
  const dim = (on: boolean) => cn("transition-opacity duration-300", on && "opacity-30")

  return (
    <span
      {...(editable
        ? { role: "spinbutton", tabIndex: 0, "aria-label": label, "aria-valuenow": value, "aria-valuemin": 0, "aria-valuemax": max, "aria-valuetext": text }
        : { role: "img", "aria-label": text })}
      onPointerDown={grab}
      onPointerMove={turn}
      onPointerUp={drop}
      onPointerCancel={drop}
      onLostPointerCapture={drop}
      onKeyDown={onKeyDown}
      onFocus={(e) => setKeys(e.currentTarget.matches(":focus-visible"))}
      onBlur={() => setKeys(false)}
      className={cn(
        "inline-flex rounded-[.2em] align-middle text-[64px] font-semibold tracking-[-0.03em] tabular-nums",
        editable && "cursor-ns-resize touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/80",
        className,
      )}
      // Inline: a text size in className would drop a leading class, and the wheels need exactly 1em.
      style={{ color, lineHeight: 1 }}
    >
      <span className="relative inline-flex h-[1.32em] items-center overflow-hidden [mask-image:linear-gradient(transparent,#000_20%,#000_80%,transparent)]">
        {prefix && (
          <span className="mr-[.04em] text-muted-foreground" style={{ color: prefixColor }}>
            <span className={dim(lit !== null)}>{prefix}</span>
          </span>
        )}
        <span ref={probe} aria-hidden className="invisible absolute top-0 left-0 flex">
          <span>0</span>
          <span>,</span>
        </span>
        {Array.from({ length: count }, (_, i) => count - 1 - i).map((c) => (
          <span key={c} className="contents">
            <span
              ref={(el) => {
                cols.current[c] = el
              }}
              data-place={c}
              aria-hidden
              className="relative block h-[1em] w-[.6em] flex-none"
            >
              <span className={cn("absolute inset-0", dim(lit !== null && lit !== c))}>
                {[0, 1, 2, 3].map((k) => (
                  <span key={k} data-digit className="absolute top-0 left-1/2" style={{ transform: "translate3d(-50%, 0, 0)" }}>
                    {k === 1 && first >= 10 ** c ? Math.floor(first / 10 ** c) % 10 : ""}
                  </span>
                ))}
              </span>
            </span>
            {c > 0 && c % 3 === 0 && (
              <span
                ref={(el) => {
                  commas.current[c] = el
                }}
                aria-hidden
                className="block flex-none overflow-hidden text-center"
              >
                <span className={dim(lit !== null)}>,</span>
              </span>
            )}
          </span>
        ))}
        <svg aria-hidden className="absolute size-0">
          {Array.from({ length: count }, (_, c) => (
            <filter key={c} id={`${id}${c}`} x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur
                ref={(el) => {
                  blurs.current[c] = el
                }}
                stdDeviation="0 0"
              />
            </filter>
          ))}
        </svg>
      </span>
    </span>
  )
}
