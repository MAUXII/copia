"use client"

import { HoverReel, type HoverReelProps } from "./hover-reel"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  station: "/eXdZ37PSZCL0GpllxeiI3AO6jG.jpg",
  stairs: "/7GF2CRqOcdOegmvEXjC9KTOAZPh.jpg",
  office: "/kigFtODI9H1j6hSnZsNNcpu9TDU.jpg",
  grid: "/bVjDuKsJsz7wy81I9HwTyEBOyln.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const shot = (file: string) => still(file)

const PROJECTS = [
  { title: "Masar", label: "Trip planning for Oman", image: shot("ridge") },
  { title: "Wally", label: "A household wallet", image: shot("stairs") },
  { title: "TransOcean", label: "Logistics platform", image: shot("station") },
  { title: "OCS", label: "Website and design system", image: shot("office") },
  { title: "Vitrine", label: "Component library", image: shot("grid") },
]

/** Customizer values (width, tilt, badge colours) flow into the reel. */
export default function Demo(props: Pick<HoverReelProps, "width" | "tilt" | "cursorColor" | "cursorTextColor">) {
  return (
    <div className="flex flex-1 flex-col justify-center py-12">
      <div className="mx-auto w-full max-w-[72rem] px-[clamp(1.25rem,5vw,4rem)]">
        <p className="mb-6 font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">Selected work · 2023–2026</p>
        <HoverReel projects={PROJECTS} {...props} />
      </div>
    </div>
  )
}
