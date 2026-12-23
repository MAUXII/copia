"use client"

// Based on Wheel Picker by Kokonut UI (https://kokonutui.com/docs/inputs/wheel-picker), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { type KeyboardEvent, type PointerEvent, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react"
import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react"
import { cn } from "@/lib/utils"

export type WheelOption = { value: string; label: string }

export type WheelColumn = {
  /** Key of the column in `value`. */
  id: string
  /** Accessible name of the column, e.g. "Hours". */
  label: string
  options: WheelOption[]
  /** Wrap around from the last option to the first. */
  loop?: boolean
  /**
   * With `linked`: the wheel this one turns, by id. It moves one option on each time this wheel
   * rolls forward onto the option `at` (default: the first), and one back when it rolls off it again.
   */
  turns?: { column: string; at?: string }
  /** Tailwind width class for the column. Default "w-[84px]". */
  className?: string
}

export type WheelPickerHandle = {
  /** Flicks a wheel by a number of options, forwards or backwards. */
  spin: (column: string, options: number) => void
}

export type WheelPickerProps = {
  /** The wheels, left to right. Defaults to a 12-hour clock. */
  columns?: WheelColumn[]
  /** Controlled selection, keyed by column id. */
  value?: Record<string, string>
  /** Initial selection when uncontrolled. */
  defaultValue?: Record<string, string>
  /** Called each time a wheel comes to rest on a new option. */
  onValueChange?: (value: Record<string, string>) => void
  /** Lets wheels turn each other the way a clock does (see `turns` on a column). */
  linked?: boolean
  /** Accessible name for the whole picker. */
  label?: string
  /** Shows each column's label above its wheel. */
  showLabels?: boolean
  /** Height of the selected row in px. Everything else follows from it. */
  itemHeight?: number
  /** Colour of the selected row's text. Defaults to the theme's foreground. */
  selectedColor?: string
  /** Handle to spin a wheel from code. */
  ref?: Ref<WheelPickerHandle>
  className?: string
}

const range = (count: number, format: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => ({ value: String(i), label: format(i) }))

const CLOCK: WheelColumn[] = [
  { id: "hour", label: "Hours", loop: true, options: range(12, (i) => String(i + 1)), turns: { column: "period", at: "11" } },
  { id: "minute", label: "Minutes", loop: true, options: range(60, (i) => String(i).padStart(2, "0")), turns: { column: "hour" } },
  {
    id: "period",
    label: "AM or PM",
    options: [
      { value: "am", label: "AM" },
      { value: "pm", label: "PM" },
    ],
  },
]
const CLOCK_VALUE: Record<string, string> = { hour: "8", minute: "41", period: "am" }

// Each row sits this many degrees further round the drum.
const ITEM_ANGLE = 20
const RAD = Math.PI / 180
// Rows past ±90° face away; render a few either side of that and no more.
const WINDOW = Math.ceil(90 / ITEM_ANGLE)
// A non-looping wheel can be dragged this many rows past either end.
const MAX_OVERSCROLL = 1.2
const VELOCITY_WINDOW_MS = 80
const TAP_SLOP = 4
// Seconds of travel a flick is worth: release speed × COAST = rows coasted.
const COAST = 0.32
const SNAP = { type: "spring", duration: 0.4, bounce: 0.15, restDelta: 0.001 } as const
const FLICK = { type: "spring", stiffness: 140, damping: 24, restDelta: 0.005 } as const

const mod = (n: number, m: number) => ((n % m) + m) % m
const damp = (distance: number, max: number) => max * (1 - Math.exp(-distance / max))

/** The drum's sizes, in px. Rounded so server and browser trig can't disagree in the markup. */
function drumOf(itemHeight: number) {
  // Radius that makes neighbouring rows touch exactly.
  const radius = Math.round((itemHeight / 2 / Math.tan((ITEM_ANGLE / 2) * RAD)) * 100) / 100
  return { itemHeight, radius, height: Math.round(radius * 2) + Math.round(itemHeight / 4), perspective: itemHeight * 14 }
}
type DrumSize = ReturnType<typeof drumOf>

type ColumnHandle = { turn: (by: number) => void; spin: (by: number) => void }

/**
 * An iOS-style drum picker. Each column is a real 3D cylinder: rows are placed round it with
 * `rotateX() translateZ()` and the whole drum turns with a single transform. It is drawn twice:
 * a muted drum with the selection band cut out, and a larger one that only shows inside the band,
 * like the glass over the native picker.
 */
