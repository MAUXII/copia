"use client"

// Rebuilt from the confidential folder by Adi (https://x.com/AdityaSur11/status/2113095498575810588).
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type ConfidentialFolderProps = {
  /** What is printed on the page. Only reachable while the page is out. */
  children: ReactNode
  /** Printed on the cover, bottom left. */
  title?: string
  subtitle?: string
  /** Written up the edge of the page that peeks out. */
  tab?: string
  /** Drawn in the top left corner of the cover. */
  mark?: ReactNode
  /** Width of the folder in px. The height follows. */
  width?: number
  coverColor?: string
  /** Text and mark on the cover. */
  coverText?: string
  paperColor?: string
  paperText?: string
  onOpenChange?: (open: boolean) => void
  className?: string
}

const RATIO = 1.26
const OPEN = -35 // degrees the cover swings when you point at it
const LEAN = -7 // degrees the page rests at once it is out

// The page follows one playhead: 0 tucked in, 1 pulled clear of the folder, 2 turned over in front.
const TRIP = 0.95 // seconds

const Mark = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="size-full">
    {[0, 60, 120, 180, 240, 300].map((turn) => (
      <path key={turn} transform={`rotate(${turn} 12 12)`} d="M12 11.2C10.3 8.6 10 4.6 10.9 1.2h2.2C14 4.6 13.7 8.6 12 11.2z" />
    ))}
  </svg>
)

/**
 * A folder that opens a crack when you point at it. Press it and the page slides out, turns over in
 * front of the cover and shows what you were not meant to read. You can also pull the page by hand.
 */
