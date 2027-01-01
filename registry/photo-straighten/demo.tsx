"use client"

import { useEffect, useRef } from "react"
import { PhotoStraighten, type PhotoStraightenHandle, type PhotoStraightenProps } from "./photo-straighten"

/** The picker's starting colour. Leaving it untouched keeps the light and dark pair. */
const DEFAULT_LEVEL = "#009966"
const TILT = 4.2

/** Turns the ruler by itself, until you press, type or scroll. */
export default function Demo({ tilt = TILT, drawHorizon = true, levelColor, ...props }: Pick<PhotoStraightenProps, "tilt" | "aspectRatio" | "drawHorizon" | "levelColor">) {
  const root = useRef<HTMLDivElement>(null)
  const editor = useRef<PhotoStraightenHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    // [wait before, angle, seconds to get there]
    const steps: [number, number, number?][] = [
      [400, 9, 0.8],
      [900, -9, 1.1],
      [1200, -tilt],
      [1400, 0, 0.5],
    ]
    let i = 0
    const next = () => {
      const [ms, angle, seconds] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        editor.current?.turnTo(angle, seconds)
        next()
      }, ms)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [tilt])

  return (
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden p-6">
      {/* Shrinks on very short screens, such as the preview recorder's. */}
      <div className="h-[360px] w-full max-w-[340px] [@media(max-height:400px)]:h-[277px] [@media(max-height:400px)]:w-[262px]">
        <div className="w-full origin-top-left [@media(max-height:400px)]:w-[340px] [@media(max-height:400px)]:scale-[0.77]">
          <PhotoStraighten
            {...props}
            ref={editor}
            src="https://image.tmdb.org/t/p/original/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg"
            alt="A figure before a white sky at the edge of the sea"
            tilt={tilt}
            drawHorizon={drawHorizon}
            levelColor={levelColor?.toLowerCase() === DEFAULT_LEVEL ? undefined : levelColor}
          />
        </div>
      </div>
    </div>
  )
}
