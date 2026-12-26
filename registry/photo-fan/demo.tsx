"use client"

import { useEffect, useRef } from "react"
import { PhotoFan, type PhotoFanProps } from "./photo-fan"

const photos = [
  ["elegant-red-portrait", "Portrait in red"], ["artistic-orchid", "Orchid"], ["kyoto", "Red gates"], ["blue-portrait", "Portrait in blue"], ["orange-dune", "Dune"], ["surreal-face", "Painted face"],
  ["northern-lights", "Northern lights"], ["fiery-profile", "Profile in fire colours"], ["two-palms", "Palm trees"], ["red-silhouette", "Silhouette"], ["fern", "Fern"], ["red-umbrella", "Red umbrella"],
].map(([id, alt]) => ({ src: `/demo/photo-fan/${id}.webp`, alt }))

export default function PhotoFanDemo(props: Partial<PhotoFanProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const stage = el?.firstElementChild
    if (!el || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let state = 0
    // A hand of its own: takes the photo by the corner and pulls it out.
    const send = (type: string, x: number, y: number) => {
      const box = stage.getBoundingClientRect()
      const m = Math.min(box.width / 4.9, box.height / 3.25)
      stage.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: box.left + box.width / 2 + x * m, clientY: box.top + box.height / 2 + y * m }))
    }
    const run = (now: number) => {
      start ||= now
      const t = (now - start - 1300) / 720
      if (t >= 0 && state === 0) {
        state = 1
        send("pointerdown", 0.75, 0.35)
      } else if (state === 1 && t < 1) {
        const k = t * t
        send("pointermove", 0.75 + k * 1.15, 0.35 + k * 0.75)
      } else if (state === 1) {
        state = 0
        send("pointerup", 1.9, 1.1)
        start = now - 650
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = (e: Event) => e.isTrusted && cancelAnimationFrame(frame)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="relative grid min-h-0 flex-1 place-items-stretch">
      <PhotoFan photos={photos} {...props} className="absolute inset-0" />
    </div>
  )
}
