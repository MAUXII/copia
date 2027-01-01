"use client"

import { useEffect, useRef } from "react"
import { ClipTrimmer, type ClipTrimmerHandle, type ClipTrimmerProps } from "./clip-trimmer"

/** The picker needs a colour to start from; left alone, the playhead keeps its light and dark pair. */
const PLAYHEAD = "#18181b"

/** Trims and plays by itself, until you press, scroll or type. */
export default function Demo({
  playheadColor,
  ...props
}: Pick<ClipTrimmerProps, "minLength" | "showRuler" | "showDuration" | "showReset" | "accentColor" | "gripColor" | "playheadColor">) {
  const root = useRef<HTMLDivElement>(null)
  const clip = useRef<ClipTrimmerHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    // [wait before, what to do]
    const steps: [number, (c: ClipTrimmerHandle) => void][] = [
      [400, (c) => c.trim("start", 5, 0.9)],
      [1000, (c) => c.play()],
      [800, (c) => c.trim("end", 7, 0.9)],
      [1000, (c) => c.play()],
      [800, (c) => c.trim("start", 2.4, 0.8)],
      [850, (c) => c.trim("end", 9, 0.8)],
      [900, (c) => c.play()],
      [500, () => {}],
    ]
    let i = 0
    const next = () => {
      const [ms, run] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        if (clip.current) run(clip.current)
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
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* A little smaller on very short screens, such as the preview recorder's. */}
      <div className="w-full max-w-[400px] [@media(max-height:400px)]:scale-[0.96]">
        <ClipTrimmer
          {...props}
          ref={clip}
          src="https://image.tmdb.org/t/p/w1280/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg"
          alt="A man and his car in a city of orange dust"
          playheadColor={playheadColor?.toLowerCase() === PLAYHEAD ? undefined : playheadColor}
        />
      </div>
    </div>
  )
}
