"use client"

import { useEffect, useId, useRef } from "react"
import { cn } from "@/lib/utils"

export type CurveTextProps = {
  text: string
  /** Height of the waves, in parts of the window. Below 0 they start downwards. */
  curve?: number
  /** Waves across the window. */
  waves?: number
  /** Font size, in parts of the width. */
  size?: number
  /** How much a fast scroll swells the waves, 0 to 1. */
  swell?: number
  /** Windows of scroll for each ten letters. */
  pace?: number
  color?: string
  className?: string
}

/** A line of large type runs along a wave as you scroll. The faster you go, the higher the wave. */
export function CurveText({ text, curve = 0.17, waves = 0.85, size = 0.15, swell = 0.6, pace = 0.55, color, className }: CurveTextProps) {
  const root = useRef<HTMLElement>(null)
  const id = useId()
  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let parent: HTMLElement | null = el.parentElement
    while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
    const page = parent && parent !== document.body ? parent : null
    const target: HTMLElement | Window = page ?? window
    const stage = el.firstElementChild as HTMLElement
    const svg = stage.querySelector("svg")!
    const line = stage.querySelector("path")!
    const words = stage.querySelector("text")!
    const run = stage.querySelector("textPath")!
    let [W, H, long] = [0, 0, 0]
    let frame = 0
    let last = 0
    let now = -1
    let lift = 0
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60
      last = time
      const top = el.getBoundingClientRect().top - (page ? page.getBoundingClientRect().top : 0)
      const goal = Math.max(0, Math.min(1, -top / Math.max(1, el.offsetHeight - H)))
      const before = now
      now = now < 0 || calm ? goal : now + (goal - now) * (1 - Math.exp(-dt * 9))
      if (Math.abs(goal - now) < 0.00005) now = goal
      const speed = before < 0 ? 0 : Math.abs(now - before) / dt
      const want = calm ? 0 : Math.min(1, (speed * (long + W)) / (W * 2.4)) * swell
      lift += (want - lift) * (1 - Math.exp(-dt * (want > lift ? 7 : 3)))
      // The wave itself walks a little, so every letter takes its own way.
      const high = H * curve * (0.72 + lift)
      const walk = now * Math.PI * 2.2
      const wave = (x: number) => H / 2 - Math.sin((x / W) * waves * Math.PI * 2 + 0.5 - walk) * high
      let d = ""
      const [a, b] = [-W * 0.3, W * 1.3]
      for (let i = 0; i <= 48; i++) {
        const x = a + ((b - a) * i) / 48
        d += `${i ? "L" : "M"}${x.toFixed(1)} ${wave(x).toFixed(1)}`
      }
      line.setAttribute("d", d)
      const road = line.getTotalLength()
      run.setAttribute("startOffset", (road * 0.9 - now * (long + road * 0.8)).toFixed(1))
      if (now !== goal || lift > 0.004) frame = requestAnimationFrame(paint)
      else last = 0
    }
    const wake = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const fit = () => {
      W = stage.clientWidth
      H = page ? page.clientHeight : innerHeight
      stage.style.height = `${H}px`
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`)
      words.style.fontSize = `${Math.max(W * size, 40)}px`
      long = words.getComputedTextLength() || text.length * W * size * 0.6
      // Off the path a letter has no length, so the plain measure is the safe one.
      long = Math.max(long, text.length * Math.max(W * size, 40) * 0.56)
      el.style.height = `${H * (1 + (text.length / 10) * pace)}px`
      wake()
    }
    fit()
    void document.fonts?.ready.then(fit)
    const box = new ResizeObserver(fit)
    box.observe(page ?? document.documentElement)
    target.addEventListener("scroll", wake, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      box.disconnect()
      target.removeEventListener("scroll", wake)
    }
  }, [text, curve, waves, size, swell, pace])
  return (
    <section ref={root} className={cn("relative w-full bg-background text-foreground", className)}>
      <div className="sticky top-0 h-svh overflow-hidden">
        <p className="sr-only">{text}</p>
        <svg aria-hidden className="absolute inset-0 size-full overflow-visible">
          <path id={id} fill="none" />
          <text className="font-medium" dominantBaseline="central" style={{ fill: color ?? "currentColor", letterSpacing: "-0.035em" }}>
            <textPath href={`#${id}`}>{text}</textPath>
          </text>
        </svg>
      </div>
    </section>
  )
}
