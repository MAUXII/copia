"use client"

import { useEffect, useState } from "react"
import { InvertedPerspectiveCarousel, type InvertedPerspectiveCarouselProps } from "./inverted-perspective-carousel"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  gargantua: "/tPy2KCum5rJjoDxJlp0hpT3MB2N.jpg",
  ember: "/xhuGwXvm5o2G9ms9YxP23NXjbl7.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  stargate: "/yot8byrkI5ZEvQuShZJU1je29G.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  tokyo: "/45He7gApNQyDbqCDjxew9BnHzjf.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const image = (file: string, alt: string) => ({ src: still(file), alt })

const IMAGES = [
  image("pink", "A woman in a pink jumper"),
  image("gargantua", "A black hole"),
  image("corridor", "A red suit in a white corridor"),
  image("joi", "A giant with blue hair"),
  image("stargate", "A burst of pink light"),
  image("tokyo", "Two people at a bar at night"),
  image("boat", "A figure before a white sky"),
  image("flowers", "A dress made of flowers"),
  image("ember", "A dress on fire at night"),
]

type DemoProps = Pick<InvertedPerspectiveCarouselProps, "rotate" | "depth" | "spaceBetween" | "autoplay" | "slideShadows" | "reflection">

/** Customizer values flow into the carousel. */
export default function Demo({ autoplay = 1800, ...props }: DemoProps) {
  // Slides scale with the space, so a narrow preview still shows the side slides turning.
  const [size, setSize] = useState(300)
  useEffect(() => {
    const fit = () => setSize(Math.round(Math.max(150, Math.min(300, window.innerWidth * 0.3, window.innerHeight * 0.5))))
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])
  return (
    <div className="grid flex-1 place-items-center overflow-hidden px-5 py-10">
      {/* The recorder's cursor sits over it, so the demo keeps playing on hover. */}
      <InvertedPerspectiveCarousel images={IMAGES} size={size} autoplay={autoplay} pauseOnHover={false} className="max-w-4xl" {...props} />
    </div>
  )
}
