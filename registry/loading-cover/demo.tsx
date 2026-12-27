"use client"

import { useEffect, useRef, useState } from "react"
import { LoadingCover, type LoadingCoverProps } from "./loading-cover"

const photos = [
  { src: "/demo/loading-cover/red-umbrella.webp", alt: "A red umbrella on a beach" },
  { src: "/demo/loading-cover/lake-braies.webp", alt: "A green lake between mountains" },
  { src: "/demo/loading-cover/orange-dune.webp", alt: "A dune in orange light" },
  { src: "/demo/loading-cover/northern-lights.webp", alt: "Northern lights over snow" },
  { src: "/demo/loading-cover/night-desert.webp", alt: "A desert at night" },
]

export default function LoadingCoverDemo(props: Partial<LoadingCoverProps>) {
  const [run, setRun] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    // The demo starts again until you touch it.
    <div onPointerDownCapture={() => (clearTimeout(timer.current), (timer.current = undefined))} className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <LoadingCover key={run} photos={photos} title="Far from the noise" {...props} onReady={() => run < 3 && (timer.current = setTimeout(() => setRun((n) => n + 1), 3200))} />
      </div>
    </div>
  )
}
