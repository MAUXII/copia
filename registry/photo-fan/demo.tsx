"use client"

import { useEffect, useRef } from "react"
import { PhotoFan, type PhotoFanProps } from "./photo-fan"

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
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?photo-fan`

const photos = [
  ["pink", "The pink room"], ["ridge", "The ridge"], ["joi", "Blue hair"], ["corridor", "Red suit"], ["flowers", "May queen"], ["boat", "The boat"],
  ["coast", "Green dress"], ["ember", "Fire hem"], ["leaves", "Leaves"], ["hills", "Hills"], ["eclipse", "Eclipse"], ["tunnel", "Tunnel"],
].map(([id, alt]) => ({ src: still(id), alt }))

export default function PhotoFanDemo(props: Partial<PhotoFanProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const stage = el?.firstElementChild
    if (!el || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let state = 0
    // A hand of its own: takes the photo by the corner and pulls it out.
    const send = (type: string, x: number, y: number) => {
      const box = stage.getBoundingClientRect()
      const m = Math.min(box.width / 4.9, box.height / 3.25)
      stage.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: box.left + box.width / 2 + x * m, clientY: box.top + box.height / 2 + y * m }))
    }
    const run = (now: number) => {
      start ||= now
      const t = (now - start - 1300) / 720
      if (t >= 0 && state === 0) {
        state = 1
        send("pointerdown", 0.75, 0.35)
      } else if (state === 1 && t < 1) {
        const k = t * t
        send("pointermove", 0.75 + k * 1.15, 0.35 + k * 0.75)
      } else if (state === 1) {
        state = 0
        send("pointerup", 1.9, 1.1)
        start = now - 650
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = (e: Event) => e.isTrusted && cancelAnimationFrame(frame)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="relative grid min-h-0 flex-1 place-items-stretch">
      <PhotoFan photos={photos} {...props} className="absolute inset-0" />
    </div>
  )
}
