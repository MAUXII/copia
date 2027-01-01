"use client"

import { useEffect, useRef } from "react"
import { ElasticColumns, type ElasticColumnsProps } from "./elastic-columns"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  vegas: "/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  counter: "/8e6avmXiqurj5LHkmdHBq6rc5jm.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w780${STILLS[name]}`

const names = ["ridge", "keys", "coast", "joi", "corridor", "tunnel", "leaves", "hills", "vegas", "boat", "flowers", "rails", "dusk", "pink", "eclipse", "counter"]
const ratios = [0.8, 0.7, 1, 0.75, 0.9]
const photos = Array.from({ length: 84 }, (_, i) => {
  const name = names[(i * 5 + Math.floor(i / 16) * 3) % names.length]
  return { id: `${i}`, alt: name, src: still(name), ratio: ratios[(i * 3) % ratios.length] }
})

export default function ElasticColumnsDemo(props: Partial<ElasticColumnsProps>) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let from = 0
    let way = 1
    // Flicks, as a hand does: fast, then a rest.
    const run = (now: number) => {
      start ||= now
      const t = Math.min(1, (now - start) / 750)
      const end = el.scrollHeight - el.clientHeight
      const by = Math.min(el.clientHeight * 0.95, end)
      el.scrollTop = Math.max(0, Math.min(end, from + way * by * (1 - (1 - t) ** 3)))
      if (now - start > 1450) {
        from = el.scrollTop
        if (from >= end - 2) way = -1
        if (from <= 2) way = 1
        start = 0
      }
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    const events = ["wheel", "pointerdown", "keydown", "touchstart"]
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop))
    }
  }, [])
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} tabIndex={0} aria-label="Photos" className="absolute inset-0 overflow-x-hidden overflow-y-auto p-2.5 outline-none [scrollbar-width:none]">
        <ElasticColumns photos={photos} {...props} />
      </div>
    </div>
  )
}
