"use client"

import { AnimatePresence, motion, MotionConfig } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TimelineWork = {
  id: string
  title: string
  src: string
  alt: string
  /** Year with parts, such as 2024.5 for the summer of 2024. */
  at: number
  /** Width divided by height. */
  ratio?: number
}

export type PhotoTimelineProps = {
  works: TimelineWork[]
  /** Colour of the chosen name. */
  color?: string
  textColor?: string
  /** Names in one slope, before the next goes to the other side. */
  run?: number
  /** Longest side of the photo, in parts of the height. */
  size?: number
  value?: string | null
  onValueChange?: (id: string | null) => void
  onSelect?: (id: string) => void
  className?: string
}

const ROW = 14

/** Every work as a small name around one line. Move along the line and the photo of that time stands in the middle. */
export function PhotoTimeline({ works, color = "#3350e8", textColor = "#ffffff", run = 6, size = 0.36, value, onValueChange, onSelect, className }: PhotoTimelineProps) {
  const root = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [own, setOwn] = useState<string | null>(null)
  const [x, setX] = useState<number | null>(null)
  const active = value === undefined ? own : value
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { places, years } = useMemo(() => {
    const list = [...works].sort((a, b) => a.at - b.at)
    const from = list[0]?.at ?? 0
    const to = list.at(-1)?.at ?? 1
    const span = to - from || 1
    const side = 16
    const usable = Math.max(1, box.w - side * 2 - Math.min(96, box.w * 0.2))
    // Rows between the photo and the edge of the box.
    const rows = Math.max(2, Math.min(run, Math.floor((box.h / 2 - 34) / ROW)))
    const where = (at: number) => side + ((at - from) / span) * usable
    const photo = Math.min(box.h * size, box.w * 0.36)
    // A slope that would lie behind the photo starts above it.
    const high = Array.from({ length: Math.ceil(list.length / rows) }, (_, g) => list.slice(g * rows, g * rows + rows).some((w) => where(w.at) > box.w / 2 - photo / 2 - 120 && where(w.at) < box.w / 2 + photo / 2 + 8))
    return {
      places: list.map((work, i) => {
        const group = Math.floor(i / rows)
        const step = i % rows
        const up = group % 2 === 0
        const free = box.h / 2 - 34 - rows * ROW
        // Each slope starts at another height, so they do not make one row.
        const lift = Math.max(24 + (((group * 37) % 60) / 60) * Math.max(0, free), high[group] ? Math.min(photo / 2 + 10, box.h / 2 - 6 - rows * ROW) : 0) + step * ROW
        return { work, x: where(work.at), up, lift, flip: where(work.at) > box.w - 110 }
      }),
      years: Array.from({ length: Math.max(0, Math.floor(to) - Math.ceil(from) + 1) }, (_, i) => Math.ceil(from) + i).map((year) => ({ year, x: where(year) })),
    }
  }, [works, box, run, size])

  const at = places.findIndex((p) => p.work.id === active)
  const now = at < 0 ? null : places[at]
  const pick = (id: string | null) => {
    if (id === active) return
    setOwn(id)
    onValueChange?.(id)
  }
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const left = e.clientX - e.currentTarget.getBoundingClientRect().left
    setX(left)
    let best = places[0]
    for (const p of places) if (Math.abs(p.x - left) < Math.abs(best.x - left)) best = p
    if (best) pick(best.work.id)
  }
  const leave = () => {
    setX(null)
    pick(null)
  }
  const key = (e: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at < 0 ? places.length - 1 : at - 1, Home: 0, End: places.length - 1 }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      const next = places[Math.min(places.length - 1, Math.max(0, to))]
      setX(next.x)
      pick(next.work.id)
    } else if (e.key === "Escape") leave()
    else if (e.key === "Enter" && now) onSelect?.(now.work.id)
  }
  const ratio = now?.work.ratio ?? 1.5
  const long = Math.min(box.h * size, box.w * 0.36)
  const centre = x ?? now?.x ?? 0

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        role="listbox"
        aria-label="Works by time"
        aria-activedescendant={now ? `work-${now.work.id}` : undefined}
        tabIndex={0}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={leave}
        onClick={() => now && onSelect?.(now.work.id)}
        onBlur={leave}
        onKeyDown={key}
        className={cn("relative size-full touch-pan-y overflow-hidden bg-background font-mono text-[9px] leading-[11px] text-foreground uppercase outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring", onSelect && "cursor-pointer", className)}
      >
        <motion.div aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-foreground/25" initial={false} animate={{ opacity: now ? 1 : 0.35 }}>
          {years.map((y) => (
            <span key={y.year} className="absolute top-0 h-1.5 w-px bg-foreground/50" style={{ left: y.x }}>
              <span className="absolute top-2 left-0 -translate-x-1/2 text-[8px] text-muted-foreground">{y.year}</span>
            </span>
          ))}
        </motion.div>
        {box.w > 0 && places.map((p) => {
          const on = p === now
          const near = now ? Math.max(0, 1 - Math.abs(p.x - centre) / Math.max(60, box.w * 0.13)) : 1
          return (
            <div key={p.work.id} className="absolute" style={{ left: p.x, top: "50%" }}>
              <span aria-hidden className="absolute left-0 w-px origin-top transition-[opacity,transform] duration-300 ease-out" style={{ top: p.up ? -p.lift : 0, height: p.lift, transformOrigin: p.up ? "50% 100%" : "50% 0%", backgroundColor: on ? color : "currentColor", opacity: on ? 1 : now ? near * 0.22 : 0, transform: `scaleY(${on || near > 0.02 ? 1 : 0})` }} />
              <span
                id={`work-${p.work.id}`}
                role="option"
                aria-selected={on}
                className="absolute px-1 py-px whitespace-nowrap transition-opacity duration-200 ease-out"
                style={{ [p.up ? "bottom" : "top"]: p.lift - 1, [p.flip ? "right" : "left"]: 0, opacity: on ? 1 : now ? 0.1 + near * 0.75 : 1, backgroundColor: on ? color : undefined, color: on ? textColor : undefined, zIndex: on ? 1 : undefined }}
              >
                {p.work.title}
              </span>
            </div>
          )
        })}
        <div className="pointer-events-none absolute inset-0 grid place-items-center *:[grid-area:1/1]">
          <AnimatePresence initial={false}>
            {now && (
              <motion.img
                key={now.work.id}
                src={now.work.src}
                alt={now.work.alt}
                draggable={false}
                className="object-cover"
                style={{ width: ratio >= 1 ? long : long * ratio, height: ratio >= 1 ? long / ratio : long }}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12, delay: 0.06 } }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}
