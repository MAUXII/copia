"use client"

import { useEffect, useRef } from "react"
import { CardSpiral, type CardSpiralProps } from "./card-spiral"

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
  stargate: "/yot8byrkI5ZEvQuShZJU1je29G.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const cards = [
  ["pink", "The pink room"], ["ridge", "The ridge"], ["joi", "Blue hair"], ["corridor", "Red suit"], ["flowers", "May queen"], ["boat", "The boat"],
  ["coast", "Green dress"], ["ember", "Fire hem"], ["leaves", "Leaves"], ["hills", "Hills"], ["eclipse", "Eclipse"], ["tunnel", "Tunnel"],
  ["stargate", "Stargate"],
].map(([id, alt]) => ({ id, alt, src: still(id) }))

export default function CardSpiralDemo(props: Partial<CardSpiralProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current?.firstElementChild
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let left = 9
    let lap = 0
    const flick = setInterval(() => {
      if (left-- > 0) el.dispatchEvent(new WheelEvent("wheel", { deltaY: lap % 3 === 2 ? -110 : 62, cancelable: true }))
    }, 40)
    const start = setInterval(() => {
      lap++
      left = lap % 3 === 2 ? 12 : 9
    }, 1500)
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
      <CardSpiral cards={cards} {...props} className="absolute inset-0" />
    </div>
  )
}
