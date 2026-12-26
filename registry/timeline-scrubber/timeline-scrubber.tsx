"use client"

import { AnimatePresence, motion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TimelineItem = { id: string; /** A day, as 2026-06-24. */ date: string; content: ReactNode }

export type TimelineScrubberProps = {
  /** In order of time. */
  items: TimelineItem[]
  /** Colour of the day that you are on. */
  color?: string
  /** A soft click for each day. */
  sound?: boolean
  /** Width of one item, in px. */
  itemWidth?: number
  locale?: string
  className?: string
}

const DAY = 864e5
const day = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY)

/** A scroll bar that knows the date. One tick for each day, longer where a month starts, and it swells under your pointer. */
export function TimelineScrubber({ items, color = "#ff9f0a", sound = false, itemWidth = 168, locale = "en", className }: TimelineScrubberProps) {
  const first = day(items[0].date)
  const last = day(items[items.length - 1].date)
  const total = last - first + 1
  const [now, setNow] = useState(first)
  const list = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const ticks = useRef<HTMLSpanElement[]>([])
  const pointer = useRef<number | null>(null)
  const wake = useRef(() => {})
  const drag = useRef(false)
  const audio = useRef<AudioContext | null>(null)
  const days = useMemo(() => items.map((item) => day(item.date)), [items])
  const busy = useMemo(() => new Set(days), [days])
  const show = (d: number, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...how }).format(d * DAY)

  /** Where a day stands in the list: between two items, in proportion. */
  const toScroll = (d: number) => {
    let i = days.findLastIndex((x) => x <= d)
    if (i < 0) i = 0
    // Several items can share a day. The first of them counts.
    const a = days.indexOf(days[i])
    const next = days.findIndex((x) => x > days[a])
    const part = next < 0 ? 0 : (d - days[a]) / (days[next] - days[a])
    return (a + part * ((next < 0 ? a : next) - a)) * (itemWidth + 16)
  }
  const click = () => {
    if (!sound) return
    const ctx = (audio.current ??= new AudioContext())
    const [osc, gain] = [ctx.createOscillator(), ctx.createGain()]
    osc.type = "triangle"
    osc.frequency.setValueAtTime(2100, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.012)
    gain.gain.setValueAtTime(0.05, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.022)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.03)
  }

  const from = useRef(first)
  useEffect(() => {
    const el = list.current
    const row = bar.current
    if (!el || !row) return
    const swell = ticks.current.slice(0, total).map(() => 0)
    let frame = 0
    let timer = 0
    const paint = (time: number) => {
      frame = 0
      const dt = timer ? Math.min(0.05, (time - timer) / 1000) : 1 / 60
      timer = time
      const gap = row.clientWidth / total
      const at = pointer.current
      let moving = false
      ticks.current.slice(0, total).forEach((tick, i) => {
        const here = first + i === from.current
        const x = (i + 0.5) * gap
        const lens = at === null ? 0 : Math.max(0, 1 - Math.abs(x - at) / 46) ** 2
        const goal = Math.max(here ? 1 : 0, lens * 0.62)
        swell[i] += (goal - swell[i]) * (1 - Math.exp(-dt * (goal > swell[i] ? 38 : 11)))
        if (Math.abs(goal - swell[i]) > 0.004) moving = true
        tick.style.transform = `scaleY(${(1 + swell[i] * (here ? 2.3 : 1.5)).toFixed(3)})`
        tick.style.opacity = String(Math.min(1, Number(tick.dataset.base) + swell[i] * 0.8))
        tick.style.background = here ? "var(--now)" : ""
      })
      if (moving) frame = requestAnimationFrame(paint)
      else timer = 0
    }
    wake.current = () => {
      frame ||= requestAnimationFrame(paint)
    }
    wake.current()
    return () => cancelAnimationFrame(frame)
  }, [first, total])

  const go = (d: number, scroll: boolean) => {
    const next = Math.max(first, Math.min(last, d))
    if (next !== from.current) {
      from.current = next
      setNow(next)
      click()
    }
    if (scroll && list.current) list.current.scrollLeft = toScroll(next)
    wake.current()
  }
  // The list can be scrolled too. Then the bar follows.
  const scrolled = () => {
    if (drag.current || !list.current) return
    const at = list.current.scrollLeft / (itemWidth + 16)
    const i = Math.min(items.length - 1, Math.floor(at + 0.02))
    const j = Math.min(items.length - 1, i + 1)
    go(Math.round(days[i] + (days[j] - days[i]) * (at - i)), false)
  }
  const point = (e: PointerEvent) => {
    const box = bar.current!.getBoundingClientRect()
    pointer.current = e.clientX - box.left
    if (drag.current) go(first + Math.floor(((e.clientX - box.left) / box.width) * total), true)
    wake.current()
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30 }[e.key]
    if (by || e.key === "Home" || e.key === "End") {
      e.preventDefault()
      drag.current = true
      go(by ? now + by : e.key === "Home" ? first : last, true)
      requestAnimationFrame(() => (drag.current = false))
    }
  }
  const month = show(now, { month: "short" })
  const date = show(now, { day: "numeric" })
  return (
    <div className={cn("w-full text-foreground", className)} style={{ "--now": color } as React.CSSProperties}>
      <div ref={list} onScroll={scrolled} className="flex gap-4 overflow-x-auto [scrollbar-width:none]" style={{ paddingInline: `calc(50% - ${itemWidth / 2}px)` }}>
        {items.map((item, i) => (
          <div key={item.id} className="shrink-0 transition-opacity duration-300" style={{ width: itemWidth, opacity: Math.abs(days[i] - now) < 4 ? 1 : 0.45 }}>{item.content}</div>
        ))}
      </div>
      <div className="relative mt-5 h-6 text-[15px] font-medium">
        <span className="absolute top-0 flex -translate-x-1/2 gap-1 whitespace-nowrap tabular-nums transition-[left] duration-100 ease-out" style={{ left: `clamp(28px, ${((now - first + 0.5) / total) * 100}%, calc(100% - 28px))` }}>
          {month}
          <span className="relative inline-block" style={{ width: `${date.length}ch` }}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={date} initial={{ opacity: 0.4, filter: "blur(2px)", y: 4 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(3px)", y: -5 }} transition={{ duration: 0.12 }} className="absolute left-0">{date}</motion.span>
            </AnimatePresence>
          </span>
        </span>
      </div>
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label="Date"
        aria-valuemin={0}
        aria-valuemax={total - 1}
        aria-valuenow={now - first}
        aria-valuetext={show(now, { month: "long", day: "numeric", year: "numeric" })}
        onKeyDown={keys}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = true
          point(e)
        }}
        onPointerMove={point}
        onPointerUp={() => (drag.current = false)}
        onPointerCancel={() => (drag.current = false)}
        onPointerLeave={() => {
          pointer.current = null
          wake.current()
        }}
        className="flex h-11 w-full cursor-ew-resize touch-none items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {Array.from({ length: total }, (_, i) => {
          const start = new Date((first + i) * DAY).getUTCDate() === 1
          const base = start ? 0.55 : busy.has(first + i) ? 0.6 : 0.2
          return (
            <span key={i} className="grid h-full min-w-0 flex-1 place-items-center">
              <span ref={(el) => void (el && (ticks.current[i] = el))} data-base={base} className={cn("w-[min(3px,60%)] rounded-full bg-foreground will-change-transform", start ? "h-3" : "h-2")} style={{ opacity: base }} />
            </span>
          )
        })}
      </div>
    </div>
  )
}
