"use client"

import { useEffect, useRef } from "react"
import { VelocityPlanes, type VelocityPlanesProps } from "./velocity-planes"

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
  ["pink", "The pink room"], ["ridge", "The ridge"], ["joi", "Blue hair"], ["corridor", "Red suit"], ["flowers", "May queen"], ["boat", "The boat"],
  ["coast", "Green dress"], ["ember", "Fire hem"], ["leaves", "Leaves"], ["hills", "Hills"], ["eclipse", "Eclipse"], ["tunnel", "Tunnel"],
].map(([id, alt]) => ({ id, alt, src: still(id) }))

export default function VelocityPlanesDemo(props: Partial<VelocityPlanesProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current?.firstElementChild
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let way = 1
    let left = 0
    // A flick now and then shows the bend, until you scroll yourself.
    const flick = setInterval(() => {
      if (left-- > 0) el.dispatchEvent(new WheelEvent("wheel", { deltaY: 62 * way, cancelable: true }))
    }, 32)
    const start = setInterval(() => {
      left = 20
      way = -way
    }, 2300)
    left = 20
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      clearInterval(flick)
      clearInterval(start)
    }
    const events = ["wheel", "pointerdown", "keydown"]
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    return () => {
      clearInterval(flick)
      clearInterval(start)
      events.forEach((name) => el.removeEventListener(name, stop))
    }
  }, [])
  return (
    <div ref={root} className="relative min-h-0 flex-1">
      <VelocityPlanes photos={photos} {...props} className="absolute inset-0">
        <h2 className="p-[5cqw] text-[clamp(24px,5.4cqw,58px)] leading-[0.95] font-medium tracking-[-0.05em]">Twelve prints,<br />one long row</h2>
      </VelocityPlanes>
    </div>
  )
}
