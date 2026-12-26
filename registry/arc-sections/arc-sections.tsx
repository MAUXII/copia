"use client"

import { type ComponentProps, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type ArcSectionProps = ComponentProps<"section"> & {
  /** "cover" comes in with a round top. "reveal" leaves with a round bottom, and shows the next one behind it. */
  mode?: "cover" | "reveal" | "both" | "none"
  /** How steep the arc is, in parts of the width. Below 0 it bends the other way. */
  curve?: number
}

/** A section whose edge is an arc while it travels, and gets flat the moment it arrives. Put several under each other, each at least as tall as the window. */
export function ArcSection({ mode = "cover", curve = 0.16, className, style, children, ...props }: ArcSectionProps) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || mode === "none") return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let parent: HTMLElement | null = el.parentElement
    while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
    const page = parent && parent !== document.body ? parent : null
    const target: HTMLElement | Window = page ?? window
    let frame = 0
    let shift = 0
    const paint = () => {
      frame = 0
      const view = page ? page.getBoundingClientRect() : { top: 0, height: innerHeight }
      const w = el.offsetWidth
      const h = el.offsetHeight
      const deep = Math.abs(curve) * w
      const box = el.getBoundingClientRect()
      const top = box.top - view.top - shift
      // The arc grows while the edge crosses the window. At both ends of the way it is flat.
      const arc = (y: number) => (y > 0.5 && y < view.height - 0.5 ? Math.sin((y / view.height) * Math.PI) * deep : 0)
      const a = mode === "reveal" ? 0 : arc(top)
      const b = mode === "cover" ? 0 : arc(top + h)
      // The arc cuts a piece away. The section moves over its neighbour by that piece, so no hole shows.
      shift = b - a
      el.style.transform = shift ? `translate3d(0, ${shift.toFixed(2)}px, 0)` : ""
      // Q bends to half of its handle, so the handle goes twice as far.
      const up = curve >= 0
      const head = a ? (up ? `M0 ${a} Q${w / 2} ${-a} ${w} ${a}` : `M0 0 Q${w / 2} ${a * 2} ${w} 0`) : `M0 0 L${w} 0`
      const foot = b ? (up ? `L${w} ${h - b} Q${w / 2} ${h + b} 0 ${h - b}` : `L${w} ${h} Q${w / 2} ${h - b * 2} 0 ${h}`) : `L${w} ${h} L0 ${h}`
      el.style.clipPath = a || b ? `path("${head} ${foot}Z")` : ""
    }
    const wake = () => {
      frame ||= requestAnimationFrame(paint)
    }
    paint()
    const size = new ResizeObserver(wake)
    size.observe(el)
    target.addEventListener("scroll", wake, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      target.removeEventListener("scroll", wake)
      el.style.clipPath = el.style.transform = ""
    }
  }, [mode, curve])
  return (
    <section
      ref={root}
      {...props}
      className={cn("relative overflow-hidden", mode === "reveal" ? "z-2" : "z-1", className)}
      style={style}
    >
      {children}
    </section>
  )
}
