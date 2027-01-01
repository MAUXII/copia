"use client"

import { useEffect, useRef, useState } from "react"
import { PhotoLift, type PhotoLiftProps } from "./photo-lift"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  ember: "/xhuGwXvm5o2G9ms9YxP23NXjbl7.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const photos = [
  ["pink", "The pink room"], ["ridge", "The ridge"], ["joi", "Blue hair"], ["corridor", "Red suit"],
  ["flowers", "May queen"], ["boat", "The boat"], ["coast", "Green dress"], ["ember", "Fire hem"],
  ["leaves", "Leaves"], ["hills", "Hills"], ["eclipse", "Eclipse"], ["tunnel", "Tunnel"],
].map(([id, alt]) => ({ id, alt, src: still(id) }))
const TOUR = ["corridor", null, "ridge", null, "joi", null, "leaves", null]

export default function PhotoLiftDemo(props: Partial<PhotoLiftProps>) {
  const [front, setFront] = useState<string | null>(null)
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer: ReturnType<typeof setTimeout>
    let step = 0
    const next = () => {
      if (hands.current) return
      const id = TOUR[step++ % TOUR.length]
      setFront(id)
      timer = setTimeout(next, id ? 1200 : 480)
    }
    timer = setTimeout(next, 700)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div onPointerDownCapture={() => (hands.current = true)} onKeyDownCapture={() => (hands.current = true)} className="grid flex-1 place-items-center p-6">
      <div className="w-full max-w-[min(480px,calc((100svh-48px)*1.06))]">
        <PhotoLift photos={photos} {...props} value={front} onValueChange={setFront} />
      </div>
    </div>
  )
}
