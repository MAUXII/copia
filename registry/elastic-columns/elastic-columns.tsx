"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ElasticPhoto = { id: string; src: string; alt: string; /** Width over height. */ ratio?: number }

export type ElasticColumnsProps = {
  photos: ElasticPhoto[]
  /** Column width to aim for, in px. */
  column?: number
  gap?: number
  /** How late the last column is, 0 to 1. */
  lag?: number
  /** Where the pull starts. "pointer" pulls from the column under the pointer. */
  from?: "pointer" | "left" | "center"
  /** How much the photos stretch with the speed, 0 to 1. */
  stretch?: number
  onSelect?: (photo: ElasticPhoto) => void
  className?: string
}

/** Scroll, and the column under your pointer comes at once. The others follow, later and later, as if they hung on rubber. */
export function ElasticColumns({ photos, column = 170, gap = 10, lag = 0.5, from = "pointer", stretch = 0.5, onSelect, className }: ElasticColumnsProps) {
  const root = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(4)
  const look = useRef({ lag, from, stretch })
  useEffect(() => {
    look.current = { lag, from, stretch }
  }, [lag, from, stretch])

  const stacks = useMemo(() => {
    const out = Array.from({ length: count }, () => ({ tall: 0, list: [] as ElasticPhoto[] }))
    photos.forEach((photo) => {
      const to = out.reduce((a, b) => (b.tall < a.tall - 0.01 ? b : a))
      to.tall += 1 / (photo.ratio ?? 0.8)
      to.list.push(photo)
    })
    return out
  }, [photos, count])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let parent: HTMLElement | null = el.parentElement
    while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
    const page = parent && parent !== document.body ? parent : document.documentElement
    const target: HTMLElement | Window = page === document.documentElement ? window : page
    const columns = [...el.children] as HTMLElement[]
    const state = columns.map(() => ({ y: page.scrollTop, v: 0 }))
    let hand = (columns.length - 1) / 2
    let head = hand
    let frame = 0
    let last = 0
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.032, (time - last) / 1000) : 1 / 60
      last = time
      const { lag, from, stretch } = look.current
      const goal = from === "left" ? 0 : from === "center" ? (columns.length - 1) / 2 : hand
      head += (goal - head) * (1 - Math.exp(-dt * 6))
      const y = page.scrollTop
      let busy = Math.abs(goal - head) > 0.01
      const view = page.clientHeight
      columns.forEach((col, i) => {
        const s = state[i]
        const far = Math.abs(i - head) / Math.max(1, columns.length - 1)
        // Next to the hand the spring is stiff. Far away it is slow and swings a little.
        const k = 520 * Math.pow(0.02 + (1 - lag) * 0.26, far) + 14
        const c = 2 * Math.sqrt(k) * (1 - far * 0.32)
        for (let n = 0; n < 3; n++) {
          s.v += ((y - s.y) * k - s.v * c) * (dt / 3)
          s.y += s.v * (dt / 3)
        }
        // Never more than a third of the window, so no hole shows on a hard scroll.
        const off = Math.max(-view * 0.34, Math.min(view * 0.34, y - s.y))
        if (Math.abs(off - (y - s.y)) > 0.5) s.y = y - off
        const long = 1 + Math.min(0.14, (Math.abs(s.v) / 9000) * stretch)
        if (Math.abs(off) < 0.15 && Math.abs(s.v) < 1) {
          s.y = y
          s.v = 0
          col.style.transform = ""
        } else {
          busy = true
          col.style.transform = `translate3d(0, ${off.toFixed(2)}px, 0) scaleY(${long.toFixed(4)})`
          col.style.transformOrigin = `50% ${(y - (el.offsetTop || 0) + view / 2).toFixed(0)}px`
        }
      })
      if (busy) frame = requestAnimationFrame(paint)
      else last = 0
    }
    const wake = () => {
      if (!calm) frame ||= requestAnimationFrame(paint)
    }
    const point = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      hand = Math.max(0, Math.min(columns.length - 1, ((e.clientX - box.left) / box.width) * columns.length - 0.5))
    }
    target.addEventListener("scroll", wake, { passive: true })
    page.addEventListener("pointermove", point as EventListener)
    page.addEventListener("pointerdown", point as EventListener)
    return () => {
      cancelAnimationFrame(frame)
      target.removeEventListener("scroll", wake)
      page.removeEventListener("pointermove", point as EventListener)
      page.removeEventListener("pointerdown", point as EventListener)
      columns.forEach((c) => (c.style.transform = ""))
    }
  }, [count])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(() => setCount(Math.max(2, Math.round((el.clientWidth + gap) / (column + gap)))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [column, gap])

  return (
    <div ref={root} className={cn("flex w-full", className)} style={{ gap }}>
      {stacks.map((stack, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col will-change-transform" style={{ gap }}>
          {stack.list.map((photo) => (
            <button key={photo.id} type="button" onClick={() => onSelect?.(photo)} aria-label={photo.alt} className="group block w-full shrink-0 cursor-pointer last:grow overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring" style={{ aspectRatio: photo.ratio ?? 0.8 }}>
              <img src={photo.src} alt="" draggable={false} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
