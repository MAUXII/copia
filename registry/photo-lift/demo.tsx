"use client"

import { useEffect, useRef, useState } from "react"
import { PhotoLift, type PhotoLiftProps } from "./photo-lift"

const photos = [
  ["red-umbrella", "Red umbrella"], ["kyoto", "Red gates"], ["orange-dune", "Dune"], ["blue-portrait", "Portrait in blue"],
  ["lake-braies", "Green lake"], ["red-silhouette", "Silhouette"], ["two-palms", "Palm trees"], ["artistic-orchid", "Orchid"],
  ["northern-lights", "Northern lights"], ["floating-cloud", "Cloud"], ["fern", "Fern"], ["coast-road", "Coast road"],
].map(([id, alt]) => ({ id, alt, src: `/demo/photo-lift/${id}.webp` }))
const TOUR = ["red-silhouette", null, "orange-dune", null, "floating-cloud", null, "artistic-orchid", null]

export default function PhotoLiftDemo(props: Partial<PhotoLiftProps>) {
  const [front, setFront] = useState<string | null>(null)
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer: ReturnType<typeof setTimeout>
    let step = 0
    const next = () => {
      if (hands.current) return
      const id = TOUR[step++ % TOUR.length]
      setFront(id)
      timer = setTimeout(next, id ? 1200 : 480)
    }
    timer = setTimeout(next, 700)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div onPointerDownCapture={() => (hands.current = true)} onKeyDownCapture={() => (hands.current = true)} className="grid flex-1 place-items-center p-6">
      <div className="w-full max-w-[min(480px,calc((100svh-48px)*1.06))]">
        <PhotoLift photos={photos} {...props} value={front} onValueChange={setFront} />
      </div>
    </div>
  )
}
