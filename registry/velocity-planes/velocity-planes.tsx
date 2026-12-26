"use client"

/* eslint-disable @next/next/no-img-element */
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type PlanePhoto = { id: string; src: string; alt: string }

export type VelocityPlanesProps = {
  /** At least eight. They come back without an end. */
  photos: PlanePhoto[]
  /** How much the row bends with the speed, 0 to 1. */
  bend?: number
  /** Turn of the photos, in degrees. */
  angle?: number
  /** Photos a second while nobody touches it. */
  drift?: number
  onSelect?: (photo: PlanePhoto) => void
  /** Over the photos, for example a title. */
  children?: ReactNode
  className?: string
}

const DEPTH = 1100

/** Photos stand behind each other in a long row. Scroll and they come at you, and the faster you go, the more the row bends. */
export function VelocityPlanes({ photos, bend = 0.6, angle = 32, drift = 0.22, onSelect, children, className }: VelocityPlanesProps) {
  const root = useRef<HTMLDivElement>(null)
  const look = useRef({ bend, angle, drift })
  const state = useRef({ at: 0, goal: 0, speed: 0, hold: null as null | { x: number; y: number; goal: number; moved: boolean }, over: -1, rest: 0 })
  useEffect(() => {
    look.current = { bend, angle, drift }
  }, [bend, angle, drift])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const cards = [...el.querySelectorAll<HTMLElement>("[data-plane]")]
    const lift = cards.map(() => 0)
    const n = cards.length
    let frame = 0
    let last = 0
    let bow = 0
    let seen = true
    const paint = (time: number) => {
      frame = requestAnimationFrame(paint)
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60
      last = time
      if (!seen) return
      const s = state.current
      const { bend, angle, drift } = look.current
      if (!s.hold && !calm && time > s.rest && s.over < 0) s.goal += drift * dt
      const before = s.at
      s.at = calm ? s.goal : s.at + (s.goal - s.at) * (1 - Math.exp(-dt * 7))
      s.speed = (s.at - before) / dt
      // The bend comes fast and swings back slowly.
      const want = Math.max(-1, Math.min(1, s.speed / 7)) * bend * (calm ? 0 : 1)
      bow += (want - bow) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(bow) ? 9 : 3.5)))
      const [W, H] = [el.clientWidth, el.clientHeight]
      const size = Math.min(W * 0.3, H * 0.4)
      cards.forEach((card, i) => {
        // 0 is the photo in front. One more leaves on the near side.
        const d = ((((i - s.at + 1.2) % n) + n) % n) - 1.2
        lift[i] += ((s.over === i ? 1 : 0) - lift[i]) * (1 - Math.exp(-dt * 12))
        // Past the front it leaves over the corner, bigger and bigger.
        const near = Math.max(0, -d)
        const z = 90 - d * 170
        const k = (DEPTH - z) / DEPTH
        // The place on the screen is what counts, so it is set there and turned back into space.
        const px = W * (-0.33 + 0.098 * d + 0.0035 * d * d * Math.min(1, 800 / W)) - bow * W * 0.012 * d * d - near * W * 0.3
        const py = H * (0.3 - 0.098 * d) + bow * H * 0.017 * d * d - lift[i] * size * 0.16 + near * H * 0.3
        card.style.transform = `translate(-50%,-50%) translate3d(${(px * k).toFixed(1)}px,${(py * k).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${(angle - bow * 26).toFixed(2)}deg) rotateX(${(bow * 24).toFixed(2)}deg) rotateZ(${(bow * -5).toFixed(2)}deg)`
        card.style.width = `${size.toFixed(1)}px`
        card.style.zIndex = String(100 - Math.round(d * 4))
        const fade = Math.max(0, Math.min(1, (d + 1.2) / 0.25)) * Math.max(0, Math.min(1, (n - 1.6 - d) / 1.2))
        card.style.opacity = fade.toFixed(3)
        card.style.pointerEvents = fade < 0.5 ? "none" : ""
        card.style.setProperty("--name", lift[i].toFixed(3))
      })
    }
    frame = requestAnimationFrame(paint)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const s = state.current
      s.goal += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) / 240
      s.rest = performance.now() + 900
    }
    el.addEventListener("wheel", wheel, { passive: false })
    const watch = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting))
    watch.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("wheel", wheel)
      watch.disconnect()
    }
  }, [photos])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = state.current
    if (!s.hold) return
    const by = e.clientY - s.hold.y - (e.clientX - s.hold.x)
    if (!s.hold.moved && Math.abs(by) > 6) {
      s.hold.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (s.hold.moved) s.goal = s.hold.goal + by / 90
  }
  const up = () => {
    const s = state.current
    if (s.hold?.moved) {
      s.goal += Math.max(-4, Math.min(4, s.speed * 0.35))
      s.rest = performance.now() + 1200
    }
    // The click comes after this, and it has to know.
    setTimeout(() => (s.hold = null))
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    state.current.goal = Math.round(state.current.goal) + by
    state.current.rest = performance.now() + 2500
  }
  return (
    <div
      ref={root}
      role="group"
      aria-label="Photos"
      tabIndex={0}
      onKeyDown={keys}
      onPointerDown={(e) => e.button === 0 && (state.current.hold = { x: e.clientX, y: e.clientY, goal: state.current.goal, moved: false })}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn("relative h-full w-full cursor-grab touch-none overflow-hidden bg-background text-foreground outline-none select-none [container-type:inline-size] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing", className)}
      style={{ perspective: DEPTH }}
    >
      {photos.map((photo, i) => (
        <button
          key={photo.id}
          type="button"
          data-plane
          tabIndex={-1}
          onPointerEnter={(e) => e.pointerType === "mouse" && (state.current.over = i)}
          onPointerLeave={() => state.current.over === i && (state.current.over = -1)}
          onClick={() => !state.current.hold?.moved && onSelect?.(photo)}
          className="absolute top-1/2 left-1/2 aspect-[4/5] cursor-[inherit] outline-none will-change-transform"
        >
          <img src={photo.src} alt={photo.alt} draggable={false} className="size-full rounded-[3px] object-cover" />
          <span aria-hidden className="absolute top-full left-0 mt-2 text-[13px] font-medium whitespace-nowrap opacity-(--name)">{photo.alt}</span>
        </button>
      ))}
      <div className="pointer-events-none absolute inset-0 z-200">{children}</div>
    </div>
  )
}
