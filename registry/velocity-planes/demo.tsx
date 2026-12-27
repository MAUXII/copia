"use client"

import { useEffect, useRef } from "react"
import { VelocityPlanes, type VelocityPlanesProps } from "./velocity-planes"

const photos = [
  ["elegant-red-portrait", "Red veil"], ["orange-dune", "Dune"], ["blue-portrait", "Blue hour"], ["kyoto", "Gates"], ["artistic-orchid", "Orchid"], ["red-silhouette", "Silhouette"],
  ["lake-braies", "Lake"], ["fiery-profile", "Fire"], ["two-palms", "Palms"], ["northern-lights", "North"], ["surreal-face", "Painted"], ["floating-cloud", "Cloud"],
].map(([id, alt]) => ({ id, alt, src: `/demo/velocity-planes/${id}.webp` }))

export default function VelocityPlanesDemo(props: Partial<VelocityPlanesProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current?.firstElementChild
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let way = 1
    let left = 0
    // A flick now and then shows the bend, until you scroll yourself.
    const flick = setInterval(() => {
      if (left-- > 0) el.dispatchEvent(new WheelEvent("wheel", { deltaY: 62 * way, cancelable: true }))
    }, 32)
    const start = setInterval(() => {
      left = 20
      way = -way
    }, 2300)
    left = 20
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      clearInterval(flick)
      clearInterval(start)
    }
    const events = ["wheel", "pointerdown", "keydown"]
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    return () => {
      clearInterval(flick)
      clearInterval(start)
      events.forEach((name) => el.removeEventListener(name, stop))
    }
  }, [])
  return (
    <div ref={root} className="relative min-h-0 flex-1">
      <VelocityPlanes photos={photos} {...props} className="absolute inset-0">
        <h2 className="p-[5cqw] text-[clamp(24px,5.4cqw,58px)] leading-[0.95] font-medium tracking-[-0.05em]">Twelve prints,<br />one long row</h2>
      </VelocityPlanes>
    </div>
  )
}
