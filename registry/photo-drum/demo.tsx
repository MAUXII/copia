"use client"

import { useEffect, useRef } from "react"
import { PhotoDrum, type PhotoDrumProps } from "./photo-drum"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?photo-drum`

const photos = [
  ["coast", "Green dress"], ["pink", "The pink room"], ["ridge", "The ridge"], ["joi", "Blue hair"], ["corridor", "Red suit"],
  ["flowers", "May queen"], ["boat", "The boat"], ["tunnel", "Tunnel"], ["hills", "Hills"],
].map(([id, alt]) => ({ alt, src: still(id) }))

export default function PhotoDrumDemo(props: Partial<PhotoDrumProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const stage = el?.firstElementChild
    if (!el || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    // Arrow keys of its own, until you take over.
    const timer = setInterval(() => stage.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: step++ % 4 === 3 ? "ArrowLeft" : "ArrowRight" })), 1150)
    const stop = (e: Event) => e.isTrusted && clearInterval(timer)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      clearInterval(timer)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="relative min-h-0 flex-1">
      <PhotoDrum photos={photos} {...props} className="absolute inset-0" />
    </div>
  )
}
