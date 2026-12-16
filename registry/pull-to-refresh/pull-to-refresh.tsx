"use client"

import { type ReactNode, type Ref, useEffect, useId, useImperativeHandle, useRef, useState } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, useVelocity } from "motion/react"
import { cn } from "@/lib/utils"

export type PullState = "idle" | "pulling" | "armed" | "refreshing"

export type PullToRefreshHandle = {
  /** Play a full pull (stretch, snap, spin) as if dragged, e.g. from a refresh button. */
  pull: () => void
}

export type PullToRefreshProps = {
  ref?: Ref<PullToRefreshHandle>
  children: ReactNode
  /** Runs on release past the threshold; the spinner stays until it settles. */
  onRefresh: () => Promise<unknown> | void
  /** Pixels of pull (after resistance) that trigger a refresh. */
  threshold?: number
  /** Colour of the handle, the drop and the spinner disc. Defaults to the text colour. */
  color?: string
  /** Colour of the spinner arc. Defaults to the page background. Set the content's background with `className` (e.g. `bg-muted`). */
  spinnerColor?: string
  /** Also pull with a trackpad or mouse wheel scrolled up. */
  wheel?: boolean
  /** Vibrate briefly when the pull arms, where supported. */
  haptics?: boolean
  onStateChange?: (state: PullState) => void
  className?: string
}

const HOLD = 64
const REST_Y = 5
const REST_S = 0.25
const RETURN = { type: "spring", stiffness: 260, damping: 18 } as const
const FADE = { type: "spring", stiffness: 400, damping: 26 } as const

// Half speed at first so the threshold is easy to reach, then real resistance.
const rubber = (d: number) => {
  d = Math.max(0, d)
  return d <= 180 ? d * 0.55 : 99 + 60 * (1 - 1 / (((d - 180) * 0.55) / 60 + 1))
}

/**
 * Drag the content down: it meets rubber resistance while a drop stretches out
 * of the handle (a goo filter keeps them fused). Past the threshold the drop
 * pops, snaps off and becomes the spinner; when the refresh settles the
 * content springs home.
 */
