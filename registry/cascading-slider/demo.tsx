"use client"

import { useEffect, useRef, useState } from "react"
import { CascadingSlider, type CascadingSliderProps } from "./cascading-slider"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  ice: "/2ssWTSVklAEc98frZUQhgtGHx7s.jpg",
  launch: "/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const slides = [
  { id: "ridge", title: "Before the heat", alt: "A figure on an orange dune" },
  { id: "ice", title: "Water keeps the cold", alt: "Astronauts on a glacier" },
  { id: "corridor", title: "One red thing", alt: "A red space suit in a white corridor" },
  { id: "dusk", title: "Over the city", alt: "City lights at dusk" },
  { id: "tunnel", title: "The long way home", alt: "A motorbike in a green tunnel" },
  { id: "launch", title: "A light in the field", alt: "A column of light over a farm" },
].map((s) => ({ ...s, src: still(s.id) }))

export default function CascadingSliderDemo(props: Partial<CascadingSliderProps>) {
  const [at, setAt] = useState(0)
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => !hands.current && setAt((n) => (n + 1) % slides.length), 1350)
    return () => clearInterval(timer)
  }, [])
  return (
    <div onPointerDownCapture={() => (hands.current = true)} onKeyDownCapture={() => (hands.current = true)} className="grid flex-1 place-items-center p-6">
      <CascadingSlider slides={slides} {...props} value={at} onValueChange={setAt} className="max-w-[760px]" />
    </div>
  )
}
