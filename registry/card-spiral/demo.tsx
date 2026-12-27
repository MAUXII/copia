"use client"

import { useEffect, useRef } from "react"
import { CardSpiral, type CardSpiralProps } from "./card-spiral"

const cards = [
  ["blue-portrait", "Blue hour"], ["orange-dune", "Dune"], ["fern", "Fern"], ["red-silhouette", "Silhouette"], ["lake-braies", "Lake"], ["artistic-orchid", "Orchid"],
  ["kyoto", "Gates"], ["floating-cloud", "Cloud"], ["elegant-red-portrait", "Red veil"], ["two-palms", "Palms"], ["fuji", "Fuji"], ["northern-lights", "North"], ["surreal-face", "Painted"],
].map(([id, alt]) => ({ id, alt, src: `/demo/card-spiral/${id}.webp` }))

export default function CardSpiralDemo(props: Partial<CardSpiralProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current?.firstElementChild
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let left = 9
    let lap = 0
    const flick = setInterval(() => {
      if (left-- > 0) el.dispatchEvent(new WheelEvent("wheel", { deltaY: lap % 3 === 2 ? -110 : 62, cancelable: true }))
    }, 40)
    const start = setInterval(() => {
      lap++
      left = lap % 3 === 2 ? 12 : 9
    }, 1500)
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
      <CardSpiral cards={cards} {...props} className="absolute inset-0" />
    </div>
  )
}
