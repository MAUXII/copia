"use client"

import { useEffect, useState } from "react"
import { GlobeGallery, type GlobeGalleryProps } from "./globe-gallery"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  launch: "/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg",
  glacier: "/iEp8R4AwftEmn7otXT8tuWOvi1Y.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  cave: "/unuHl404IDqMocrE3PPqqgC8XN3.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  stairs: "/7GF2CRqOcdOegmvEXjC9KTOAZPh.jpg",
  grid: "/bVjDuKsJsz7wy81I9HwTyEBOyln.jpg",
  counter: "/8e6avmXiqurj5LHkmdHBq6rc5jm.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w780${STILLS[name]}?globe-gallery`

const images = [
  ["ridge", "A figure on an orange dune"],
  ["corridor", "A red suit in a white corridor"],
  ["rails", "A man on a railway line"],
  ["boat", "A figure before a white sky"],
  ["pink", "A woman in a pink jumper"],
  ["eclipse", "Three moons in a line"],
  ["flowers", "A dress made of flowers"],
  ["stairs", "A yellow light in a dark hall"],
  ["joi", "A giant with blue hair"],
  ["cave", "A blue coat in a cave"],
  ["grid", "A figure on a road of light"],
  ["keys", "A concierge before red keys"],
  ["launch", "A column of light"],
  ["counter", "A yellow shirt and green lights"],
  ["leaves", "Tree tops from below"],
  ["glacier", "An astronaut on ice"],
].map(([file, alt]) => ({ src: still(file), alt }))

/** Photos the demo brings out by itself until someone takes over. */
const SHOW = [3, 11, 6, 0]

export default function Demo(props: Pick<GlobeGalleryProps, "rows" | "gap" | "radius" | "speed" | "fade">) {
  const [selected, setSelected] = useState<number | null>(null)
  const [auto, setAuto] = useState(true)

  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = setTimeout(function next() {
      setSelected(step % 2 ? null : SHOW[(step / 2) % SHOW.length])
      timer = setTimeout(next, step++ % 2 ? 1500 : 1700)
    }, 2500)
    return () => clearTimeout(timer)
  }, [auto])

  return (
    <div className="relative min-h-svh flex-1" onPointerDownCapture={() => setAuto(false)} onKeyDownCapture={() => setAuto(false)}>
      <GlobeGallery {...props} images={images} selected={selected} onSelect={setSelected} className="absolute inset-0" />
    </div>
  )
}
