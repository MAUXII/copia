"use client"

import { useEffect, useRef, useState } from "react"
import { animate } from "motion/react"
import { cn } from "@/lib/utils"
import { ImageComparison, ImageComparisonImage, ImageComparisonSlider, type ImageComparisonProps, type ImageComparisonSliderProps } from "./image-comparison"

type DemoProps = Pick<ImageComparisonProps, "orientation" | "enableHover"> & {
  sliderColor?: ImageComparisonSliderProps["color"]
  /** Follow the pointer with upstream's bouncy spring. */
  spring?: boolean
}

/** Sweeps between a flat photo and its graded version by itself, until you press, type or scroll. */
export default function Demo({ sliderColor, spring, orientation = "horizontal", enableHover }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(50)
  const vertical = orientation === "vertical"

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const sweep = animate(50, [50, 50, 14, 14, 86, 86, 50], {
      duration: 4.8,
      times: [0, 0.1, 0.32, 0.4, 0.74, 0.82, 1],
      ease: "easeInOut",
      repeat: Infinity,
      onUpdate: setValue,
    })
    const stop = (event: Event) => {
      if (event.isTrusted) sweep.stop()
    }
    // With hover on, moving the pointer already is the interaction.
    const events = enableHover ? ["pointermove", "pointerdown", "keydown", "wheel"] : ["pointerdown", "keydown", "wheel"]
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      sweep.stop()
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [enableHover])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <ImageComparison
        className="aspect-16/10 w-full max-w-[min(40rem,calc((100vh-3rem)*1.6))] rounded-lg border border-border"
        orientation={orientation}
        enableHover={enableHover}
        springOptions={spring ? { bounce: 0.3 } : undefined}
        value={value}
        onValueChange={setValue}
      >
        <ImageComparisonImage src="https://image.tmdb.org/t/p/original/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg" className="brightness-110 contrast-[0.62] saturate-[0.28]" alt="A man and his car in the desert, flat and ungraded" position="left" />
        <ImageComparisonImage src="https://image.tmdb.org/t/p/original/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg" alt="The same frame after colour grading" position="right" />
        <ImageComparisonSlider
          color={sliderColor}
          className={cn(
            "bg-(--comparison-slider)/50 backdrop-blur-xs transition-colors hover:bg-(--comparison-slider)/80",
            vertical ? "h-2" : "w-2"
          )}
        >
          <div
            className={cn(
              "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[4px] bg-(--comparison-slider)",
              vertical ? "h-6 w-8" : "h-8 w-6"
            )}
          />
        </ImageComparisonSlider>
      </ImageComparison>
    </div>
  )
}
