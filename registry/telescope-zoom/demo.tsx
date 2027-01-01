"use client"

import { useEffect, useRef } from "react"
import { TelescopeZoom, type TelescopeZoomProps } from "./telescope-zoom"

export default function TelescopeZoomDemo(props: Partial<TelescopeZoomProps>) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    // In, a stop, and out again.
    const run = (now: number) => {
      start ||= now
      const t = ((now - start - 400) / 6400) % 1
      const k = t < 0 ? 0 : t < 0.44 ? t / 0.44 : t < 0.64 ? 1 : t < 0.94 ? 1 - (t - 0.64) / 0.3 : 0
      el.scrollTop = (0.5 - 0.5 * Math.cos(k * Math.PI)) * (el.scrollHeight - el.clientHeight)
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
        <TelescopeZoom before="Look" after="closer" src="https://image.tmdb.org/t/p/original/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg" alt="A man and his car in a city of orange dust" {...props}>
          <p className="text-[clamp(26px,7cqw,64px)] leading-none font-medium tracking-[-0.05em]">You are here</p>
        </TelescopeZoom>
      </div>
    </div>
  )
}
