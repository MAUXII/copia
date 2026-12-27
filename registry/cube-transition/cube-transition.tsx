"use client"

import { animate, useReducedMotion } from "motion/react"
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CubeSide = "up" | "down" | "left" | "right"

export type CubeTransitionProps = {
  /** Id of the page on screen. Change it to turn the cube. */
  page: string
  /** Draws a page. It gets the id. */
  children: (page: string) => ReactNode
  /** Way the cube turns. "up" brings the next page from above. */
  direction?: CubeSide
  duration?: number
  /** How far the cube goes back while it turns, 0 to 1. */
  depth?: number
  /** Colour of the room behind the cube. */
  color?: string
  /** Pages in order. With it, a pull at the edge of the page turns the cube by hand. */
  order?: string[]
  onPageChange?: (page: string) => void
  className?: string
}

type Turn = { to: string; way: CubeSide; byHand: boolean }
const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Pages on the sides of a cube. The room shows for a moment, the cube turns, and the next page is in front. */
export function CubeTransition({ page, children, direction = "up", duration = 1.3, depth = 0.5, color = "#9dbfd2", order, onPageChange, className }: CubeTransitionProps) {
  const calm = useReducedMotion()
  const [shown, setShown] = useState(page)
  const [turn, setTurn] = useState<Turn | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const old = useRef<HTMLDivElement>(null)
  const fresh = useRef<HTMLDivElement>(null)
  const held = useRef<{ y: number; x: number; at: number; time: number; speed: number } | null>(null)
  const at = useRef(0)
  const run = useRef<{ stop: () => void } | null>(null)

  const draw = (t: number, way: CubeSide) => {
    at.current = t
    const el = root.current
    const cube = box.current
    if (!el || !cube) return
    const flat = way === "left" || way === "right"
    const half = (flat ? el.clientWidth : el.clientHeight) / 2
    const sign = way === "up" || way === "right" ? -1 : 1
    const axis = flat ? "Y" : "X"
    const angle = sign * 90
    const eye = Math.max(el.clientWidth, el.clientHeight) * 1.5
    el.style.perspective = `${eye}px`
    const back = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.7 * depth * eye
    cube.style.transform = `translateZ(${-half - back}px) rotate${axis}(${angle * t}deg) translateZ(0)`
    if (old.current) {
      old.current.style.transform = `translateZ(${half}px)`
      old.current.style.filter = `brightness(${1 - 0.45 * t})`
    }
    if (fresh.current) {
      fresh.current.style.transform = `rotate${axis}(${-angle}deg) translateZ(${half}px)`
      fresh.current.style.filter = `brightness(${0.55 + 0.45 * t})`
    }
  }
  const finish = (goal: Turn, kept: boolean) => {
    run.current = null
    if (kept) setShown(goal.to)
    setTurn(null)
    if (kept && goal.byHand) onPageChange?.(goal.to)
  }

  if (page !== shown && turn === null) setTurn({ to: page, way: direction, byHand: false })
  useEffect(() => {
    if (!turn) return
    if (calm) {
      const show = animate(0, 1, { duration: 0.25, onUpdate: (v) => fresh.current && (fresh.current.style.opacity = String(v)), onComplete: () => finish(turn, true) })
      return () => show.stop()
    }
    draw(at.current, turn.way)
    if (turn.byHand) return
    run.current = animate(0, 1, { duration, ease: "linear", onUpdate: (v) => draw(smooth(v), turn.way), onComplete: () => finish(turn, true) })
    return () => run.current?.stop()
    // The turn is fixed when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn])
  useEffect(() => {
    if (!turn) at.current = 0
  }, [turn])

  const flat = direction === "left" || direction === "right"
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!order || turn || e.button || calm || (e.target as Element).closest("a, button, input, textarea, select")) return
    held.current = { x: e.clientX, y: e.clientY, at: 0, time: performance.now(), speed: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current
    const el = root.current
    if (!h || !el || !order) return
    const way = flat ? e.clientX - h.x : e.clientY - h.y
    if (!turn) {
      if (Math.abs(way) < 8) return
      const here = order.indexOf(shown)
      const next = order[(here + (way > 0 ? order.length - 1 : 1)) % order.length]
      if (here < 0 || next === shown) return
      e.currentTarget.setPointerCapture(e.pointerId)
      at.current = 0
      setTurn({ to: next, way: flat ? (way > 0 ? "left" : "right") : way > 0 ? "up" : "down", byHand: true })
      return
    }
    if (!turn.byHand || run.current) return
    const plus = turn.way === "up" || turn.way === "left" ? way : -way
    const t = Math.min(1, Math.max(0, plus / ((flat ? el.clientWidth : el.clientHeight) * 0.75)))
    const now = performance.now()
    h.speed = h.speed * 0.5 + ((t - h.at) / Math.max(8, now - h.time)) * 500
    h.at = t
    h.time = now
    draw(t, turn.way)
  }
  const up = () => {
    const h = held.current
    held.current = null
    if (!h || !turn?.byHand || run.current) return
    const go = h.at + h.speed * 0.25 > 0.4
    run.current = animate(at.current, go ? 1 : 0, { type: "spring", stiffness: 120, damping: 22, onUpdate: (v) => draw(v, turn.way), onComplete: () => finish(turn, go) })
  }

  return (
    <div ref={root} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={cn("relative size-full overflow-hidden text-foreground", order && (flat ? "touch-pan-y" : "touch-pan-x"), className)} style={{ backgroundColor: turn ? color : undefined }}>
      <div ref={box} className={cn("absolute inset-0", turn && !calm && "[transform-style:preserve-3d] will-change-transform")} style={turn ? undefined : { transform: "none" }}>
        <div key={shown} ref={old} inert={!!turn} className="absolute inset-0 overflow-auto bg-background [backface-visibility:hidden]" style={turn ? undefined : { transform: "none", filter: "none" }}>{children(shown)}</div>
        {turn && <div key={turn.to} ref={fresh} className="absolute inset-0 overflow-auto bg-background [backface-visibility:hidden]">{children(turn.to)}</div>}
      </div>
    </div>
  )
}
