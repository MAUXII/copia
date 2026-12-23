"use client"

import { useEffect, useRef } from "react"
import { FlutedGallery, type FlutedGalleryProps } from "./fluted-gallery"

const IMAGES = [
  { src: "/demo/fluted-gallery/sea-of-clouds.webp", alt: "Sea of clouds" },
  { src: "/demo/fluted-gallery/desert-bloom.webp", alt: "Desert bloom" },
  { src: "/demo/fluted-gallery/lake-braies.webp", alt: "Green lake" },
  { src: "/demo/fluted-gallery/golden-lake.webp", alt: "Golden lake" },
]

/** Drags the glass half way and back, then lets go and turns a photo, until you take over. */
export default function Demo(props: Pick<FlutedGalleryProps, "ribWidth" | "dotColor" | "shadeColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const at = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id)
        fn()
      }, ms)
      timers.add(id)
    }
    const slide = () => el.querySelector("button")
    let x = 0
    const fire = (type: string, k: number) => {
      const b = slide()
      if (!b) return
      const r = b.getBoundingClientRect()
      x = r.left + r.width * k
      b.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99, clientX: x, clientY: r.top + r.height / 2 }))
    }
    const play = () => {
      at(0, () => fire("pointerdown", 0.8))
      for (let i = 1; i <= 50; i++) {
        const p = i / 50
        // Across, a little back to play with the glass, and on.
        at(i * 32, () => fire("pointermove", 0.8 - 0.5 * p - 0.14 * Math.sin(p * Math.PI * 2)))
      }
      at(1700, () => fire("pointerup", 0.3))
      at(3000, () => slide()?.click())
      at(4800, play)
    }
    at(700, play)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      timers.clear()
      if (e) fire("pointercancel", 0)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-4">
      <FlutedGallery {...props} images={IMAGES} label="Landscapes" interval={0} />
    </div>
  )
}
