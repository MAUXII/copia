"use client"

import { useEffect, useRef } from "react"
import { PhotoDrum, type PhotoDrumProps } from "./photo-drum"

const photos = [
  ["lake-braies", "Lake"], ["elegant-red-portrait", "Red veil"], ["orange-dune", "Dune"], ["blue-portrait", "Blue hour"], ["kyoto", "Gates"],
  ["artistic-orchid", "Orchid"], ["red-umbrella", "Umbrella"], ["northern-lights", "North"], ["two-palms", "Palms"],
].map(([id, alt]) => ({ alt, src: `/demo/photo-drum/${id}.webp` }))

export default function PhotoDrumDemo(props: Partial<PhotoDrumProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const stage = el?.firstElementChild
    if (!el || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    // Arrow keys of its own, until you take over.
    const timer = setInterval(() => stage.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: step++ % 4 === 3 ? "ArrowLeft" : "ArrowRight" })), 1150)
    const stop = (e: Event) => e.isTrusted && clearInterval(timer)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      clearInterval(timer)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="relative min-h-0 flex-1">
      <PhotoDrum photos={photos} {...props} className="absolute inset-0" />
    </div>
  )
}
