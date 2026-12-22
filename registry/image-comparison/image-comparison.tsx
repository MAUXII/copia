"use client"
// Based on Image Comparison by Motion Primitives (https://motion-primitives.com/docs/image-comparison), MIT, (c) ibelick. See licenses/motion-primitives.md.

import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionStyle, type MotionValue, type SpringOptions } from "motion/react"
import { cn } from "@/lib/utils"

type Orientation = "horizontal" | "vertical"

const ImageComparisonContext = createContext<
  | {
      sliderPosition: number
      setSliderPosition: (pos: number) => void
      motionSliderPosition: MotionValue<number>
      orientation: Orientation
    }
  | undefined
>(undefined)

function useImageComparison() {
  const context = useContext(ImageComparisonContext)
  if (!context) throw new Error("ImageComparisonImage and ImageComparisonSlider must be inside ImageComparison")
  return context
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 100)

export type ImageComparisonProps = {
  /** Two `ImageComparisonImage`s and one `ImageComparisonSlider`. */
  children: ReactNode
  /** Classes for the frame. Give it a size, e.g. `aspect-16/10 w-full`. */
  className?: string
  /** Follow the pointer without pressing. */
  enableHover?: boolean
  /** Spring the divider follows the pointer with. Without it, the divider sticks to the pointer. */
  springOptions?: SpringOptions
  /** `"horizontal"` moves the divider left and right, `"vertical"` up and down. */
  orientation?: Orientation
  /** Divider position from 0 to 100, when you control it. */
  value?: number
  /** Starting position from 0 to 100, when you do not. */
  defaultValue?: number
  /** Called with the new position on every drag, hover or key press. */
  onValueChange?: (value: number) => void
}

const DEFAULT_SPRING_OPTIONS = {
  bounce: 0,
  duration: 0,
}

export function ImageComparison({
  children,
  className,
  enableHover,
  springOptions,
  orientation = "horizontal",
  value,
  defaultValue = 50,
  onValueChange,
}: ImageComparisonProps) {
  const dragging = useRef(false)
  const reduceMotion = useReducedMotion()
  const [innerPosition, setInnerPosition] = useState(() => clamp(defaultValue))
  const sliderPosition = value === undefined ? innerPosition : clamp(value)
  const motionValue = useMotionValue(sliderPosition)
  const motionSliderPosition = useSpring(motionValue, (!reduceMotion && springOptions) || DEFAULT_SPRING_OPTIONS)

  useEffect(() => {
    motionValue.set(sliderPosition)
  }, [motionValue, sliderPosition])

  const setSliderPosition = (next: number) => {
    const percentage = clamp(next)
    if (value === undefined) setInnerPosition(percentage)
    onValueChange?.(percentage)
  }

  const handleDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current && !enableHover) return
    // Held from the first move, so a fast drag can leave the frame and come back.
    if (dragging.current && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setSliderPosition(
      orientation === "vertical"
        ? ((event.clientY - rect.top) / rect.height) * 100
        : ((event.clientX - rect.left) / rect.width) * 100
    )
  }

  const endDrag = () => {
    dragging.current = false
  }

  return (
    <ImageComparisonContext.Provider value={{ sliderPosition, setSliderPosition, motionSliderPosition, orientation }}>
      <div
        className={cn(
          "relative select-none overflow-hidden",
          orientation === "vertical" ? "touch-pan-x" : "touch-pan-y",
          enableHover && (orientation === "vertical" ? "cursor-ns-resize" : "cursor-ew-resize"),
          className
        )}
        onPointerMove={handleDrag}
        onPointerDown={(event) => {
          if (!enableHover && event.isPrimary && event.button === 0) dragging.current = true
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        // Without capture yet, a press that slides off before its first move ends here.
        onPointerLeave={endDrag}
        onLostPointerCapture={endDrag}
      >
        {children}
      </div>
    </ImageComparisonContext.Provider>
  )
}

export type ImageComparisonImageProps = {
  /** Classes for the image. */
  className?: string
  /** Describes the image. */
  alt: string
  /** Image URL. */
  src: string
  /** Side of the divider this image shows on. In a vertical comparison, `"left"` is the top and `"right"` the bottom. */
  position: "left" | "right"
}

export function ImageComparisonImage({ className, alt, src, position }: ImageComparisonImageProps) {
  const { motionSliderPosition, orientation } = useImageComparison()
  const clipPath = useTransform(motionSliderPosition, (value) => {
    if (orientation === "vertical") return position === "left" ? `inset(0 0 ${100 - value}% 0)` : `inset(${value}% 0 0 0)`
    return position === "left" ? `inset(0 ${100 - value}% 0 0)` : `inset(0 0 0 ${value}%)`
  })

  return (
    <motion.img
      src={src}
      alt={alt}
      // A native image drag would swallow the pointer and freeze the divider.
      draggable={false}
      className={cn("absolute inset-0 h-full w-full object-cover", className)}
      style={{ clipPath }}
    />
  )
}

export type ImageComparisonSliderProps = {
  /** Classes for the line. Use `bg-(--comparison-slider)/50` to keep `color` with an opacity. */
  className?: string
  /** A grip or anything else to carry on the line. */
  children?: ReactNode
  /** Colour of the line, also available inside as `--comparison-slider`. */
  color?: string
  /** Name read by screen readers. */
  label?: string
}

export function ImageComparisonSlider({ className, children, color = "#ffffff", label = "Comparison position" }: ImageComparisonSliderProps) {
  const { motionSliderPosition, sliderPosition, setSliderPosition, orientation } = useImageComparison()
  const vertical = orientation === "vertical"
  const offset = useTransform(motionSliderPosition, (value) => `${value}%`)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const step = event.shiftKey ? 10 : 2
    // Down moves a vertical divider down, but lowers a horizontal one, like a native range.
    const targets: Record<string, number> = {
      ArrowLeft: sliderPosition - step,
      ArrowRight: sliderPosition + step,
      ArrowUp: sliderPosition + (vertical ? -step : step),
      ArrowDown: sliderPosition + (vertical ? step : -step),
      Home: 0,
      End: 100,
    }
    if (!(event.key in targets)) return
    event.preventDefault()
    setSliderPosition(targets[event.key])
  }

  return (
    <motion.div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(sliderPosition)}
      onKeyDown={onKeyDown}
      className={cn(
        "absolute bg-(--comparison-slider) outline-none focus-visible:ring-2 focus-visible:ring-ring",
        vertical ? "left-0 right-0 h-1 cursor-ns-resize" : "bottom-0 top-0 w-1 cursor-ew-resize",
        className
      )}
      style={{ ...({ "--comparison-slider": color } as MotionStyle), ...(vertical ? { top: offset } : { left: offset }) }}
    >
      {children}
    </motion.div>
  )
}