export function WheelPicker({
  columns = CLOCK,
  value: valueProp,
  defaultValue = CLOCK_VALUE,
  onValueChange,
  linked = false,
  label = "Time",
  showLabels = false,
  itemHeight = 44,
  selectedColor,
  ref,
  className,
}: WheelPickerProps) {
  const [internal, setInternal] = useState(defaultValue)
  const value = valueProp ?? internal
  // A column settles from a callback made when its spin started. If another column changed in
  // the meantime, merging into that render's `value` would undo it, so merge into the latest.
  const latestValue = useRef(value)
  useEffect(() => {
    latestValue.current = value
  })
  const wheels = useRef(new Map<string, ColumnHandle>())
  const size = drumOf(itemHeight)

  useImperativeHandle(ref, () => ({ spin: (column, by) => wheels.current.get(column)?.spin(by) }), [])

  const select = (columnId: string, optionValue: string) => {
    const current = latestValue.current
    if (current[columnId] === optionValue) return
    const next = { ...current, [columnId]: optionValue }
    latestValue.current = next
    if (valueProp === undefined) setInternal(next)
    onValueChange?.(next)
  }

  return (
    <div
      aria-label={label}
      role="group"
      className={cn("inline-flex rounded-[28px] bg-muted px-5 text-foreground select-none", className)}
    >
      <div className={cn("relative flex", showLabels && "pt-10")}>
        {/* The selection band, shared by every column. */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-x-2 rounded-[14px] bg-foreground/[.07]"
          style={{ height: itemHeight, bottom: (size.height - itemHeight) / 2 }}
        />
        {columns.map((column) => (
          <div key={column.id} className={cn("relative", column.className ?? "w-[84px]")}>
            {showLabels && (
              <span aria-hidden className="absolute inset-x-0 -top-6 truncate text-center text-[13px] leading-5 text-muted-foreground">
                {column.label}
              </span>
            )}
            <Wheel
              ref={(handle) => {
                if (handle) wheels.current.set(column.id, handle)
                return () => void wheels.current.delete(column.id)
              }}
              column={column}
              size={size}
              color={selectedColor}
              selected={value[column.id]}
              onSelect={(optionValue) => select(column.id, optionValue)}
              onTurn={linked && column.turns ? (by) => wheels.current.get(column.turns!.column)?.turn(by) : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

type WheelProps = {
  column: WheelColumn
  size: DrumSize
  color?: string
  selected: string | undefined
  onSelect: (value: string) => void
  /** Called when the wheel rolls over its `turns.at` option: 1 forwards, -1 backwards. */
  onTurn?: (by: number) => void
  ref: Ref<ColumnHandle>
}

function Wheel({ column, size, color, selected, onSelect, onTurn, ref }: WheelProps) {
  const { options, loop = false } = column
  const { itemHeight, radius } = size
  const count = options.length
  const selectedIndex = Math.max(
    options.findIndex((option) => option.value === selected),
    0,
  )
  const reduce = useReducedMotion()

  // Position on the drum in rows. A looping wheel uses an unbounded "virtual" index so it can
  // spin forever; the option is index mod count.
  const position = useMotionValue(selectedIndex)
  const [center, setCenter] = useState(selectedIndex)
  // Bumped whenever the wheel comes to rest, to compare it with the selection again.
  const [rests, setRests] = useState(0)
  const animation = useRef<AnimationPlaybackControls | null>(null)
  const goal = useRef(selectedIndex)
  const touched = useRef(false)
  const drag = useRef<{
    id: number
    startY: number
    startPosition: number
    /** Rendered px per CSS px, so the wheel stays under the finger inside a scaled parent. */
    scale: number
    moved: boolean
    samples: { t: number; v: number }[]
  } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const drum = useTransform(position, (p) => `translateZ(${-radius}px) rotateX(${p * ITEM_ANGLE}deg)`)
  const optionAt = (index: number) => options[mod(index, count)]

  // How many times the wheel has rolled past `turns.at`.
  const seam = column.turns?.at === undefined ? 0 : Math.max(options.findIndex((option) => option.value === column.turns?.at), 0)
  const lapOf = (index: number) => Math.floor((index - seam) / count)
  const row = useRef(selectedIndex)
  const following = useRef(false) // moved by the selection, not by a hand

  useMotionValueEvent(position, "change", (p) => {
    const rounded = Math.round(p)
    if (rounded === row.current) return
    const laps = lapOf(rounded) - lapOf(row.current)
    row.current = rounded
    setCenter(rounded)
    if (touched.current && "vibrate" in navigator) navigator.vibrate(1)
    if (laps && !following.current) onTurn?.(laps)
  })

  // Follow the selection when it changes from outside, and go back to it when a controlled
  // parent did not take the option the wheel stopped on.
  useEffect(() => {
    if (drag.current || animation.current) return
    const current = mod(Math.round(position.get()), count)
    if (current === selectedIndex) return
    // Take the short way round on a looping wheel.
    let delta = selectedIndex - current
    if (loop && Math.abs(delta) > count / 2) delta -= Math.sign(delta) * count
    following.current = true
    position.jump(Math.round(position.get()) + delta)
    following.current = false
  }, [selectedIndex, count, loop, position, rests])

  useEffect(() => () => animation.current?.stop(), [])

  const halt = () => {
    animation.current?.stop()
    animation.current = null
  }
  const settle = () => {
    animation.current = null
    setRests((n) => n + 1)
    onSelect(optionAt(Math.round(position.get())).value)
  }
  const clampIndex = (index: number) => (loop ? index : Math.min(Math.max(index, 0), count - 1))

  const goTo = (target: number) => {
    halt()
    if (reduce) {
      position.jump(target)
      settle()
      return
    }
    goal.current = target
    animation.current = animate(position, target, { ...SNAP, onComplete: settle })
  }
  // A flick spins the drum, slows down, and lands exactly on a row. Critically damped, so it
  // decelerates smoothly; past a non-looping end it overshoots slightly, which reads as a bounce.
  const flick = (target: number, velocity: number) => {
    halt()
    goal.current = target
    animation.current = animate(position, target, { ...FLICK, velocity, onComplete: settle })
  }
  // Where the wheel is, or is on its way to.
  const heading = () => (animation.current ? goal.current : Math.round(position.get()))

  useImperativeHandle(ref, () => ({
    turn: (by) => {
      if (drag.current) return
      const next = heading() + by
      // Two options without a loop, such as AM and PM, just swap.
      goTo(loop ? next : mod(next, count))
    },
    spin: (by) => {
      if (drag.current) return
      touched.current = false
      const target = clampIndex(heading() + by)
      if (reduce) goTo(target)
      else flick(target, (target - position.get()) / COAST)
    },
  }))

  // Past the ends of a non-looping wheel the drum keeps following the finger, but less and
  // less, then springs back on release.
  const withOverscroll = (raw: number) => {
    if (loop) return raw
    if (raw < 0) return -damp(-raw, MAX_OVERSCROLL)
    if (raw > count - 1) return count - 1 + damp(raw - (count - 1), MAX_OVERSCROLL)
    return raw
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) return
    if (event.pointerType === "mouse" && event.button !== 0) return
    halt()
    touched.current = event.pointerType === "touch"
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      startY: event.clientY,
      startPosition: position.get(),
      scale: event.currentTarget.getBoundingClientRect().height / event.currentTarget.offsetHeight || 1,
      moved: false,
      samples: [{ t: event.timeStamp, v: position.get() }],
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const dy = (event.clientY - current.startY) / current.scale
    if (!current.moved && Math.abs(dy) < TAP_SLOP) return
    current.moved = true
    const raw = current.startPosition - dy / itemHeight
    position.set(withOverscroll(raw))
    current.samples.push({ t: event.timeStamp, v: raw })
    while (current.samples.length > 2 && event.timeStamp - current.samples[0].t > VELOCITY_WINDOW_MS) current.samples.shift()
  }

  /** The row drawn nearest to `y` px from the middle, with the drum's curve and perspective undone. */
  const rowUnder = (y: number) => {
    let best = 0
    let distance = Infinity
    for (let i = 1 - WINDOW; i < WINDOW; i++) {
      const angle = i * ITEM_ANGLE * RAD
      const drawn = (radius * Math.sin(angle) * size.perspective) / (size.perspective + radius * (1 - Math.cos(angle)))
      if (Math.abs(drawn - y) < distance) {
        distance = Math.abs(drawn - y)
        best = i
      }
    }
    return best
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null

    if (!current.moved) {
      // A tap turns to the row under the finger. Cancelled before it became one: settle.
      const rect = event.currentTarget.getBoundingClientRect()
      const rows = event.type === "pointerup" ? rowUnder((event.clientY - (rect.top + rect.height / 2)) / current.scale) : 0
      goTo(clampIndex(Math.round(position.get()) + rows))
      return
    }

    const first = current.samples[0]
    const last = current.samples.at(-1) ?? first
    const elapsed = (last.t - first.t) / 1000
    // Holding still before letting go is a placement, not a flick.
    const paused = event.timeStamp - last.t > VELOCITY_WINDOW_MS
    const velocity = elapsed > 0 && !paused ? (last.v - first.v) / elapsed : 0
    const p = position.get()
    const outOfBounds = !loop && (p < 0 || p > count - 1)
    if (reduce || outOfBounds || Math.abs(velocity) < 2) goTo(clampIndex(Math.round(p)))
    else flick(clampIndex(Math.round(p + velocity * COAST)), velocity)
  }

  // Keyboard steps are instant: they repeat quickly, and a spin per press would always be a
  // step behind.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = heading()
    const moves: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }
    let target: number
    if (event.key === "Home") target = index - mod(index, count)
    else if (event.key === "End") target = index - mod(index, count) + count - 1
    else if (event.key in moves) target = clampIndex(index + moves[event.key])
    else return
    event.preventDefault()
    halt()
    touched.current = false
    position.jump(target)
    settle()
  }

  // Wheel and trackpad scrolling turn the drum, then it settles on the nearest row once the
  // scrolling stops. The listener is attached once and reads the latest functions through a ref,
  // so a re-render mid-scroll can't drop the pending settle.
  const live = useRef({ loop, count, itemHeight, goTo, clampIndex, halt })
  useEffect(() => {
    live.current = { loop, count, itemHeight, goTo, clampIndex, halt }
  })
  useEffect(() => {
    const node = box.current
    if (!node) return
    let timer: number | undefined
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      if (drag.current) return
      const now = live.current
      now.halt()
      touched.current = false
      // Firefox can report lines instead of pixels.
      const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      const raw = position.get() + (pixels / now.itemHeight) * 0.4
      position.set(now.loop ? raw : Math.min(Math.max(raw, -0.4), now.count - 1 + 0.4))
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!drag.current) live.current.goTo(live.current.clampIndex(Math.round(position.get())))
      }, 120)
    }
    node.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      node.removeEventListener("wheel", onWheel)
      window.clearTimeout(timer)
    }
  }, [position])

  const rows: number[] = []
  for (let i = center - WINDOW; i <= center + WINDOW; i++) if (loop || (i >= 0 && i < count)) rows.push(i)

  return (
    <div
      ref={box}
      role="spinbutton"
      tabIndex={0}
      aria-label={column.label}
      aria-valuemax={count - 1}
      aria-valuemin={0}
      aria-valuenow={selectedIndex}
      aria-valuetext={options[selectedIndex]?.label}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      className="group relative cursor-grab touch-none active:cursor-grabbing focus-visible:outline-none"
      style={{ height: size.height }}
    >
      {/* Keyboard focus rings the row the keys change. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0.5 rounded-xl outline-foreground/80 group-focus-visible:outline-2"
        style={{ height: itemHeight - 4, top: (size.height - itemHeight) / 2 + 2 }}
      />
      <div
        className="absolute inset-0"
        style={{ maskImage: "linear-gradient(to bottom, transparent, #000 34%, #000 66%, transparent)" }}
      >
        <Drum drum={drum} size={size} optionAt={optionAt} rows={rows} />
        <Drum lens color={color} drum={drum} size={size} optionAt={optionAt} rows={rows} />
      </div>
    </div>
  )
}

function Drum({
  drum,
  size,
  rows,
  optionAt,
  color,
  lens = false,
}: {
  drum: MotionValue<string>
  size: DrumSize
  rows: number[]
  optionAt: (index: number) => WheelOption
  color?: string
  /** The copy inside the selection band. */
  lens?: boolean
}) {
  const { itemHeight, radius, perspective } = size
  const top = `calc(50% - ${itemHeight / 2}px)`
  const bottom = `calc(50% + ${itemHeight / 2}px)`
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 tabular-nums", lens ? "font-semibold tracking-[-0.02em]" : "font-medium text-muted-foreground")}
      style={{
        perspective,
        color,
        fontSize: Math.round(itemHeight * (lens ? 0.64 : 0.54)),
        clipPath: lens
          ? `inset(${top} 0)`
          : `polygon(0 0, 100% 0, 100% ${top}, 0 ${top}, 0 ${bottom}, 100% ${bottom}, 100% 100%, 0 100%)`,
      }}
    >
      <motion.div className="absolute inset-x-0 top-1/2" style={{ transform: drum, transformStyle: "preserve-3d" }}>
        {rows.map((index) => (
          <div
            key={index}
            className="absolute inset-x-0 flex items-center justify-center whitespace-nowrap backface-hidden"
            style={{
              top: -itemHeight / 2,
              height: itemHeight,
              transform: `rotateX(${-index * ITEM_ANGLE}deg) translateZ(${radius}px)`,
            }}
          >
            {optionAt(index).label}
          </div>
        ))}
      </motion.div>
    </div>
  )
}