export function ConfidentialFolder({
  children,
  title = "Confidential files",
  subtitle = "Internal use only",
  tab = "Do not open",
  mark = <Mark />,
  width = 190,
  coverColor = "#2f5ed3",
  coverText = "#ffffff",
  paperColor = "#ffffff",
  paperText = "#27272a",
  onOpenChange,
  className,
}: ConfidentialFolderProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const [out, setOut] = useState(false)
  const height = Math.round(width * RATIO)

  const trip = useMotionValue(0)
  const cover = useSpring(0, reduce ? { duration: 0 } : { stiffness: 210, damping: 22 })
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  const flight = useRef<{ stop: () => void } | null>(null)
  const state = useRef({ near: false, out: false })

  // The cover stays ajar while the page is still between the two boards, and shuts once it is clear.
  const settleCover = () => {
    const s = state.current
    const t = trip.get()
    const between = t > 0.02 && t < 0.9
    cover.set(between || (t <= 0.02 && s.near && !s.out) || (s.out && t < 0.9) || drag.current ? 1 : 0)
  }
  useMotionValueEvent(trip, "change", settleCover)
  useEffect(() => () => flight.current?.stop(), [])

  const peek = (on: boolean) => {
    state.current.near = on
    settleCover()
  }
  const go = (next: boolean) => {
    if (next !== state.current.out) onOpenChange?.(next)
    state.current.out = next
    setOut(next)
    flight.current?.stop()
    if (reduce) {
      trip.set(next ? 2 : 0)
      settleCover()
      return
    }
    const left = Math.abs((next ? 2 : 0) - trip.get()) / 2
    // Out: a quick pull, then the turn settles. In: the same film backwards.
    flight.current = animate(trip, next ? 2 : 0, { duration: Math.max(0.3, TRIP * left), ease: [0.45, 0.05, 0.25, 1], onComplete: settleCover })
    settleCover()
  }

  const peekX = useTransform(cover, [0, 1], [0, width * 0.1])
  const peekTurn = useTransform(cover, [0, 1], [0, 5])
  const x = useTransform(() => {
    const t = trip.get()
    const clear = width * 1.02
    if (t <= 1) return peekX.get() + (clear - peekX.get()) * t
    return clear * (2 - t) ** 1.7
  })
  // It turns well in front of the cover, so half of it never cuts through, then lands on it.
  const z = useTransform(trip, [0, 0.9, 1.3, 1.65, 2], [1, 10, width * 0.5, width * 0.4, 12])
  const flip = useTransform(trip, [0, 0.9, 1.92, 2], [0, 0, -177, -180])
  const lean = useTransform(() => {
    const t = trip.get()
    return t <= 1 ? peekTurn.get() * (1 - t * 0.7) : 1.5 + (LEAN - 1.5) * (t - 1)
  })
  const shade = useTransform(trip, [0, 0.4, 1.5, 2], [0.1, 0.22, 0.3, 0.26])
  const paperShadow = useTransform(shade, (a) => `0 ${width * 0.03}px ${width * 0.09}px rgb(0 0 0 / ${a})`)
  const swing = useTransform(cover, [0, 1], [0, OPEN])
  const sheen = useTransform(cover, [0, 1], [0, 0.16])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || state.current.out) return
    flight.current?.stop()
    drag.current = { x: e.clientX, from: trip.get(), moved: false }
  }
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const d = drag.current
      if (!d) return
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) < 5) return
      d.moved = true
      const p = d.from + dx / (width * 0.9)
      // Past the edge the page only gives a little.
      trip.set(Math.max(0, p > 1 ? 1 + (1 - Math.exp(-(p - 1) * 1.5)) * 0.1 : p))
    }
    const up = (e: globalThis.PointerEvent) => {
      const d = drag.current
      drag.current = null
      if (!d?.moved) return
      go(e.type === "pointerup" && trip.get() > 0.4)
      // The click that ends a pull must not press the folder.
      const eat = (c: MouseEvent) => {
        c.stopPropagation()
        c.preventDefault()
      }
      addEventListener("click", eat, { capture: true, once: true })
      setTimeout(() => removeEventListener("click", eat, true), 0)
    }
    addEventListener("pointermove", move)
    addEventListener("pointerup", up)
    addEventListener("pointercancel", up)
    return () => {
      removeEventListener("pointermove", move)
      removeEventListener("pointerup", up)
      removeEventListener("pointercancel", up)
    }
  })

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !state.current.out) return
    e.stopPropagation()
    go(false)
    root.current?.querySelector("button")?.focus()
  }

  const face = "absolute inset-0 rounded-[calc(var(--w)*.055)] [backface-visibility:hidden]"
  return (
    <div
      ref={root}
      onPointerEnter={() => peek(true)}
      onPointerLeave={() => peek(false)}
      onPointerDown={down}
      onKeyDown={onKeyDown}
      className={cn("relative touch-pan-y select-none", className)}
      style={
        {
          width,
          height,
          "--w": `${width}px`,
          "--cover": coverColor,
          perspective: width * 3.4,
        } as CSSProperties
      }
    >
      <div className="absolute inset-0 [transform-style:preserve-3d]">
        {/* Back board */}
        <div className={cn(face, "bg-[color-mix(in_oklab,var(--cover),#000_22%)] shadow-[0_calc(var(--w)*.05)_calc(var(--w)*.14)_rgb(0_0_0/.16)]")} />

        {/* The page. Its blank back faces you until it turns over. */}
        <motion.div
          onClick={(e) => {
            if (!(e.target as Element).closest("a,button,input,select,textarea")) go(!state.current.out)
          }}
          className="absolute inset-x-[4%] inset-y-[5%] cursor-pointer [transform-style:preserve-3d] will-change-transform"
          style={{ x, z, rotateZ: lean, color: paperText }}
        >
          <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateY: flip }}>
            <motion.div className={face} style={{ background: paperColor, boxShadow: paperShadow }}>
              <span
                aria-hidden
                className="absolute top-[13%] right-[5%] font-mono text-[calc(var(--w)*.043)] leading-none tracking-[.06em] uppercase [writing-mode:vertical-rl]"
              >
                {tab}
              </span>
            </motion.div>
            <motion.div
              id={id}
              inert={!out}
              className={cn(face, "overflow-hidden p-[calc(var(--w)*.085)] text-[calc(var(--w)*.052)] leading-[1.35] [transform:rotateY(180deg)]")}
              style={{ background: paperColor, boxShadow: paperShadow }}
            >
              {children}
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Cover, hinged on the left */}
        <motion.div className="absolute inset-0 origin-left [transform-style:preserve-3d] will-change-transform" style={{ rotateY: swing, z: 3 }}>
          <button
            type="button"
            aria-expanded={out}
            aria-controls={id}
            aria-label={`${title}. ${out ? "Put the page back" : "Take the page out"}`}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && peek(true)}
            onBlur={() => peek(false)}
            onClick={() => go(!state.current.out)}
            className={cn(
              face,
              "size-full cursor-pointer overflow-hidden text-left outline-offset-4 outline-ring focus-visible:outline-2",
              "bg-[linear-gradient(170deg,color-mix(in_oklab,var(--cover),#fff_5%),color-mix(in_oklab,var(--cover),#000_16%))]",
              "shadow-[inset_0_1px_0_rgb(255_255_255/.22),inset_1px_0_0_rgb(255_255_255/.1),inset_0_-1px_0_rgb(0_0_0/.16)]",
            )}
            style={{ color: coverText }}
          >
            <span aria-hidden className="absolute top-[7%] left-[7%] size-[calc(var(--w)*.115)]">
              {mark}
            </span>
            <span className="absolute bottom-[8%] left-[7%]">
              <span className="block font-mono text-[calc(var(--w)*.054)] leading-tight tracking-[.02em] uppercase">{title}</span>
              <span className="mt-[calc(var(--w)*.022)] block text-[calc(var(--w)*.044)] leading-tight opacity-70">{subtitle}</span>
            </span>
            {/* Fold by the hinge, and the light it loses as it swings */}
            <span aria-hidden className="absolute inset-y-0 left-0 w-[5%] bg-[linear-gradient(90deg,rgb(0_0_0/.14),transparent)]" />
            <motion.span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,transparent_30%,rgb(0_0_0/.55))]" style={{ opacity: sheen }} />
          </button>
        </motion.div>
      </div>
    </div>
  )
}
