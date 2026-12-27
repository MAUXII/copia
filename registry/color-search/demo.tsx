"use client"

import { useEffect, useRef, useState } from "react"
import { ColorSearch, type ColorSearchProps } from "./color-search"

const photos = Object.entries({
  "orange-dune": "A dune in orange light",
  "lake-braies": "A green lake between mountains",
  "red-umbrella": "A red umbrella on a beach",
  "northern-lights": "Northern lights over snow",
  "green-cow": "A cow in a green field",
  "two-palms": "Palm trees by the sea",
  kyoto: "Red gates in Kyoto",
  "artistic-orchid": "An orchid, close",
  "floating-cloud": "A cloud over a landscape",
  "night-desert": "A desert at night",
  "red-silhouette": "A silhouette on red",
  fuji: "Mount Fuji",
  "coast-road": "A road by the coast",
  "sea-of-clouds": "A sea of clouds",
  "bright-door": "A bright door in a field",
  "golden-lake": "A lake in golden light",
  "twilight-city": "A city at twilight",
  "coastal-ruins": "Ruins at sunset",
  mountains: "Mountains under clouds",
  "spiral-glow-abstract": "A spiral that glows",
  fern: "A fern, close",
  "elegant-red-portrait": "A portrait in red",
  "fiery-profile": "A profile in fire colours",
  "surreal-face": "A painted face",
  shibuya: "Shibuya at night",
  "minimalist-geometric-composition": "Simple shapes",
  "desert-bloom": "Flowers in the desert",
  "blue-portrait": "A portrait in blue",
}).map(([id, alt]) => ({ id, alt, src: `/demo/color-search/${id}.webp` }))

/** Hue, saturation and brightness that the demo travels between. */
const TOUR = [
  [28, 0.95, 0.91],
  [205, 0.85, 0.82],
  [352, 0.85, 0.8],
  [105, 0.7, 0.54],
]
const hex = ([h, s, v]: number[]) =>
  `#${[5, 3, 1].map((n) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0")
  }).join("")}`

export default function ColorSearchDemo(props: Partial<ColorSearchProps>) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState<string | null>(hex(TOUR[0]))
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string>()
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let step = 0
    let sent = false
    const run = (time: number) => {
      frame = requestAnimationFrame(run)
      start ||= time
      const t = time - start
      const from = TOUR[step]
      const to = TOUR[(step + 1) % TOUR.length]
      if (t < 1700) return
      if (t < 3100) {
        setOpen(true)
        const k = Math.max(0, Math.min(1, (t - 2050) / 800))
        const ease = k * k * (3 - 2 * k)
        setDraft(hex(from.map((n, i) => n + (to[i] - n) * ease)))
      } else if (!sent) {
        sent = true
        setValue(hex(to))
        setOpen(false)
        setDraft(undefined)
      } else if (t > 3300) {
        sent = false
        step = (step + 1) % TOUR.length
        start = time
      }
    }
    frame = requestAnimationFrame(run)
    const stop = () => {
      cancelAnimationFrame(frame)
      setDraft(undefined)
    }
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="grid flex-1 place-items-center p-5">
      <div className="h-[min(520px,calc(100svh-40px))] w-full max-w-[480px]">
        <ColorSearch photos={photos} {...props} value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} draft={draft} />
      </div>
    </div>
  )
}
