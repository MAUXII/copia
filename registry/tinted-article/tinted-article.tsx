"use client"

import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type TintedArticleProps = {
  /** Your article. Every image in it gives its colour, unless it has `data-no-tint`. */
  children: ReactNode
  /** How strong the colour is, 0 to 1. */
  strength?: number
  /** Blur of the colour, in px. */
  blur?: number
  /** Thin line at the top that fills while you read. */
  progress?: boolean
  className?: string
}

/** Lightness, green to red, blue to yellow. Mixing two colours here never gives grey mud. */
function toLab(r: number, g: number, b: number) {
  const [x, y, z] = [r, g, b].map((n) => ((n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
  const l = Math.cbrt(0.4122 * x + 0.5363 * y + 0.0815 * z)
  const m = Math.cbrt(0.2119 * x + 0.6807 * y + 0.1074 * z)
  const s = Math.cbrt(0.0883 * x + 0.2817 * y + 0.63 * z)
  return [1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}

/**
 * The page takes a breath of the photo that you look at, and changes slowly to the next one.
 * Inside it, `var(--tint)` is that colour at a strength that you can read.
 */
export function TintedArticle({ children, strength = 0.4, blur = 60, progress = true, className }: TintedArticleProps) {
  const root = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = root.current
    const wall = back.current
    if (!el || !wall) return
    let scroller: HTMLElement | null = el.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    const page = scroller && scroller !== document.body ? scroller : document.documentElement
    const target: HTMLElement | Window = page === document.documentElement ? window : page
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches

    type Photo = { img: HTMLImageElement; sheet: HTMLCanvasElement; lab: number[]; now: number }
    let photos: Photo[] = []
    const add = (img: HTMLImageElement) => {
      const sheet = document.createElement("canvas")
      sheet.width = sheet.height = 8
      sheet.className = "absolute inset-0 size-full opacity-0"
      const take = () => {
        const pen = sheet.getContext("2d", { willReadFrequently: true })
        if (!pen || !img.naturalWidth) return
        try {
          pen.drawImage(img, 0, 0, 8, 8)
          const { data } = pen.getImageData(0, 0, 8, 8)
          // Colourful pixels speak louder than grey ones.
          let [a, b, all] = [0, 0, 0.0001]
          for (let i = 0; i < data.length; i += 4) {
            const lab = toLab(data[i], data[i + 1], data[i + 2])
            const weight = Math.hypot(lab[0], lab[1]) ** 2
            a += lab[0] * weight
            b += lab[1] * weight
            all += weight
          }
          photo.lab = [a / all, b / all]
        } catch {
          // A photo from another site without CORS gives no colour.
        }
        wake()
      }
      const photo: Photo = { img, sheet, lab: [0, 0], now: 0 }
      wall.append(sheet)
      photos.push(photo)
      if (img.complete) take()
      else img.addEventListener("load", take, { once: true })
    }

    let frame = 0
    let last = 0
    const paint = (time: number) => {
      frame = 0
      const dt = Math.min(0.05, last ? (time - last) / 1000 : 1 / 60)
      last = time
      const box = page === document.documentElement ? { top: 0, height: innerHeight } : page.getBoundingClientRect()
      wall.parentElement!.style.height = `${box.height}px`
      wall.parentElement!.style.marginBottom = `${-box.height}px`
      let busy = false
      let [a, b, all] = [0, 0, 0.0001]
      for (const p of photos) {
        const r = p.img.getBoundingClientRect()
        const seen = Math.max(0, Math.min(r.bottom, box.top + box.height) - Math.max(r.top, box.top))
        const share = Math.min(1, seen / Math.min(r.height || 1, box.height * 0.6))
        // Near the middle of the window counts more than at the edge.
        const middle = Math.max(0, 1 - Math.abs((r.top + r.bottom) / 2 - box.top - box.height / 2) / (box.height * 0.95))
        const goal = share * middle ** 0.6
        p.now += (goal - p.now) * (calm ? 1 : 1 - Math.exp(-dt * 4))
        if (Math.abs(goal - p.now) > 0.002) busy = true
        p.sheet.style.opacity = p.now.toFixed(3)
        a += p.lab[0] * p.now
        b += p.lab[1] * p.now
        all += p.now
      }
      const [x, y] = [a / Math.max(all, 0.35), b / Math.max(all, 0.35)]
      el.style.setProperty("--tint-c", Math.min(0.17, Math.hypot(x, y) * 1.15).toFixed(4))
      el.style.setProperty("--tint-h", ((Math.atan2(y, x) * 180) / Math.PI).toFixed(1))
      if (line.current) line.current.style.transform = `scaleX(${(page.scrollTop / Math.max(1, page.scrollHeight - page.clientHeight)).toFixed(4)})`
      if (busy) frame = requestAnimationFrame(paint)
      else last = 0
    }
    const wake = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const scan = () => {
      const now = [...el.querySelectorAll<HTMLImageElement>("img:not([data-no-tint])")]
      photos = photos.filter((p) => now.includes(p.img) || (p.sheet.remove(), false))
      now.filter((img) => !photos.some((p) => p.img === img)).forEach(add)
      wake()
    }
    scan()
    const changes = new MutationObserver(scan)
    changes.observe(el.querySelector("[data-article]")!, { childList: true, subtree: true })
    const size = new ResizeObserver(wake)
    size.observe(page)
    target.addEventListener("scroll", wake, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      size.disconnect()
      target.removeEventListener("scroll", wake)
      photos.forEach((p) => p.sheet.remove())
    }
  }, [])

  return (
    <div ref={root} className={cn("relative min-h-full bg-background text-foreground [--tint:oklch(0.5_var(--tint-c,0)_var(--tint-h,0))] dark:[--tint:oklch(0.8_var(--tint-c,0)_var(--tint-h,0))]", className)}>
      <div aria-hidden className="pointer-events-none sticky top-0 z-0 overflow-hidden">
        <div ref={back} className="relative h-full scale-125" style={{ opacity: strength, filter: `blur(${blur}px)` }} />
      </div>
      {progress && (
        <div aria-hidden className="pointer-events-none sticky top-0 z-10 -mb-0.5 h-0.5">
          <span ref={line} className="block h-full origin-left scale-x-0" style={{ background: "var(--tint)" }} />
        </div>
      )}
      <div data-article className="relative z-1">{children}</div>
    </div>
  )
}
