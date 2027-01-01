"use client"

import { WordPhotos, type WordPhotosProps } from "./word-photos"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w300${STILLS[name]}`

const photos = ["corridor", "flowers", "tunnel", "hills", "coast", "ridge", "pink", "joi", "leaves"].map((name) => still(name))

export default function WordPhotosDemo(props: Partial<WordPhotosProps>) {
  return (
    <div className="grid flex-1 place-items-center overflow-hidden p-6">
      <WordPhotos text="Celebrations" photos={photos} {...props} className="text-[clamp(38px,10.5vw,104px)] font-medium tracking-[-0.05em]" />
    </div>
  )
}
