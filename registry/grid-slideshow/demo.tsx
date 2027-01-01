"use client"

import { useEffect, useRef, useState } from "react"
import { GridSlideshow, type GridSlideshowProps } from "./grid-slideshow"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  ice: "/2ssWTSVklAEc98frZUQhgtGHx7s.jpg",
  launch: "/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  beach: "/9XdfaXHL22kE7XjCxEiqqdp8kmF.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  vegas: "/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg",
  stairs: "/7GF2CRqOcdOegmvEXjC9KTOAZPh.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const items = [
  ["ridge", "Dunes", "One hour before the heat. The sand still holds the cold of the night."],
  ["tunnel", "Tunnel", "Four in the morning, and one other person on the road."],
  ["coast", "Coast", "The sea was loud enough to end the talk."],
  ["launch", "Field", "Ten past one, and the night turned white."],
  ["beach", "Beach", "The last three people of the season."],
  ["dusk", "Dusk", "Up on the roof for eleven minutes of this."],
  ["rails", "Rails", "The long way home, on purpose."],
  ["stairs", "Stairs", "A light that nobody could explain."],
  ["hills", "Hills", "From the last bus, seat on the right."],
  ["leaves", "Leaves", "Lie down first. Then look up."],
  ["vegas", "Dust", "The city is still in there somewhere."],
  ["ice", "Ice", "It moved on before lunch."],
].map(([id, title, text]) => ({ id, title, text, alt: title, src: still(id) }))
const TOUR = ["tunnel", "coast", "launch", null, "rails", "stairs", null]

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
