"use client"

/* eslint-disable @next/next/no-img-element */
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type TelescopeZoomProps = {
  /** Words on the left and on the right of the photo. */
  before: string
  after: string
  src: string
  alt: string
  /** Frames inside the photo. More of them make a longer telescope. */
  rings?: number
  /** How much bigger the photo is in the deepest frame. */
  zoom?: number
  /** How long the scroll is, in windows. */
  length?: number
  /** On the photo, once it fills the window. */
  children?: ReactNode
  className?: string
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

/** A small photo stands between two words. Scroll, and it opens like a telescope, frame after frame, until you are in it. */
export function TelescopeZoom({ before, after, src, alt, rings = 5, zoom = 1.3, length = 2.4, children, className }: TelescopeZoomProps) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let parent: HTMLElement | null = el.parentElement
    while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
    const page = parent && parent !== document.body ? parent : null
    const target: HTMLElement | Window = page ?? window
    const get = (name: string) => [...el.querySelectorAll<HTMLElement>(`[data-part=${name}]`)]
    const [stage] = get("stage")
    const [photo] = get("photo")
    const [slot] = get("slot")
    const [left, right] = get("word")
    const [end] = get("end")
    const frames = get("ring")
    let frame = 0
    let now = -1
    let last = 0
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60
      last = time
      const view = page ? page.clientHeight : innerHeight
      const top = el.getBoundingClientRect().top - (page ? page.getBoundingClientRect().top : 0)
      const goal = clamp(-top / Math.max(1, el.offsetHeight - view))
      // A little weight, so a mouse wheel does not jump.
      now = now < 0 || calm ? goal : now + (goal - now) * (1 - Math.exp(-dt * 14))
      if (Math.abs(goal - now) < 0.0004) now = goal
      const [W, H] = [stage.clientWidth, view]
      const open = smooth(clamp(now / 0.86))
      const [w0, h0] = [slot.offsetWidth, slot.offsetHeight]
      const w = w0 + (W - w0) * open
      const h = h0 + (H - h0) * open ** 1.15
      const cx = slot.offsetLeft + w0 / 2 + (W / 2 - slot.offsetLeft - w0 / 2) * open
      const cy = slot.offsetTop + h0 / 2 + (H / 2 - slot.offsetTop - h0 / 2) * open
      photo.style.cssText = `width:${w.toFixed(2)}px;height:${h.toFixed(2)}px;transform:translate3d(${(cx - w / 2).toFixed(2)}px,${(cy - h / 2).toFixed(2)}px,0);border-radius:${(16 * (1 - open)).toFixed(2)}px`
      const out = (w - w0) / 2
      left.style.transform = `translate3d(${-out.toFixed(2)}px,0,0)`
      right.style.transform = `translate3d(${out.toFixed(2)}px,0,0)`
      frames.forEach((ring, i) => {
        const deep = (i + 1) / frames.length
        // Each frame opens after the one around it. All of them are open at the end.
        const mine = smooth(clamp((now - 0.1 - deep * 0.16) / 0.66))
        const inset = (1 - mine) * deep * 43
        ring.style.clipPath = `inset(${inset.toFixed(2)}% round ${(18 * (1 - mine)).toFixed(1)}px)`
        ring.style.setProperty("--big", (1 + zoom * deep * (1 - mine)).toFixed(4))
        ring.style.setProperty("--dim", ((1 - mine) * (i % 2 ? 0.05 : 0.2)).toFixed(3))
      })
      const text = clamp((now - 0.84) / 0.16)
      end.style.opacity = String(text)
      end.style.transform = `translateY(${((1 - text) * 26).toFixed(1)}px)`
      end.inert = text < 0.5
      if (now !== goal) frame = requestAnimationFrame(paint)
      else last = 0
    }
    const wake = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const fit = () => {
      stage.style.height = `${page ? page.clientHeight : innerHeight}px`
      el.style.height = `${(page ? page.clientHeight : innerHeight) * Math.max(1.2, length)}px`
      wake()
    }
    fit()
    const size = new ResizeObserver(fit)
    size.observe(page ?? document.documentElement)
    target.addEventListener("scroll", wake, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      target.removeEventListener("scroll", wake)
    }
  }, [rings, zoom, length])
  const picture = "absolute inset-0 size-full object-cover"
  return (
    <section ref={root} className={cn("relative w-full bg-background text-foreground", className)}>
      <div data-part="stage" className="sticky top-0 h-svh overflow-hidden [container-type:inline-size]">
        <h2 className="flex h-full items-center justify-center text-[clamp(26px,8.6cqw,120px)] leading-none font-medium tracking-[-0.055em] whitespace-nowrap">
          <span data-part="word" className="will-change-transform">{before}</span>
          <span data-part="slot" aria-hidden className="mx-[0.24em] inline-block h-[1.05em] w-[1.5em]" />
          <span data-part="word" className="will-change-transform">{after}</span>
        </h2>
        <div data-part="photo" role="img" aria-label={alt} className="absolute top-0 left-0 overflow-hidden will-change-transform">
          <img src={src} alt="" className={picture} />
          {Array.from({ length: rings }, (_, i) => (
            <div key={i} data-part="ring" className="absolute inset-0" style={{ clipPath: "inset(43%)" }}>
              <img src={src} alt="" className={picture} style={{ transform: "scale(var(--big, 1))", filter: "brightness(calc(1 + var(--dim, 0)))" }} />
            </div>
          ))}
        </div>
        <div data-part="end" className="absolute inset-0 grid place-items-center p-6 text-center text-white opacity-0">{children}</div>
      </div>
    </section>
  )
}
