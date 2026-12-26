"use client"

/* eslint-disable @next/next/no-img-element */
import { animate, motion, type MotionValue, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type LiftPhoto = { id: string; src: string; alt: string }

export type PhotoLiftProps = {
  photos: LiftPhoto[]
  columns?: number
  /** Id of the photo in front. */
  value?: string | null
  onValueChange?: (id: string | null) => void
  /** Width of the photo in front, in parts of the grid. */
  size?: number
  /** How far the others move out of the way, in px. */
  push?: number
  /** How dark the others get, 0 to 1. */
  dim?: number
  className?: string
}

type Spot = { x: number; y: number; w: number; h: number }
const SPRING = { type: "spring", stiffness: 260, damping: 27, mass: 0.9 } as const

function Photo({ photo, index, spot, target, away, front, focusable, dim, calm, onPick, onDrop, refs }: { photo: LiftPhoto; index: number; spot: Spot | null; target: Spot | null; away: { x: number; y: number }; front: boolean; focusable: boolean; dim: number; calm: boolean; onPick: () => void; onDrop: () => void; refs: (el: HTMLButtonElement | null) => void }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(1)
  const near: MotionValue<number> = useMotionValue(0)
  const z = useTransform(near, (n) => (n > 0.02 ? 20 : 1))
  const shadow = useTransform(near, (n) => `0 ${24 * n}px ${60 * n}px ${-18 * n}px rgb(0 0 0 / ${0.55 * n})`)
  const from = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null)
  useEffect(() => {
    const how = calm ? { duration: 0 } : SPRING
    const to = front && spot && target ? { x: target.x + target.w / 2 - spot.x - spot.w / 2, y: target.y + target.h / 2 - spot.y - spot.h / 2, s: target.w / spot.w } : { ...away, s: 1 }
    const runs = [animate(x, to.x, how), animate(y, to.y, how), animate(scale, to.s, how), animate(near, front ? 1 : 0, how)]
    return () => runs.forEach((r) => r.stop())
  }, [front, spot, target, away, calm, x, y, scale, near])
  const settle = () => {
    const how = calm ? { duration: 0 } : SPRING
    if (!spot || !target) return
    animate(x, target.x + target.w / 2 - spot.x - spot.w / 2, how)
    animate(y, target.y + target.h / 2 - spot.y - spot.h / 2, how)
    animate(scale, target.w / spot.w, how)
  }
  return (
    <motion.button
      ref={refs}
      type="button"
      data-index={index}
      tabIndex={focusable ? 0 : -1}
      aria-label={photo.alt}
      aria-pressed={front}
      onPointerDown={(e) => {
        if (!front) return
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { x: e.clientX - x.get(), y: e.clientY - y.get(), id: e.pointerId, moved: false }
      }}
      onPointerMove={(e) => {
        const f = from.current
        if (!f || !target || !spot) return
        const [nx, ny] = [e.clientX - f.x, e.clientY - f.y]
        const pulled = Math.hypot(nx - (target.x + target.w / 2 - spot.x - spot.w / 2), ny - (target.y + target.h / 2 - spot.y - spot.h / 2))
        if (pulled > 4) f.moved = true
        x.set(nx)
        y.set(ny)
        scale.set((target.w / spot.w) * Math.max(0.6, 1 - pulled / 900))
      }}
      onPointerUp={() => {
        const f = from.current
        from.current = null
        if (!f?.moved || !target || !spot) return
        const pulled = Math.hypot(x.get() - (target.x + target.w / 2 - spot.x - spot.w / 2), y.get() - (target.y + target.h / 2 - spot.y - spot.h / 2))
        if (pulled > 70) onDrop()
        else settle()
        // The click that follows a drag is not a press.
        setTimeout(() => (from.current = null))
        moved.current = true
      }}
      onClick={() => {
        if (moved.current) return void (moved.current = false)
        onPick()
      }}
      style={{ x, y, scale, zIndex: z, boxShadow: shadow }}
      className={cn("relative aspect-[4/5] cursor-pointer touch-none overflow-hidden rounded-[6%] bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring", front && "cursor-grab active:cursor-grabbing")}
    >
      <img src={photo.src} alt="" draggable={false} className="size-full object-cover" />
      <motion.span aria-hidden initial={false} animate={{ opacity: dim }} transition={{ duration: calm ? 0 : 0.3 }} className="absolute inset-0 bg-background" />
    </motion.button>
  )
}
const moved = { current: false }

/** Press a photo and it comes to the front. The others step back, away from it. Pull it and let go, and it goes home. */
export function PhotoLift({ photos, columns = 4, value, onValueChange, size = 0.62, push = 14, dim = 0.62, className }: PhotoLiftProps) {
  const [own, setOwn] = useState<string | null>(null)
  const [spots, setSpots] = useState<Spot[]>([])
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [focus, setFocus] = useState(0)
  const grid = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const calm = !!useReducedMotion()
  const current = value === undefined ? own : value
  const at = photos.findIndex((p) => p.id === current)

  useEffect(() => {
    const el = grid.current
    if (!el) return
    const measure = () => {
      setBox({ w: el.clientWidth, h: el.clientHeight })
      setSpots(items.current.slice(0, photos.length).map((b) => ({ x: b!.offsetLeft, y: b!.offsetTop, w: b!.offsetWidth, h: b!.offsetHeight })))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [photos, columns])

  const choose = (id: string | null) => {
    setOwn(id)
    onValueChange?.(id)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && at >= 0) return choose(null)
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[e.key]
    if (!by) return
    e.preventDefault()
    const next = Math.max(0, Math.min(photos.length - 1, (at >= 0 ? at : focus) + by))
    setFocus(next)
    items.current[next]?.focus()
    // With a photo in front, the arrows bring the next one.
    if (at >= 0) choose(photos[next].id)
  }
  // As big as asked, but never taller than the grid.
  const w = Math.min(box.w * size, box.h * 0.94 * 0.8)
  const target = at >= 0 && box.w ? { x: (box.w - w) / 2, y: (box.h - w * 1.25) / 2, w, h: w * 1.25 } : null
  return (
    <div ref={grid} role="group" aria-label="Photos" onKeyDown={keys} onPointerDown={(e) => e.target === e.currentTarget && at >= 0 && choose(null)} className={cn("relative grid w-full gap-[2.2%]", className)} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {photos.map((photo, i) => {
        const spot = spots[i] ?? null
        const chosen = at >= 0 ? spots[at] : null
        let away = NONE
        if (chosen && spot && i !== at) {
          const [dx, dy] = [spot.x - chosen.x, spot.y - chosen.y]
          const d = Math.hypot(dx, dy) || 1
          away = { x: (dx / d) * push, y: (dy / d) * push }
        }
        return (
          <Photo
            key={photo.id}
            photo={photo}
            index={i}
            spot={spot}
            target={i === at ? target : null}
            away={away}
            front={i === at}
            focusable={i === (at >= 0 ? at : focus)}
            dim={at >= 0 && i !== at ? dim : 0}
            calm={calm}
            refs={(el) => void (items.current[i] = el)}
            onPick={() => {
              setFocus(i)
              // A press on another photo while one is in front puts that one back first.
              choose(i === at ? null : photo.id)
            }}
            onDrop={() => choose(null)}
          />
        )
      })}
    </div>
  )
}
const NONE = { x: 0, y: 0 }
