"use client"

// Based on Lens by Magic UI (https://magicui.design/docs/components/lens), MIT, (c) Magic UI. See licenses/magicui.md.

import React, { useCallback, useMemo, useState } from "react"
import { AnimatePresence, motion, useMotionTemplate, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

/** How far an arrow key moves the lens, in px. Shift makes it 4 times as far. */
const KEY_STEP = 12

export interface LensPosition {
  /** Px from the left edge to the middle of the lens. */
  x: number
  /** Px from the top edge to the middle of the lens. */
  y: number
}

export interface LensProps {
  /** What the lens looks at: an image, a video or any element. It is drawn twice, the second time enlarged. */
  children: React.ReactNode
  /** How much the lens enlarges. 1 and below show no zoom. */
  zoomFactor?: number
  /** Diameter of the lens in px. */
  lensSize?: number
  /** Where a static lens sits. */
  position?: LensPosition
  /** Where the lens rests while nothing points at the content. Without it, the lens hides. */
  defaultPosition?: LensPosition
  /** Pins the lens to `position`. */
  isStatic?: boolean
  /** Seconds the lens takes to appear and to go. */
  duration?: number
  /** Thickness of a ring round the edge of the lens, in px. 0 leaves it out. */
  ringWidth?: number
  /** Colour of the ring. */
  ringColor?: string
  /** What a screen reader calls the area. */
  ariaLabel?: string
  /** Classes for the root element. */
  className?: string
}

export function Lens({
  children,
  zoomFactor = 1.3,
  lensSize = 170,
  isStatic = false,
  position = { x: 0, y: 0 },
  defaultPosition,
  duration = 0.1,
  ringWidth = 0,
  ringColor = "#ffffff",
  ariaLabel = "Zoom Area",
  className,
}: LensProps) {
  const zoom = Math.max(1, zoomFactor)
  const radius = Math.max(0, lensSize) / 2
  const reduceMotion = useReducedMotion()

  const [isHovering, setIsHovering] = useState(false)
  const [mousePosition, setMousePosition] = useState<LensPosition>(position)

  const currentPosition = useMemo(() => {
    if (isStatic) return position
    if (defaultPosition && !isHovering) return defaultPosition
    return mousePosition
  }, [isStatic, position, defaultPosition, isHovering, mousePosition])

  const handlePointer = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    // Rects are in screen px: undo any CSS scale around the lens.
    const scale = rect.width / el.offsetWidth || 1
    setMousePosition({
      x: (e.clientX - rect.left) / scale,
      y: (e.clientY - rect.top) / scale,
    })
    setIsHovering(true)
  }, [])

  const hide = useCallback(() => setIsHovering(false), [])

  // Tabbing in shows the lens in the middle; a click already has it in place.
  const handleFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (e.target !== el || isHovering || !el.matches(":focus-visible")) return
    setMousePosition(defaultPosition ?? { x: el.offsetWidth / 2, y: el.offsetHeight / 2 })
    setIsHovering(true)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") return hide()
    const el = e.currentTarget
    const dx = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0
    const dy = { ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0
    if (e.target !== el || !(dx || dy)) return
    e.preventDefault()
    const step = e.shiftKey ? KEY_STEP * 4 : KEY_STEP
    setMousePosition((from) => ({
      x: Math.min(el.offsetWidth, Math.max(0, from.x + dx * step)),
      y: Math.min(el.offsetHeight, Math.max(0, from.y + dy * step)),
    }))
    setIsHovering(true)
  }

  const maskImage = useMotionTemplate`radial-gradient(circle ${radius}px at ${currentPosition.x}px ${
    currentPosition.y
  }px, black calc(100% - 0.5px), transparent calc(100% + 0.5px))`

  const LensContent = useMemo(() => {
    const { x, y } = currentPosition

    return (
      <motion.div
        aria-hidden
        inert
        initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.58 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.8 }}
        transition={{ duration }}
        className="absolute inset-0 overflow-hidden"
        style={{
          maskImage,
          WebkitMaskImage: maskImage,
          transformOrigin: `${x}px ${y}px`,
          zIndex: 50,
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: `${x}px ${y}px`,
          }}
        >
          {children}
        </div>
        {ringWidth > 0 && (
          <div
            className="absolute rounded-full"
            style={{
              left: x - radius,
              top: y - radius,
              width: radius * 2,
              height: radius * 2,
              boxShadow: `inset 0 0 0 ${ringWidth}px ${ringColor}`,
            }}
          />
        )}
      </motion.div>
    )
  }, [currentPosition, maskImage, zoom, radius, children, duration, reduceMotion, ringWidth, ringColor])

  return (
    <div
      className={cn("relative z-20 overflow-hidden rounded-xl", !isStatic && "touch-pan-y", className)}
      {...(!isStatic && {
        onPointerEnter: handlePointer,
        onPointerDown: handlePointer,
        onPointerMove: handlePointer,
        onPointerLeave: hide,
        onPointerCancel: hide,
        onFocus: handleFocus,
        onBlur: hide,
        onKeyDown: handleKeyDown,
        tabIndex: 0,
      })}
      role="region"
      aria-label={ariaLabel}
    >
      {children}
      {isStatic || defaultPosition ? (
        LensContent
      ) : (
        <AnimatePresence mode="popLayout">
          {isHovering && LensContent}
        </AnimatePresence>
      )}
    </div>
  )
}
