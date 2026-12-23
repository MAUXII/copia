"use client"

// Based on Lens by Magic UI (https://magicui.design/docs/components/lens), MIT, (c) Magic UI. See licenses/magicui.md.

import { useEffect, useId, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react"
import { cn } from "@/lib/utils"

/** How far an arrow key moves the lens, in px. Shift makes it 4 times as far. */
const KEY_STEP = 12
/** The glass trails the pointer a little, then catches up without overshooting. */
const FOLLOW = { stiffness: 620, damping: 46, mass: 0.7 }
const APPEAR = { type: "spring", stiffness: 420, damping: 26 } as const
/** How much of the radius the curved edge takes. */
const BEZEL = 0.46
/** Index of refraction of the glass. */
const GLASS = 1.5

export interface LensPosition {
  /** Px from the left edge to the middle of the lens. */
  x: number
  /** Px from the top edge to the middle of the lens. */
  y: number
}

export interface LensProps {
  /** What the lens looks at: an image, a video or any element. It is drawn twice, the second time inside the glass. */
  children: ReactNode
  /** How much the middle of the lens enlarges. */
  zoomFactor?: number
  /** Diameter of the lens in px. */
  lensSize?: number
  /** How far the curved edge bends the picture, from 0 (flat glass) to 1. */
  refraction?: number
  /** How far the edge splits light into colours, from 0 to 1. */
  dispersion?: number
  /** Colour of the light on the rim. */
  lightColor?: string
  /** Where a static lens sits. */
  position?: LensPosition
  /** Where the lens rests while nothing points at the content. Without it, the lens hides. */
  defaultPosition?: LensPosition
  /** Pins the lens to `position`. */
  isStatic?: boolean
  /** What a screen reader calls the area. */
  ariaLabel?: string
  /** Classes for the root element. */
  className?: string
}

/**
 * How far light entering the glass at `t` (0 at the rim, 1 where it turns flat) lands from
 * where it went in, by Snell's law on a squircle edge. Scaled so the largest shift is 1.
 */
function bend(t: number) {
  const height = (at: number) => (1 - (1 - at) ** 4) ** 0.25
  const slope = (height(Math.min(1, t + 0.001)) - height(Math.max(0, t - 0.001))) / 0.002
  const incoming = Math.atan(slope)
  return Math.tan(incoming - Math.asin(Math.sin(incoming) / GLASS)) * height(t)
}

/** A displacement map of a round lens: red moves the picture sideways, green up and down. */
function drawMap(size: number) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) return ""
  const steps = Array.from({ length: 129 }, (_, i) => bend(Math.max(0.004, i / 128)))
  const peak = Math.max(...steps)
  const image = context.createImageData(size, size)
  const radius = size / 2
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = px + 0.5 - radius
      const dy = py + 0.5 - radius
      const distance = Math.hypot(dx, dy) || 1
      const t = Math.min(1, Math.max(0, (radius - distance) / (radius * BEZEL)))
      const shift = t < 1 ? steps[Math.round(t * 128)] / peak : 0
      const i = (py * size + px) * 4
      // The edge shows what lies nearer the middle, as a thick rim of glass does.
      image.data[i] = 127.5 - (dx / distance) * shift * 127.5
      image.data[i + 1] = 127.5 - (dy / distance) * shift * 127.5
      image.data[i + 2] = 128
      image.data[i + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

const CHANNELS = [
  { name: "red", matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", spread: 1 },
  { name: "green", matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", spread: 0 },
  { name: "blue", matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", spread: -1 },
]

/** A hairline of light round the glass, bright at the top left and bottom right. */
const rim = (color: string): CSSProperties => ({
  background: `conic-gradient(from 315deg, ${color}, color-mix(in srgb, ${color} 18%, transparent) 22%, color-mix(in srgb, ${color} 12%, transparent) 32%, color-mix(in srgb, ${color} 85%, transparent) 50%, color-mix(in srgb, ${color} 12%, transparent) 68%, color-mix(in srgb, ${color} 18%, transparent) 78%, ${color})`,
  mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
})

export function Lens({
  children,
  zoomFactor = 1.4,
  lensSize = 170,
  refraction = 0.6,
  dispersion = 0.2,
  lightColor = "#ffffff",
  isStatic = false,
  position = { x: 0, y: 0 },
  defaultPosition,
  ariaLabel = "Zoom area",
  className,
}: LensProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const root = useRef<HTMLDivElement>(null)
  const zoom = Math.max(1, zoomFactor)
  const size = Math.max(20, Math.round(lensSize))
  const radius = size / 2
  const reduceMotion = useReducedMotion()

  const [pointing, setPointing] = useState(false)
  const [pressed, setPressed] = useState(false)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [map, setMap] = useState("")

  const targetX = useMotionValue(position.x)
  const targetY = useMotionValue(position.y)
  const x = useSpring(targetX, FOLLOW)
  const y = useSpring(targetY, FOLLOW)
  const left = useTransform(x, (at) => at - radius)
  const top = useTransform(y, (at) => at - radius)
  const insideX = useTransform(x, (at) => radius - at * zoom)
  const insideY = useTransform(y, (at) => radius - at * zoom)
  // Moving fast draws the glass out along the way it goes, like a drop.
  const speedX = useVelocity(x)
  const speedY = useVelocity(y)
  const pull = (along: number, across: number) =>
    reduceMotion ? 1 : 1 + Math.min(0.12, Math.abs(along) / 9000) - Math.min(0.07, Math.abs(across) / 15000)
  const scaleX = useTransform([speedX, speedY], ([sx, sy]: number[]) => pull(sx, sy))
  const scaleY = useTransform([speedX, speedY], ([sx, sy]: number[]) => pull(sy, sx))

  const rest = isStatic ? position : pointing ? undefined : defaultPosition
  const restX = rest?.x
  const restY = rest?.y
  useEffect(() => {
    if (restX === undefined || restY === undefined) return
    targetX.set(restX)
    targetY.set(restY)
  }, [restX, restY, targetX, targetY])

  useEffect(() => setMap(drawMap(size)), [size])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => setBox({ width: el.offsetWidth, height: el.offsetHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const shown = isStatic || pointing || !!defaultPosition

  /** Moves the lens there; one that was hidden starts there instead of flying in. */
  const moveTo = (toX: number, toY: number) => {
    if (shown && !reduceMotion) {
      targetX.set(toX)
      targetY.set(toY)
    } else {
      targetX.jump(toX)
      targetY.jump(toY)
      x.jump(toX)
      y.jump(toY)
    }
    setPointing(true)
  }

  const handlePointer = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    // Rects are in screen px: undo any CSS scale around the lens.
    const scale = rect.width / el.offsetWidth || 1
    moveTo((e.clientX - rect.left) / scale, (e.clientY - rect.top) / scale)
  }

  const hide = () => {
    setPointing(false)
    setPressed(false)
  }

  // Tabbing in shows the lens in the middle; a click already has it in place.
  const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (e.target !== el || pointing || !el.matches(":focus-visible")) return
    moveTo(defaultPosition?.x ?? el.offsetWidth / 2, defaultPosition?.y ?? el.offsetHeight / 2)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") return hide()
    const el = e.currentTarget
    const dx = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0
    const dy = { ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0
    if (e.target !== el || !(dx || dy)) return
    e.preventDefault()
    const step = e.shiftKey ? KEY_STEP * 4 : KEY_STEP
    moveTo(
      Math.min(el.offsetWidth, Math.max(0, targetX.get() + dx * step)),
      Math.min(el.offsetHeight, Math.max(0, targetY.get() + dy * step)),
    )
  }

  const strength = Math.min(1, Math.max(0, refraction)) * size * 0.72
  const split = Math.min(1, Math.max(0, dispersion)) * 0.22

  return (
    <div
      ref={root}
      className={cn("relative z-20 overflow-hidden rounded-xl", !isStatic && "touch-pan-y", className)}
      {...(!isStatic && {
        onPointerEnter: handlePointer,
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          handlePointer(e)
          setPressed(true)
        },
        onPointerUp: () => setPressed(false),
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
      {map && strength > 0 && (
        <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
          <filter id={id} x="0" y="0" width={size} height={size} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width={size} height={size} preserveAspectRatio="none" result="map" />
            {CHANNELS.map(({ name, matrix, spread }) => [
              <feDisplacementMap
                key={`${name}-bend`}
                in="SourceGraphic"
                in2="map"
                scale={strength * (1 + spread * split)}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`${name}-bent`}
              />,
              <feColorMatrix key={name} in={`${name}-bent`} values={matrix} result={name} />,
            ])}
            <feBlend in="red" in2="green" mode="screen" result="warm" />
            <feBlend in="warm" in2="blue" mode="screen" />
          </filter>
        </svg>
      )}
      <AnimatePresence>
        {shown && box.width > 0 && (
          <motion.div
            aria-hidden
            inert
            className="pointer-events-none absolute top-0 left-0 z-50"
            style={{ x: left, y: top, width: size, height: size }}
          >
            <motion.div style={{ scaleX, scaleY }} className="size-full">
              <motion.div
                initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.4 }}
                animate={{ opacity: 1, scale: pressed && !reduceMotion ? 1.12 : 1 }}
                exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.6, transition: { duration: 0.16 } }}
                transition={APPEAR}
                className="relative size-full rounded-full"
                style={{ boxShadow: "0 1px 3px rgb(0 0 0 / 0.28), 0 14px 34px -6px rgb(0 0 0 / 0.5)" }}
              >
                <div className="absolute inset-0 overflow-hidden rounded-full">
                  <div className="absolute inset-0 overflow-hidden" style={{ filter: map && strength > 0 ? `url(#${id})` : undefined }}>
                    <motion.div
                      className="absolute top-0 left-0 origin-top-left"
                      style={{ x: insideX, y: insideY, scale: zoom, width: box.width, height: box.height }}
                    >
                      {children}
                    </motion.div>
                  </div>
                  {/* The rim is darker where it turns away and catches the light at two opposite corners. */}
                  <div className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 14px rgb(0 0 0 / 0.16), inset 0 -10px 22px -12px rgb(0 0 0 / 0.35)" }} />
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{ boxShadow: `inset 5px 6px 10px -7px ${lightColor}, inset -5px -6px 10px -7px ${lightColor}` }}
                  />
                  <div className="absolute inset-0 rounded-full p-[1.5px]" style={rim(lightColor)} />
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
