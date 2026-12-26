"use client"

import { useEffect, useRef, useState } from "react"
import { CascadingSlider, type CascadingSliderProps } from "./cascading-slider"

const slides = [
  { id: "orange-dune", title: "Before the heat", alt: "Dune" },
  { id: "lake-braies", title: "Water keeps the cold", alt: "Lake" },
  { id: "red-umbrella", title: "One red thing", alt: "Umbrella" },
  { id: "sea-of-clouds", title: "Over the clouds", alt: "Clouds" },
  { id: "coast-road", title: "The long way home", alt: "Road" },
  { id: "bright-door", title: "A door in the field", alt: "Door" },
].map((s) => ({ ...s, src: `/demo/cascading-slider/${s.id}.webp` }))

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