export function PullToRefresh({
  ref,
  children,
  onRefresh,
  threshold = 88,
  color,
  spinnerColor,
  wheel = true,
  haptics = true,
  onStateChange,
  className,
}: PullToRefreshProps) {
  const reduce = useReducedMotion()
  const goo = `goo-${useId().replace(/:/g, "")}`
  const [state, setState] = useState<PullState>("idle")
  const stateRef = useRef<PullState>("idle")
  const drag = useRef<{ id: number; y0: number; held: boolean } | null>(null)
  const wheelSum = useRef(0)
  const wheelTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const root = useRef<HTMLDivElement>(null)

  const y = useMotionValue(0)
  const loading = useMotionValue(0)
  const pop = useMotionValue(0)
  const dropY = useTransform(y, (v) => Math.max(REST_Y, v * 0.5))
  const dropV = useVelocity(dropY)
  const grow = useTransform([y, loading, pop], ([v, l, p]: number[]) => Math.max(REST_S + (1 - REST_S) * Math.min(1, v / threshold), l) + p)
  // The drop stretches along the pull while it moves fast.
  const stretch = useTransform(dropV, (v) => 1 + Math.min(Math.abs(v) / 1600, 0.35))
  const scaleX = useTransform([grow, stretch], ([g, s]: number[]) => g / s)
  const scaleY = useTransform([grow, stretch], ([g, s]: number[]) => g * s)
  const dropTop = useTransform(dropY, (v) => v - 16)
  const dropOpacity = useTransform(loading, (l) => 1 - Math.min(1, Math.max(0, l)))
  const spinScale = useTransform(loading, (l) => 0.6 + 0.4 * l)

  const go = (next: PullState) => {
    if (stateRef.current === next) return
    stateRef.current = next
    setState(next)
    onStateChange?.(next)
  }

  const springTo = (target: number) => animate(y, target, reduce ? { duration: 0 } : RETURN)

  const move = (pulled: number) => {
    const v = rubber(pulled)
    y.set(v)
    const over = v >= threshold
    if (over && stateRef.current !== "armed") {
      go("armed")
      if (!reduce) animate(pop, [0.3, 0], { duration: 0.35 })
      if (haptics) navigator.vibrate?.(8)
    } else if (!over && stateRef.current !== "pulling") go("pulling")
  }

  const refresh = async () => {
    go("refreshing")
    springTo(HOLD)
    animate(loading, 1, reduce ? { duration: 0 } : FADE)
    try {
      await onRefresh()
    } finally {
      animate(loading, 0, reduce ? { duration: 0 } : FADE)
      springTo(0)
      go("idle")
    }
  }

  const release = () => {
    if (stateRef.current === "armed") refresh()
    else if (stateRef.current === "pulling") {
      springTo(0)
      go("idle")
    }
  }

  useImperativeHandle(ref, () => ({
    pull: () => {
      if (stateRef.current !== "idle") return
      if (reduce) return void refresh()
      // Drag a virtual finger 0 -> 240 px, easing out, then let go.
      animate(0, 240, { duration: 0.75, ease: [0.33, 1, 0.68, 1], onUpdate: move, onComplete: release })
    },
  }))

  // Wheel and trackpad: scrolling up past the top pulls; a short pause releases.
  useEffect(() => {
    const el = root.current
    if (!el || !wheel) return
    const onWheel = (e: WheelEvent) => {
      const s = stateRef.current
      if (s === "refreshing" || e.deltaY >= 0) return
      if (s === "idle" && el.scrollTop > 0) return
      e.preventDefault()
      wheelSum.current = s === "idle" ? -e.deltaY : wheelSum.current - e.deltaY
      move(wheelSum.current)
      clearTimeout(wheelTimer.current)
      wheelTimer.current = setTimeout(() => {
        wheelSum.current = 0
        release()
      }, 160)
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      el.removeEventListener("wheel", onWheel)
      clearTimeout(wheelTimer.current)
    }
  })

  const fg = color ?? "var(--foreground)"

  return (
    <div
      ref={root}
      role="region"
      aria-label="Pull down to refresh"
      aria-busy={state === "refreshing" || undefined}
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "r" || e.key === "R" || e.key === "Enter") && stateRef.current === "idle") {
          e.preventDefault()
          refresh()
        }
      }}
      onPointerDown={(e) => {
        if (stateRef.current !== "idle" || (e.pointerType === "mouse" && e.button !== 0)) return
        drag.current = { id: e.pointerId, y0: e.clientY, held: false }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        // Capture only once it is a real pull, so clicks inside still land on their buttons.
        if (!d.held) {
          if (e.clientY - d.y0 < 4) return
          d.held = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }
        move(e.clientY - d.y0)
      }}
      onPointerUp={(e) => {
        const held = drag.current?.id === e.pointerId && drag.current.held
        drag.current = null
        if (held) release()
      }}
      onPointerCancel={() => {
        const held = drag.current?.held
        drag.current = null
        if (held) release()
      }}
      className={cn(
        "relative touch-none overflow-hidden bg-background outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
        state === "idle" ? "cursor-grab" : "cursor-grabbing",
        state === "refreshing" && "cursor-progress",
        className,
      )}
    >
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={goo} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g" />
          <feComposite in="SourceGraphic" in2="g" operator="atop" />
        </filter>
      </svg>

      {/* Handle and drop, fused by the goo filter. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[120px]" style={{ filter: `url(#${goo})` }}>
        <div className="absolute top-0.5 left-1/2 -ml-[22px] h-1.5 w-11 rounded-full" style={{ background: fg }} />
        <motion.div
          className="absolute top-0 left-1/2 -ml-4 size-8 rounded-full will-change-transform"
          style={{ background: fg, y: dropTop, scaleX, scaleY, opacity: dropOpacity }}
        />
      </div>

      {/* A clean disc sits on top while it spins; the goo drop fades under it. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 z-20 -ml-4 size-8 rounded-full p-1.5"
        style={{ background: fg, color: spinnerColor ?? "var(--background)", y: dropTop, scale: spinScale, opacity: loading }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className={cn("block size-full", state === "refreshing" && "animate-spin")}>
          <path d="M12 4a8 8 0 0 1 8 8" />
        </svg>
      </motion.div>

      <motion.div className="relative z-10 bg-inherit will-change-transform" style={{ y }}>
        {children}
      </motion.div>

      <span className="sr-only" aria-live="polite">
        {state === "armed" ? "Release to refresh" : state === "refreshing" ? "Refreshing" : ""}
      </span>
    </div>
  )
}
