"use client"

import { SpineAccordion, type SpineAccordionProps } from "./spine-accordion"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const photo = (file: string) => still(file)

const ITEMS = [
  { title: "Red Suit", image: photo("corridor"), meta: "2021" },
  { title: "May Queen", image: photo("flowers"), meta: "2022" },
  { title: "Coastal Drift", image: photo("coast"), meta: "2023" },
  { title: "Urban Pulse", image: photo("dusk"), meta: "2024" },
  { title: "Dry Sea", image: photo("ridge"), meta: "2025" },
]

type DemoProps = Pick<SpineAccordionProps, "numbered" | "autoplay" | "orientation"> & { spine?: number }

/** Customizer values: spine thickness (rem), numbering, autoplay and layout (horizontal by default, even in the narrow preview). */
export default function Demo({ spine = 4, autoplay = 1600, numbered = true, orientation = "horizontal" }: DemoProps) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <SpineAccordion items={ITEMS} defaultIndex={2} spine={`${spine}rem`} autoplay={autoplay} numbered={numbered} orientation={orientation} className="h-[min(30rem,calc(100dvh-3rem))] min-h-0 max-w-5xl" />
    </div>
  )
}
