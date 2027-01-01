"use client"

import { useEffect, useRef, useState } from "react"
import { ColorSearch, type ColorSearchProps } from "./color-search"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  ice: "/2ssWTSVklAEc98frZUQhgtGHx7s.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  storm: "/cfl0C5WsX7q8LeHnFPBS1s656A.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  bonfire: "/1Mo6GpnkhnFTkPrUdlwqKbutBGv.jpg",
  grass: "/ulPs1hyDtE22lkDvFk5yUT6EWIW.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  stargate: "/yot8byrkI5ZEvQuShZJU1je29G.jpg",
  lounge: "/fiHd5qVQftiDyVEGvM3NcFwWcnj.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  vegas: "/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg",
  brutal: "/moznI7GGqXWZz1AKfRiObxb171V.jpg",
  stairs: "/7GF2CRqOcdOegmvEXjC9KTOAZPh.jpg",
  casino: "/yBhx7P6JBlrJRI0H2a5X9tBYJCa.jpg",
  mars: "/85HTanlbuRqW4Zf1tFV3aHouTOW.jpg",
  grid: "/bVjDuKsJsz7wy81I9HwTyEBOyln.jpg",
  light: "/lFPuvESRxNpbuILbCC4thdHod5z.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  theatre: "/z830hvnEW6E7KyMSLRKm4HvJRhN.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  red: "/gx3Iat10dc39XbDwbmdfKPsow3U.jpg",
  counter: "/8e6avmXiqurj5LHkmdHBq6rc5jm.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w780${STILLS[name]}?color-search`

const photos = Object.entries({
  ridge: "A figure on an orange dune",
  ice: "Astronauts on blue ice",
  coast: "A green dress by the sea",
  hills: "A purple night over the city",
  grass: "Three people in high grass",
  leaves: "Tree tops from below",
  keys: "A concierge before a red wall of keys",
  joi: "A giant with blue hair",
  boat: "A figure before a white sky",
  dusk: "A city at dusk",
  corridor: "A red suit in a white corridor",
  tunnel: "A motorbike in a green tunnel",
  vegas: "A city of orange dust",
  stargate: "A burst of pink light",
  lounge: "The Earth behind a window",
  stairs: "A yellow light in a dark hall",
  grid: "A figure on a road of light",
  pink: "A woman in a pink jumper",
  flowers: "A dress made of flowers",
  mars: "An astronaut on red sand",
  counter: "A yellow shirt and green lights",
  red: "A red room",
  theatre: "A stage in blue light",
  storm: "A storm of brown dust",
  brutal: "A concrete house in snow",
  light: "A figure in pale light",
  bonfire: "A dress on fire at night",
  casino: "Blue stage lights",
}).map(([id, alt]) => ({ id, alt, src: still(id) }))

/** Hue, saturation and brightness that the demo travels between. */
const TOUR = [
  [28, 0.95, 0.91],
  [205, 0.85, 0.82],
  [352, 0.85, 0.8],
  [105, 0.7, 0.54],
]
const hex = ([h, s, v]: number[]) =>
  `#${[5, 3, 1].map((n) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0")
  }).join("")}`

export default function ColorSearchDemo(props: Partial<ColorSearchProps>) {
  const root = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState<string | null>(hex(TOUR[0]))
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string>()
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let step = 0
    let sent = false
    const run = (time: number) => {
      frame = requestAnimationFrame(run)
      start ||= time
      const t = time - start
      const from = TOUR[step]
      const to = TOUR[(step + 1) % TOUR.length]
      if (t < 1700) return
      if (t < 3100) {
        setOpen(true)
        const k = Math.max(0, Math.min(1, (t - 2050) / 800))
        const ease = k * k * (3 - 2 * k)
        setDraft(hex(from.map((n, i) => n + (to[i] - n) * ease)))
      } else if (!sent) {
        sent = true
        setValue(hex(to))
        setOpen(false)
        setDraft(undefined)
      } else if (t > 3300) {
        sent = false
        step = (step + 1) % TOUR.length
        start = time
      }
    }
    frame = requestAnimationFrame(run)
    const stop = () => {
      cancelAnimationFrame(frame)
      setDraft(undefined)
    }
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="grid flex-1 place-items-center p-5">
      <div className="h-[min(520px,calc(100svh-40px))] w-full max-w-[480px]">
        <ColorSearch photos={photos} {...props} value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} draft={draft} />
      </div>
    </div>
  )
}
