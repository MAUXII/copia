"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type WordPhotosProps = {
  text: string
  /** Square crops work best. They repeat when the word is longer. */
  photos: string[]
  /** Letters that are open at the same time while the wave runs. */
  wave?: number
  /** Time between two waves, in seconds. 0 waits for the pointer. */
  every?: number
  /** Seconds that one wave takes. */
  duration?: number
  /** Height of a photo, in parts of the font size. */
  size?: number
  className?: string
}

/** Letters of a word give way to small photos, one after the other. Run over the word and it happens under your pointer. */
export function WordPhotos({ text, photos, wave = 4, every = 1.1, duration = 2.4, size = 0.95, className }: WordPhotosProps) {
  const root = useRef<HTMLSpanElement>(null)
  const look = useRef({ wave, every, duration, size })
  useEffect(() => {
    look.current = { wave, every, duration, size }
  }, [wave, every, duration, size])

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const cells = [...el.querySelectorAll<HTMLElement>("[data-cell]")]
    const parts = cells.map((cell) => ({ cell, letter: cell.children[0] as HTMLElement, photo: cell.children[1] as HTMLElement | undefined, wide: 0, x: 0, v: 0, goal: 0 }))
    const n = parts.length
    let em = 16
    let frame = 0
    let last = 0
    let start = 0
    let pointer: number | null = null
    let home = 0
    const measure = () => {
      em = parseFloat(getComputedStyle(el).fontSize)
      parts.forEach((p) => (p.wide = p.letter.offsetWidth))
      // The word keeps its middle, however wide it gets.
      home = el.getBoundingClientRect().left + el.offsetWidth / 2
    }
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint)
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60)
      last = now
      start ||= now + 500
      const { wave, every, duration, size } = look.current
      const t = (now - start) / 1000
      const round = duration + every
      // The wave comes in from the right, as wide as `wave`, and leaves on the left.
      const at = every ? n - ((t % round) / duration) * (n + wave + 1) : -99
      const total = parts.reduce((sum, p) => sum + p.wide, 0)
      let x = home - total / 2
      parts.forEach((p, i) => {
        const centre = x + p.wide / 2
        x += p.wide
        const under = pointer !== null && Math.abs(pointer - centre) < em * 0.55
        const running = pointer === null && t > 0 && i >= at && i < at + wave
        p.goal = p.photo && (under || running) ? 1 : 0
        for (let k = 0; k < 2; k++) {
          p.v += ((p.goal - p.x) * 330 - p.v * (p.goal ? 22 : 30)) * (dt / 2)
          p.x += p.v * (dt / 2)
        }
        const s = p.x
        if (!p.photo || (Math.abs(s) < 0.001 && !p.goal && Math.abs(p.v) < 0.01)) {
          p.cell.style.width = ""
          p.letter.style.transform = ""
          p.letter.style.opacity = ""
          if (p.photo) p.photo.style.visibility = "hidden"
          return
        }
        const side = size * em
        p.cell.style.width = `${Math.max(0, p.wide + (side + em * 0.06 - p.wide) * s).toFixed(2)}px`
        p.letter.style.opacity = Math.max(0, 1 - s * 2.2).toFixed(3)
        p.letter.style.transform = `translateX(-50%) scale(${Math.max(0, 1 - s * 0.5).toFixed(3)})`
        p.photo.style.visibility = "visible"
        p.photo.style.transform = `translate(-50%, -50%) rotate(${((1 - s) * (i % 2 ? 14 : -14)).toFixed(2)}deg) scale(${Math.max(0, s).toFixed(3)})`
      })
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || e.buttons) pointer = e.clientX
    }
    const leave = () => {
      pointer = null
      start = 0
    }
    measure()
    void document.fonts.ready.then(measure)
    const observer = new ResizeObserver(() => pointer === null && measure())
    observer.observe(el.parentElement ?? el)
    const area = el
    area.addEventListener("pointermove", move)
    area.addEventListener("pointerdown", move)
    area.addEventListener("pointerleave", leave)
    frame = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      area.removeEventListener("pointermove", move)
      area.removeEventListener("pointerdown", move)
      area.removeEventListener("pointerleave", leave)
      parts.forEach((p) => {
        p.cell.style.width = ""
        p.letter.removeAttribute("style")
      })
    }
  }, [text, photos])

  return (
    <span ref={root} className={cn("inline-flex touch-pan-y items-baseline leading-none whitespace-pre", className)}>
      <span className="sr-only">{text}</span>
      {[...text].map((letter, i) => (
        <span key={`${i}-${letter}`} data-cell aria-hidden className="relative inline-block text-left">
          <span className="relative left-1/2 inline-block -translate-x-1/2 will-change-transform">{letter}</span>
          {letter.trim() && photos.length > 0 && (
            <img src={photos[i % photos.length]} alt="" draggable={false} className="pointer-events-none invisible absolute top-1/2 left-1/2 max-w-none rounded-[0.14em] object-cover will-change-transform" style={{ width: `${size}em`, height: `${size * (i % 3 === 1 ? 1.16 : 1)}em` }} />
          )}
        </span>
      ))}
    </span>
  )
}
