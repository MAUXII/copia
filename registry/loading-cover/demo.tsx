"use client"

import { useEffect, useRef, useState } from "react"
import { LoadingCover, type LoadingCoverProps } from "./loading-cover"

const photos = [
  { src: "https://image.tmdb.org/t/p/w1280/kCEXA22ASuq7Y29jnngyaisyA0X.jpg", alt: "A red suit in a white corridor" },
  { src: "https://image.tmdb.org/t/p/w1280/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg", alt: "A green dress by the sea" },
  { src: "https://image.tmdb.org/t/p/w1280/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg", alt: "A figure on an orange dune" },
  { src: "https://image.tmdb.org/t/p/w1280/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg", alt: "A column of light over a farm" },
  { src: "https://image.tmdb.org/t/p/original/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg", alt: "A couple above a city at night" },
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
