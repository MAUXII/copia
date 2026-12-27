"use client"

import { useEffect, useRef } from "react"
import { CurveText, type CurveTextProps } from "./curve-text"

export default function CurveTextDemo(props: Partial<CurveTextProps>) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let last = 0
    let at = 0.12
    let way = 1
    const run = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      // Slow, then a push, as a hand does.
      at += way * dt * (0.055 + 0.13 * Math.max(0, Math.sin(now / 520)) ** 3)
      if (at > 0.94) way = -1
      if (at < 0.08) way = 1
      el.scrollTop = at * (el.scrollHeight - el.clientHeight)
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    const events = ["wheel", "pointerdown", "keydown", "touchstart"]
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop))
    }
  }, [])
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} tabIndex={0} aria-label="Page" className="absolute inset-0 overflow-x-hidden overflow-y-auto outline-none [scrollbar-width:none]">
        <CurveText text="Take the long way round, the view is better there" {...props} />
      </div>
    </div>
  )
}
