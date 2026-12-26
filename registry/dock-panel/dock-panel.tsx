"use client"

import { AnimatePresence, animate, motion, MotionConfig, useMotionValue, useReducedMotion } from "motion/react"
import { GripHorizontal, PanelLeft, PanelRight, PictureInPicture2 } from "lucide-react"
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type DockSide = "left" | "right" | null

export type DockPanelProps = {
  /** The page behind the panel. It makes room when the panel docks. */
  children: ReactNode
  /** What is in the panel. */
  panel: ReactNode
  title: ReactNode
  value?: DockSide
  defaultValue?: DockSide
  onValueChange?: (side: DockSide) => void
  /** Width of the panel. */
  width?: number
  /** Height while it floats. */
  height?: number
  /** Distance from the edge where the page begins to make room. */
  reach?: number
  /** Space around the docked panel. */
  gap?: number
  className?: string
}

const SPRING = { type: "spring", stiffness: 380, damping: 36 } as const
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v))

/** Pull the panel to an edge: the page makes room, shows the seat, and the panel drops into it. */
export function DockPanel({ children, panel, title, value, defaultValue = null, onValueChange, width = 240, height = 300, reach = 56, gap = 8, className }: DockPanelProps) {
  const calm = useReducedMotion()
  const [own, setOwn] = useState<DockSide>(defaultValue)
  const side = value === undefined ? own : value
  const [near, setNear] = useState<DockSide>(null)
  const [holding, setHolding] = useState(false)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const root = useRef<HTMLDivElement>(null)
  const held = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  // Where it floats, kept for when it leaves the dock.
  const free = useRef<{ x: number; y: number } | null>(null)
  const placed = useRef(false)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const tall = useMotionValue(height)
  const wide = Math.min(width, Math.max(0, box.w - gap * 2))
  // While you hold it, only the seat under it counts.
  const seat = holding ? near : side

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!box.w || holding) return
    const h = Math.min(height, box.h - gap * 2)
    free.current ??= { x: box.w - wide - 28, y: box.h - h - 28 }
    const goal = side ? { x: side === "right" ? box.w - wide - gap : gap, y: gap, h: box.h - gap * 2 } : { x: clamp(free.current.x, gap, box.w - wide - gap), y: clamp(free.current.y, gap, box.h - h - gap), h }
    const now = !placed.current || calm
    placed.current = true
    if (now) {
      x.set(goal.x)
      y.set(goal.y)
      tall.set(goal.h)
      return
    }
    const runs = [animate(x, goal.x, SPRING), animate(y, goal.y, SPRING), animate(tall, goal.h, SPRING)]
    return () => runs.forEach((r) => r.stop())
  }, [side, holding, box, height, wide, gap, calm, x, y, tall])

  const settle = (next: DockSide) => {
    setOwn(next)
    if (next !== side) onValueChange?.(next)
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || (e.target as Element).closest("[data-dock-button]")) return
    const area = root.current?.getBoundingClientRect()
    if (!area) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = { dx: e.clientX - area.left - x.get(), dy: e.clientY - area.top - y.get(), moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current
    const area = root.current?.getBoundingClientRect()
    if (!h || !area) return
    const nx = e.clientX - area.left - h.dx
    const ny = e.clientY - area.top - h.dy
    if (!h.moved) {
      if (Math.hypot(nx - x.get(), ny - y.get()) < 5) return
      h.moved = true
      setHolding(true)
      // A docked panel gets its own height back in your hand.
      const own = Math.min(height, box.h - gap * 2)
      if (calm) tall.set(own)
      else animate(tall, own, SPRING)
    }
    x.set(clamp(nx, -wide * 0.4, box.w - wide * 0.6))
    y.set(clamp(ny, 0, box.h - 44))
    // The pointer counts too, so the panel docks also when you hold it by its far corner.
    const at = e.clientX - area.left
    setNear(x.get() + wide > box.w - reach * 0.4 || at > box.w - reach ? "right" : x.get() < reach * 0.4 || at < reach ? "left" : null)
  }
  const up = () => {
    const h = held.current
    held.current = null
    if (!h?.moved) return
    if (!near) free.current = { x: x.get(), y: y.get() }
    setHolding(false)
    setNear(null)
    settle(near)
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      const to = e.key === "ArrowRight" ? "right" : "left"
      settle(side && side !== to ? null : to)
    } else if (e.key === "Escape" && side) settle(null)
  }

  const room = wide + gap
  // On a narrow page there is no room to give, so the panel lies over it.
  const gives = box.w - room > 200
  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div ref={root} className={cn("relative size-full overflow-hidden bg-background text-foreground", className)}>
        <motion.div className="size-full overflow-auto" initial={false} animate={{ paddingLeft: gives && seat === "left" ? room : 0, paddingRight: gives && seat === "right" ? room : 0 }}>
          {children}
        </motion.div>
        <AnimatePresence>
          {holding && near && (
            <motion.div key={near} aria-hidden className="absolute rounded-2xl border border-dashed border-foreground/20 bg-foreground/4" style={{ width: wide, top: gap, bottom: gap, [near]: gap }} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} />
          )}
        </AnimatePresence>
        {box.w > 0 && (
          <motion.section
            className="absolute top-0 left-0 flex flex-col overflow-hidden rounded-2xl bg-muted"
            style={{ x, y, width: wide, height: tall }}
            initial={false}
            animate={{ scale: holding ? 1.015 : 1, boxShadow: side && !holding ? "0 0px 0px rgb(0 0 0 / 0)" : holding ? "0 24px 60px rgb(0 0 0 / 0.24)" : "0 12px 36px rgb(0 0 0 / 0.16)" }}
          >
            <div
              role="group"
              tabIndex={0}
              aria-label="Move the panel. Left and right arrows dock it."
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onKeyDown={key}
              onDoubleClick={() => settle(side ? null : "right")}
              className="flex h-10 shrink-0 cursor-grab touch-none items-center gap-2 rounded-t-2xl pr-1.5 pl-3.5 text-[13px] font-medium outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
            >
              <span className="min-w-0 flex-1 truncate">{title}</span>
              <GripHorizontal aria-hidden className="size-3.5 text-muted-foreground opacity-60" />
              <button type="button" data-dock-button aria-label={side ? "Let it float" : "Dock it"} title={side ? "Let it float" : "Dock it"} onClick={() => settle(side ? null : "right")} onDoubleClick={(e) => e.stopPropagation()} className="grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={side ?? "free"} initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}>
                    {side ? <PictureInPicture2 className="size-3.5" /> : near === "left" ? <PanelLeft className="size-3.5" /> : <PanelRight className="size-3.5" />}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">{panel}</div>
          </motion.section>
        )}
      </div>
    </MotionConfig>
  )
}
