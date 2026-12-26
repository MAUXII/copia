"use client"

import { useEffect, useState } from "react"
import { GlobeGallery, type GlobeGalleryProps } from "./globe-gallery"

/** Free photos from Lummi (lummi.ai); authors in meta.json → assets. */
const images = [
  ["dune-walker", "Person walking on a dune"],
  ["red-umbrella", "Red umbrella"],
  ["palms", "Palm trees"],
  ["cloud", "Cloud in a clear sky"],
  ["red-bench", "Red bench"],
  ["chrome-drops", "Chrome drops"],
  ["dune-flowers", "Flowers on a dune"],
  ["white-corner", "White building corner"],
  ["red-hair", "Portrait with red hair"],
  ["violet-dancer", "Dancer in violet light"],
  ["line-face", "Face drawn with lines"],
  ["torii", "Torii gate"],
  ["red-portrait", "Portrait in red light"],
  ["orchid", "Orchid"],
  ["turtleneck", "Portrait in a turtleneck"],
  ["fuji", "Mount Fuji"],
].map(([file, alt]) => ({ src: `/demo/globe-gallery/${file}.webp`, alt }))

/** Photos the demo brings out by itself until someone takes over. */
const SHOW = [3, 11, 6, 0]

export default function Demo(props: Pick<GlobeGalleryProps, "rows" | "gap" | "radius" | "speed" | "fade">) {
  const [selected, setSelected] = useState<number | null>(null)
  const [auto, setAuto] = useState(true)

  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = setTimeout(function next() {
      setSelected(step % 2 ? null : SHOW[(step / 2) % SHOW.length])
      timer = setTimeout(next, step++ % 2 ? 1500 : 1700)
    }, 2500)
    return () => clearTimeout(timer)
  }, [auto])

  return (
    <div className="relative min-h-svh flex-1" onPointerDownCapture={() => setAuto(false)} onKeyDownCapture={() => setAuto(false)}>
      <GlobeGallery {...props} images={images} selected={selected} onSelect={setSelected} className="absolute inset-0" />
    </div>
  )
}
