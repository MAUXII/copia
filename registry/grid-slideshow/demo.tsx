"use client"

import { useEffect, useRef, useState } from "react"
import { GridSlideshow, type GridSlideshowProps } from "./grid-slideshow"

const items = [
  ["orange-dune", "Dunes", "One hour before the heat. The sand still holds the cold of the night."],
  ["kyoto", "Kyoto", "Ten thousand gates, and nobody there at six in the morning."],
  ["lake-braies", "Braies", "The boats go out when the fog has gone."],
  ["northern-lights", "North", "Ten past one, minus eighteen degrees."],
  ["red-umbrella", "Beach", "The last umbrella of the season."],
  ["sea-of-clouds", "Clouds", "Up at five for eleven minutes of this."],
  ["coast-road", "Coast", "The long way home, on purpose."],
  ["bright-door", "Door", "A light in a field that nobody could explain."],
  ["fuji", "Fuji", "From the train, seat on the right."],
  ["two-palms", "Palms", "The wall behind them is the good part."],
  ["night-desert", "Night", "Flowers that only open after ten."],
  ["floating-cloud", "Island", "It moved on before lunch."],
].map(([id, title, text]) => ({ id, title, text, alt: title, src: `/demo/grid-slideshow/${id}.webp` }))
const TOUR = ["kyoto", "lake-braies", "northern-lights", null, "coast-road", "bright-door", null]

export default function GridSlideshowDemo(props: Partial<GridSlideshowProps>) {
  const [id, setId] = useState<string | null>(null)
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      if (hands.current) return
      const to = TOUR[step++ % TOUR.length]
      setId(to)
      timer = setTimeout(next, to ? 1550 : 1900)
    }
    timer = setTimeout(next, 900)
    return () => clearTimeout(timer)
  }, [])
  const stop = () => void (hands.current = true)
  return (
    <div onPointerDownCapture={stop} onKeyDownCapture={stop} onWheelCapture={stop} className="relative min-h-0 flex-1">
      <div className="absolute inset-0"><GridSlideshow items={items} title="Twelve mornings" {...props} value={id} onValueChange={setId} /></div>
    </div>
  )
}
